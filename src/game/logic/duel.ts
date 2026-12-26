/**
 * Pure rules for one quick-draw round. No Pixi, no clock reads: the caller
 * passes in `now` (milliseconds, any monotonic clock) and an optional `rng`.
 *
 * ready ──▶ waiting ──signal──▶ draw ──shot / opponent fires──▶ over ──▶ waiting …
 *              └──────── early shot (foul) ────────────────────▶ over
 */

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
}

export type DuelOutcome = 'perfect' | 'win' | 'lose' | 'foul';

export interface DuelResult {
    readonly outcome: DuelOutcome;
    /** Signal-to-shot time. `null` when the player never got a legal shot off. */
    readonly reactionMs: number | null;
    /** Signal-to-shot time the opponent had this round. */
    readonly opponentMs: number;
}

export type DuelState =
    | { readonly phase: 'ready' }
    | { readonly phase: 'waiting'; readonly signalAt: number; readonly opponentMs: number }
    | { readonly phase: 'draw'; readonly drawnAt: number; readonly opponentMs: number }
    | { readonly phase: 'over'; readonly endedAt: number; readonly result: DuelResult };

/** Begin a round: roll how long the suspense lasts and how fast the opponent is. */
export function startRound(now: number, rules: DuelRules, rng: () => number = Math.random): DuelState {
    return {
        phase: 'waiting',
        signalAt: now + lerp(rules.waitMinMs, rules.waitMaxMs, rng()),
        opponentMs: lerp(rules.opponentMinMs, rules.opponentMaxMs, rng()),
    };
}

/** Advance time: raise the signal when it is due, or let the opponent fire. */
export function tickDuel(state: DuelState, now: number): DuelState {
    if (state.phase === 'waiting' && now >= state.signalAt) {
        // Reaction counts from the frame that shows the signal, not from the
        // scheduled time, so a slow frame never costs the player.
        return { phase: 'draw', drawnAt: now, opponentMs: state.opponentMs };
    }
    if (state.phase === 'draw' && now - state.drawnAt >= state.opponentMs) {
        return finish(now, 'lose', null, state.opponentMs);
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
            return finish(now, 'foul', null, state.opponentMs);
        case 'draw': {
            const reactionMs = now - state.drawnAt;
            // Pressed before the signal frame, but delivered after it.
            if (reactionMs < 0) return finish(now, 'foul', null, state.opponentMs);
            if (reactionMs >= state.opponentMs) return finish(now, 'lose', reactionMs, state.opponentMs);
            return finish(now, reactionMs <= rules.perfectMs ? 'perfect' : 'win', reactionMs, state.opponentMs);
        }
        case 'over':
            return now - state.endedAt >= rules.restartLockMs ? startRound(now, rules, rng) : state;
    }
}

function finish(now: number, outcome: DuelOutcome, reactionMs: number | null, opponentMs: number): DuelState {
    return { phase: 'over', endedAt: now, result: { outcome, reactionMs, opponentMs } };
}

function lerp(min: number, max: number, t: number): number {
    return min + (max - min) * t;
}
