/**
 * Pure rules for one quick-draw round. No Pixi, no clock reads: the caller
 * passes in `now` (milliseconds, any monotonic clock) and an optional `rng`.
 *
 * ready ──▶ waiting ──signal──▶ draw ──shot / opponent fires──▶ over ──▶ waiting …
 *            ▲ └──────── early shot (foul) ────────────────────▶ over
 *            └── clash ◀── both shoot at almost the same time ── draw
 *
 * Fake-outs may play while waiting; they never change the phase, so shooting at
 * one is a plain early shot. On the signal some opponents yield instead of
 * drawing: then holding fire wins the round and shooting loses it.
 *
 * In a clash the bullets meet and nobody is hit. The same round then goes back to
 * waiting for a second signal, with no fake-outs and nobody yielding.
 */

import { lerp } from '../rules/random';

/** Everything that shapes a round. The game's values live in `DUEL` in `config.ts`. */

export interface DuelRules {
    /** Shortest and longest suspense before the signal. */
    readonly waitMinMs: number;
    readonly waitMaxMs: number;
    /** Fastest and slowest opponent, measured from the signal. */
    readonly opponentMinMs: number;
    readonly opponentMaxMs: number;
    /** A win at or under this reaction time is a perfect round. */
    readonly perfectMs: number;
    /** How long the result ignores input, so a late shot can't skip it. */
    readonly restartLockMs: number;
    /** Early shots forgiven before one is a foul. */
    readonly spareShots: number;
    /** Fewest and most fake-outs before the signal. */
    readonly fakesMin: number;
    readonly fakesMax: number;
    /** Ids a fake-out is picked from. What each looks like is up to the caller. */
    readonly fakePool: readonly string[];
    /** How long a fake-out shows. */
    readonly fakeMs: number;
    /** Quiet before each fake-out, and between the last one and the signal. */
    readonly fakeGapMinMs: number;
    readonly fakeGapMaxMs: number;
    /** An early shot this soon after a fake-out ends still counts as falling for it. */
    readonly fooledMs: number;
    /** Chance that the opponent yields on the signal instead of shooting, 0..1. */
    readonly yieldChance: number;
    /** Share of those who turn out to be lawmen; the rest surrender. */
    readonly lawmanShare: number;
    /** How long the player must hold fire to win against one who yields. */
    readonly holdMs: number;
    /**
     * Parts of the opponent's shot time and of `perfectMs` that are only there
     * for deciding whether to shoot. A redraw needs no deciding, so it drops them.
     */
    readonly readMs: number;
    readonly readPerfectMs: number;
    /** Whether this weapon can enter the bullet-clash redraw. */
    readonly clashEnabled: boolean;
    /** Shots at most this far apart clash, whoever was first. `0` allows only an exact tie. */
    readonly clashMs: number;
    /** Each clash in a row multiplies `clashMs` by this, so a round can't go on forever. */
    readonly clashShrink: number;
    /** How long a clash plays, ignoring input, before the wait for the next signal. */
    readonly clashShowMs: number;
    /** Shortest and longest suspense before the signal of a redraw. */
    readonly redrawWaitMinMs: number;
    readonly redrawWaitMaxMs: number;
}

/** What the opponent does on the signal: shoot, give up, or show a badge. */
export type Intent = 'shoot' | 'surrender' | 'lawman';

/** A false alarm before the signal, on screen from `startAt` until `endAt`. */
export interface FakeOut {
    readonly id: string;
    readonly startAt: number;
    readonly endAt: number;
}

/** `spared`: held fire at one who yielded. `wronged`: shot them. */
export type DuelOutcome = 'perfect' | 'win' | 'spared' | 'lose' | 'foul' | 'wronged';

export interface DuelResult {
    readonly outcome: DuelOutcome;
    /** Signal-to-shot time. `null` when the player never got a legal shot off. */
    readonly reactionMs: number | null;
    /** Signal-to-shot time the opponent had this round. Unused if they yielded. */
    readonly opponentMs: number;
    /** The limit for a perfect shot this round. */
    readonly perfectMs: number;
    readonly intent: Intent;
    /** Whether a foul was a shot at a fake-out. */
    readonly fooled: boolean;
}

