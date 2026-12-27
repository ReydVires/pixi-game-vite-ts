/**
 * Pure rules for what carries over between rounds: levels, wins and weapon
 * unlocks. No Pixi, no storage: `store.ts` saves the result.
 */
import type { DuelOutcome, DuelRules } from './duel';

/** How a weapon bends the rules of a round, and what it takes to own it. */
export interface WeaponRules {
    readonly id: string;
    /** Total wins needed to unlock it. `0` is owned from the start. */
    readonly winsToUnlock: number;
    /** Added to the opponent's shot time, so the player has longer. */
    readonly opponentDelayMs: number;
    /** Added to the perfect limit. */
    readonly perfectBonusMs: number;
    /** Early shots forgiven each round before one is a foul. */
    readonly spareShots: number;
    /** Whether this weapon can create a bullet clash. */
    readonly clash: boolean;
}

/** How the opponent speeds up as the level rises. */
export interface DifficultyRules {
    /** Fastest and slowest shot the opponent closes in on, but never reaches. */
    readonly floorMinMs: number;
    readonly floorMaxMs: number;
    /** Share of the remaining distance to the floor closed by each level, 0..1. */
    readonly step: number;
    /** Twists added on the way up, lowest level first. The highest one reached applies. */
    readonly stages: readonly DuelStage[];
}

/** The twists of a range of levels. */
export interface DuelStage {
    /** First level it applies to. */
    readonly fromLevel: number;
    readonly fakesMin: number;
    readonly fakesMax: number;
    readonly yieldChance: number;
    /**
     * Added to the opponent's shot time, because deciding whether to shoot
     * takes longer than reacting.
     */
    readonly readMs: number;
    /** Added to the perfect limit. Less than `readMs`, so a perfect round stays rare. */
    readonly perfectBonusMs: number;
}

export interface Progress {
    /** Wins ever. Never goes down: this is what unlocks weapons. */
    readonly wins: number;
    /** Wins in a row. Sets the level; any loss or foul ends it. */
    readonly streak: number;
    /** Highest level ever reached. */
    readonly bestLevel: number;
    /** Id of the weapon in hand. */
    readonly weapon: string;
}

/** The level about to be played, counted from 1. */
export function levelOf(progress: Progress): number {
    return progress.streak + 1;
}

/** The stage a level is in, or `null` before the first one. */
export function stageOf<S extends DuelStage>(level: number, stages: readonly S[]): S | null {
    return stages.reduce<S | null>((found, stage) => (stage.fromLevel <= level ? stage : found), null);
}

/** The rules of one round: the base game, sped up and twisted by `level`, then bent by the weapon. */
export function rulesFor(
    base: DuelRules,
    difficulty: DifficultyRules,
    level: number,
    weapon: WeaponRules,
): DuelRules {
    const left = (1 - difficulty.step) ** (level - 1);
    const faster = (start: number, floor: number): number => floor + (start - floor) * left;
    const stage = stageOf(level, difficulty.stages);
    const readMs = stage?.readMs ?? 0;
    const readPerfectMs = stage?.perfectBonusMs ?? 0;

    return {
        ...base,
        opponentMinMs: faster(base.opponentMinMs, difficulty.floorMinMs) + readMs + weapon.opponentDelayMs,
        opponentMaxMs: faster(base.opponentMaxMs, difficulty.floorMaxMs) + readMs + weapon.opponentDelayMs,
        perfectMs: base.perfectMs + readPerfectMs + weapon.perfectBonusMs,
        readMs,
        readPerfectMs,
        spareShots: base.spareShots + weapon.spareShots,
        clashEnabled: weapon.clash,
        fakesMin: stage?.fakesMin ?? base.fakesMin,
        fakesMax: stage?.fakesMax ?? base.fakesMax,
        yieldChance: stage?.yieldChance ?? base.yieldChance,
    };
}

/** Count a finished round. `unlocked` is the weapon this win earned. */
export function recordOutcome<W extends WeaponRules>(
    progress: Progress,
    outcome: DuelOutcome,
    weapons: readonly W[],
): { progress: Progress; unlocked: W | null } {
    if (outcome === 'lose' || outcome === 'foul' || outcome === 'wronged') {
        return { progress: { ...progress, streak: 0 }, unlocked: null };
    }

    const wins = progress.wins + 1;
    const streak = progress.streak + 1;
    const unlocked = weapons.find((weapon) => weapon.winsToUnlock === wins) ?? null;
    return {
        progress: {
            wins,
            streak,
            bestLevel: Math.max(progress.bestLevel, streak + 1),
            // Uncomment if need to change the weapon on win
            // weapon: unlocked?.id ?? progress.weapon,
            weapon: progress.weapon,
        },
        unlocked,
    };
}

export function ownedWeapons<W extends WeaponRules>(wins: number, weapons: readonly W[]): W[] {
    return weapons.filter((weapon) => weapon.winsToUnlock <= wins);
}

/** The weapon with that id, falling back to the first entry when the id is unknown. */
export function weaponById<W extends WeaponRules>(id: string, weapons: readonly W[]): W {
    return weapons.find((weapon) => weapon.id === id) ?? weapons[0];
}

/** The next weapon to earn, or `null` once everything is owned. */
export function nextWeapon<W extends WeaponRules>(wins: number, weapons: readonly W[]): W | null {
    const locked = weapons.filter((weapon) => weapon.winsToUnlock > wins);
    return locked.reduce<W | null>((a, b) => (a && a.winsToUnlock <= b.winsToUnlock ? a : b), null);
}

/** Swap to the next (`1`) or previous (`-1`) owned weapon, wrapping around. */
export function cycleWeapon(progress: Progress, weapons: readonly WeaponRules[], direction: 1 | -1): Progress {
    const owned = ownedWeapons(progress.wins, weapons);
    const index = owned.findIndex((weapon) => weapon.id === progress.weapon);
    const next = owned[(index + direction + owned.length) % owned.length];
    return !next || next.id === progress.weapon ? progress : { ...progress, weapon: next.id };
}
