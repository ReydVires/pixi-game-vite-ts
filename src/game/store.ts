import { LANGUAGES, LANGUAGE_STORAGE_KEY, PROGRESS_STORAGE_KEY, WEAPONS } from './config';
import type { Language } from './config';
import { ownedWeapons, weaponById } from './logic/progress';
import type { Progress } from './logic/progress';

/** The player's saved progress. Anything missing, damaged or not earned falls back to a fresh start. */
export function loadProgress(): Progress {
    let saved: Partial<Record<keyof Progress, unknown>> = {};
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) ?? '{}');
        if (typeof parsed === 'object' && parsed !== null) saved = parsed;
    } catch {
        // No storage (private mode) or a corrupt value: start fresh.
    }

    const wins = count(saved.wins);
    const streak = Math.min(count(saved.streak), wins);
    const weapon = weaponById(typeof saved.weapon === 'string' ? saved.weapon : '', ownedWeapons(wins, WEAPONS));
    return { wins, streak, bestLevel: Math.max(count(saved.bestLevel), streak + 1), weapon: weapon.id };
}

export function saveProgress(progress: Progress): void {
    try {
        localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    } catch {
        // Progress still lasts until the page closes.
    }
}

/** The language the player picked, or else the first one their browser asks for that the game speaks. */
export function loadLanguage(): Language {
    let saved: string | null = null;
    try {
        saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    } catch {
        // No storage (private mode): go by the browser.
    }

    for (const wanted of [saved, ...navigator.languages]) {
        // 'id-ID' is Indonesian too.
        const code = wanted?.toLowerCase().split('-')[0];
        const language = LANGUAGES.find((known) => known === code);
        if (language) return language;
    }
    return LANGUAGES[0];
}

export function saveLanguage(language: Language): void {
    try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
        // The choice still lasts until the page closes.
    }
}

const count = (value: unknown): number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