/** What is rolled when a round starts and stays fixed until it ends or clashes. */
interface Round {
    readonly opponentMs: number;
    readonly perfectMs: number;
    readonly intent: Intent;
    readonly fakes: readonly FakeOut[];
    /** Clashes so far. Above 0 this is a redraw. */
    readonly clashes: number;
}

export type DuelState =
    | { readonly phase: 'ready' }
    | {
          readonly phase: 'waiting';
          readonly round: Round;
          readonly signalAt: number;
          readonly spareShots: number;
      }
    | {
          readonly phase: 'draw';
          readonly round: Round;
          readonly drawnAt: number;
          readonly spareShots: number;
      }
    | {
          readonly phase: 'clash';
          readonly round: Round;
          readonly clashedAt: number;
          readonly reactionMs: number;
          readonly spareShots: number;
      }
    | { readonly phase: 'over'; readonly endedAt: number; readonly result: DuelResult };

/** Begin a round: roll the suspense, its fake-outs, and what the opponent will do. */
export function startRound(now: number, rules: DuelRules, rng: () => number = Math.random): DuelState {
    const fakes = rollFakes(now, rules, rng);
    const last = fakes.length > 0 ? fakes[fakes.length - 1] : null;
    return {
        phase: 'waiting',
        // After a fake-out the signal follows its own gap, so it never lands on top of one.
        signalAt: last
            ? last.endAt + lerp(rules.fakeGapMinMs, rules.fakeGapMaxMs, rng())
            : now + lerp(rules.waitMinMs, rules.waitMaxMs, rng()),
        round: {
            opponentMs: lerp(rules.opponentMinMs, rules.opponentMaxMs, rng()),
            perfectMs: rules.perfectMs,
            intent: rollIntent(rules, rng),
            fakes,
            clashes: 0,
        },
        spareShots: rules.spareShots,
    };
}

/** Wait for another signal after a clash: pure speed, so no fake-outs, no yielding and no time to read. */
function startRedraw(
    { round, spareShots }: Extract<DuelState, { phase: 'clash' }>,
    now: number,
    rules: DuelRules,
    rng: () => number,
): DuelState {
    return {
        phase: 'waiting',
        signalAt: now + lerp(rules.redrawWaitMinMs, rules.redrawWaitMaxMs, rng()),
        round: {
            opponentMs: lerp(rules.opponentMinMs, rules.opponentMaxMs, rng()) - rules.readMs,
            perfectMs: rules.perfectMs - rules.readPerfectMs,
            intent: 'shoot',
            fakes: [],
            clashes: round.clashes + 1,
        },
        spareShots,
    };
}

/** How far apart the two shots of this round can be and still clash. */
function clashWindow({ clashes }: Round, rules: DuelRules): number {
    return rules.clashMs * rules.clashShrink ** clashes;
}

/** The fake-out on screen at `now`, if any. */
export function fakeAt(state: DuelState, now: number): FakeOut | null {
    if (state.phase !== 'waiting') return null;
    return state.round.fakes.find(({ startAt, endAt }) => now >= startAt && now < endAt) ?? null;
}

/** Advance time: raise the signal when it is due, let the opponent fire, reward holding fire, or end a clash. */
export function tickDuel(
    state: DuelState,
    now: number,
    rules: DuelRules,
    rng: () => number = Math.random,
): DuelState {
    if (state.phase === 'waiting' && now >= state.signalAt) {
        // Reaction counts from the frame that shows the signal, not from the
        // scheduled time, so a slow frame never costs the player.
        return { phase: 'draw', round: state.round, drawnAt: now, spareShots: state.spareShots };
    }
    if (state.phase === 'draw') {
        const elapsed = now - state.drawnAt;
        if (state.round.intent !== 'shoot') return elapsed >= rules.holdMs ? finish(now, 'spared', state.round) : state;
        // Until the window closes, a shot just behind the opponent's can still meet it.
        const lossAfter = state.round.opponentMs + (rules.clashEnabled ? clashWindow(state.round, rules) : 0);
        if (elapsed > lossAfter) return finish(now, 'lose', state.round);
    }
    if (state.phase === 'clash' && now - state.clashedAt >= rules.clashShowMs) {
        return startRedraw(state, now, rules, rng);
    }
    return state;
}

