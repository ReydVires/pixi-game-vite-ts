import type { StageDef } from '../levels/types';
import { FIRST_STAGE_ID, STAGES } from '../levels/stages';

const TUTORIAL_KEY = 'whack-a-capy:tutorial-done';
const LETTER_KEY = 'whack-a-capy:letter-opened';
const PLAYED_KEY = 'whack-a-capy:played-stages';

export function isTutorialDone(): boolean {
    try {
        return window.localStorage.getItem(TUTORIAL_KEY) === '1';
    } catch {
        return false;
    }
}

export function markTutorialDone(): void {
    try {
        window.localStorage.setItem(TUTORIAL_KEY, '1');
    } catch {
    }
}

export function isLetterOpened(): boolean {
    try {
        return window.localStorage.getItem(LETTER_KEY) === '1';
    } catch {
        return false;
    }
}

export function markLetterOpened(): void {
    try {
        window.localStorage.setItem(LETTER_KEY, '1');
    } catch {
    }
}

export function startingStageId(): string {
    if (!isTutorialDone()) return FIRST_STAGE_ID;
    return STAGES.find((stage) => !stage.tutorial)?.id ?? FIRST_STAGE_ID;
}

/**
 * The stages the level select offers, in order.
 *
 * The tutorial is left out: it is the handshake, not a level, and a returning
 * player is never shown it again (see `startingStageId`), so listing it — or
 * counting it toward the unlock — would gate the selection behind a stage that
 * can no longer be reached.
 */
export function levelStages(): readonly StageDef[] {
    return STAGES.filter((stage) => !stage.tutorial);
}

/** Ids of the levels opened at least once, this browser only. */
export function playedStageIds(): string[] {
    try {
        const raw = window.localStorage.getItem(PLAYED_KEY);
        return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
        return [];
    }
}

/**
 * Remember that `id` has been opened.
 *
 * Recorded as the stage starts, not as it ends: the selection unlocks off
 * access rather than achievement, so a run abandoned early still counts.
 */
export function markStagePlayed(id: string): void {
    const played = playedStageIds();
    if (played.includes(id)) return;
    played.push(id);
    try {
        window.localStorage.setItem(PLAYED_KEY, JSON.stringify(played));
    } catch {
    }
}

/** Whether every level in the table has been opened at least once. */
export function allLevelsPlayed(): boolean {
    const played = new Set(playedStageIds());
    return levelStages().every((stage) => played.has(stage.id));
}
