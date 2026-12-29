/**
 * Pure rules for the player's lifetime statistics. No Pixi, no storage:
 * `store.ts` saves the result. Total wins and the streak are part of
 * `Progress`, so they are not counted a second time here.
 */
import type { DuelResult } from './duel';
import type { Progress } from './progress';

export interface Stats {
    /** Fastest shot after a signal to draw, whoever won. `null` before the first one. */
    readonly bestReactionMs: number | null;
    readonly perfects: number;
    /** Perfect shots that played the headshot finish. */
    readonly criticals: number;
    /** Times both bullets met in mid-air. */
    readonly clashes: number;
    // The next five add up to every loss.
    readonly tooSlow: number;
    /** Fouls, apart from those at a fake-out, which are `fooled`. */
    readonly early: number;
    readonly fooled: number;
    /** Shot an outlaw who had given up. */
    readonly disgraces: number;
    readonly lawmenShot: number;
    readonly outlawsSpared: number;
    readonly lawmenSpared: number;
}

export const NO_STATS: Stats = {
    bestReactionMs: null,
    perfects: 0,
    criticals: 0,
    clashes: 0,
    tooSlow: 0,
    early: 0,
    fooled: 0,
    disgraces: 0,
    lawmenShot: 0,
    outlawsSpared: 0,
    lawmenSpared: 0,
};

/** Count a finished round. `critical` is whether it ended in a headshot. */
export function recordResult(stats: Stats, { outcome, reactionMs, intent, fooled }: DuelResult, critical: boolean): Stats {
    switch (outcome) {
        case 'perfect':
            return {
                ...withReaction(stats, reactionMs),
                perfects: stats.perfects + 1,
                criticals: stats.criticals + (critical ? 1 : 0),
            };
        case 'win':
            return withReaction(stats, reactionMs);
        case 'lose':
            return { ...withReaction(stats, reactionMs), tooSlow: stats.tooSlow + 1 };
        case 'foul':
            return fooled ? { ...stats, fooled: stats.fooled + 1 } : { ...stats, early: stats.early + 1 };
        case 'spared':
            return intent === 'lawman'
                ? { ...stats, lawmenSpared: stats.lawmenSpared + 1 }
                : { ...stats, outlawsSpared: stats.outlawsSpared + 1 };
        case 'wronged':
            return intent === 'lawman'
                ? { ...stats, lawmenShot: stats.lawmenShot + 1 }
                : { ...stats, disgraces: stats.disgraces + 1 };
    }
}

/** Count a clash. The round isn't over, but the shot was a fair one, so its time counts. */
export function recordClash(stats: Stats, reactionMs: number): Stats {
    return { ...withReaction(stats, reactionMs), clashes: stats.clashes + 1 };
}

/** Every statistic that counts up from 0, which is all but the best reaction time. */
export function countsOf(progress: Progress, stats: Stats) {
    const { bestReactionMs: _, ...counted } = stats;
    return {
        ...counted,
        wins: progress.wins,
        streak: progress.streak,
        longestStreak: longestStreakOf(progress),
        losses: lossesOf(stats),
    };
}

export type CountId = keyof ReturnType<typeof countsOf>;

/** Statistics that must all reach the same number at the same time. */
export interface StatGoal {
    readonly atLeast: number;
    readonly stats: readonly CountId[];
}

/** How many of a goal's statistics are there now. */
export function goalReached({ atLeast, stats: ids }: StatGoal, progress: Progress, stats: Stats): number {
    const counts = countsOf(progress, stats);
    return ids.filter((id) => counts[id] >= atLeast).length;
}

export function lossesOf({ tooSlow, early, fooled, disgraces, lawmenShot }: Stats): number {
    return tooSlow + early + fooled + disgraces + lawmenShot;
}

/** Most wins in a row. Each one raised the level by 1, from level 1. */
export function longestStreakOf({ bestLevel }: Progress): number {
    return bestLevel - 1;
}

function withReaction(stats: Stats, reactionMs: number | null): Stats {
    if (reactionMs === null) return stats;
    return { ...stats, bestReactionMs: Math.min(reactionMs, stats.bestReactionMs ?? Infinity) };
}