/** The player pressed the trigger: shoot, foul, or start the next round. */
export function pressTrigger(
    state: DuelState,
    now: number,
    rules: DuelRules,
    rng: () => number = Math.random,
): DuelState {
    switch (state.phase) {
        case 'ready':
            return startRound(now, rules, rng);
        case 'waiting':
            return shootEarly(state, now, rules);
        case 'draw': {
            const { round } = state;
            const reactionMs = now - state.drawnAt;
            // Pressed before the signal frame, but delivered after it.
            if (reactionMs < 0) return shootEarly(state, now, rules);
            if (round.intent !== 'shoot') {
                // Pressed once the hold was already won, but delivered before the frame that says so.
                return finish(now, reactionMs >= rules.holdMs ? 'spared' : 'wronged', round, reactionMs);
            }
            const behindMs = reactionMs - round.opponentMs;
            // A perfect shot always wins outright, however close the opponent was.
            if (behindMs < 0 && reactionMs <= round.perfectMs) return finish(now, 'perfect', round, reactionMs);
            if (rules.clashEnabled && Math.abs(behindMs) <= clashWindow(round, rules)) {
                return { phase: 'clash', round, clashedAt: now, reactionMs, spareShots: state.spareShots };
            }
            return finish(now, behindMs < 0 ? 'win' : 'lose', round, reactionMs);
        }
        case 'clash':
            return state;
        case 'over':
            return betweenRounds(state, now, rules) ? startRound(now, rules, rng) : state;
    }
}

/** Whether input is free for other things than shooting: before the first round, or once a result has settled. */
export function betweenRounds(state: DuelState, now: number, rules: DuelRules): boolean {
    return state.phase === 'ready' || (state.phase === 'over' && now - state.endedAt >= rules.restartLockMs);
}

/** A shot before the signal: spend a spare if there is one, otherwise it is a foul. */
function shootEarly(
    state: Extract<DuelState, { phase: 'waiting' | 'draw' }>,
    now: number,
    rules: DuelRules,
): DuelState {
    if (state.spareShots > 0) return { ...state, spareShots: state.spareShots - 1 };
    const fooled = state.round.fakes.some(({ startAt, endAt }) => now >= startAt && now < endAt + rules.fooledMs);
    return finish(now, 'foul', state.round, null, fooled);
}

function finish(
    now: number,
    outcome: DuelOutcome,
    { opponentMs, perfectMs, intent }: Round,
    reactionMs: number | null = null,
    fooled = false,
): DuelState {
    return { phase: 'over', endedAt: now, result: { outcome, reactionMs, opponentMs, perfectMs, intent, fooled } };
}

function rollFakes(now: number, rules: DuelRules, rng: () => number): FakeOut[] {
    const { fakesMin, fakesMax, fakePool } = rules;
    const count = fakePool.length === 0 ? 0 : fakesMin + pick(fakesMax - fakesMin + 1, rng);
    const fakes: FakeOut[] = [];
    let quietFrom = now;
    for (let i = 0; i < count; i++) {
        const startAt = quietFrom + lerp(rules.fakeGapMinMs, rules.fakeGapMaxMs, rng());
        const endAt = startAt + rules.fakeMs;
        fakes.push({ id: fakePool[pick(fakePool.length, rng)], startAt, endAt });
        quietFrom = endAt;
    }
    return fakes;
}

function rollIntent({ yieldChance, lawmanShare }: DuelRules, rng: () => number): Intent {
    if (rng() >= yieldChance) return 'shoot';
    return rng() < lawmanShare ? 'lawman' : 'surrender';
}

/** A whole number from 0 up to, not including, `count`. */
function pick(count: number, rng: () => number): number {
    return Math.floor(rng() * count);
}
