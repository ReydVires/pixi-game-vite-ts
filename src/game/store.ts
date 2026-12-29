import { LANGUAGES, LANGUAGE_STORAGE_KEY, OLD_UNLOCK_WINS, PROGRESS_STORAGE_KEY, STATS_STORAGE_KEY, WEAPONS } from './config';
import type { Language } from './config';
import { ownedWeapons, weaponById } from './logic/progress';
import type { Progress } from './logic/progress';
import { NO_STATS } from './logic/stats';
import type { Stats } from './logic/stats';

/** The player's saved progress. Anything missing, damaged or not earned falls back to a fresh start. */
export function loadProgress(): Progress {
    const saved: Partial<Record<keyof Progress, unknown>> = read(PROGRESS_STORAGE_KEY);
    const wins = count(saved.wins);
    const streak = Math.min(count(saved.streak), wins);
    const list: readonly unknown[] | null = Array.isArray(saved.earned) ? saved.earned : null;
    const earned = WEAPONS.map(({ id }) => id).filter((id) =>
        // Saves from before `earned` go by the wins that were needed then.
        list ? list.includes(id) : wins >= (OLD_UNLOCK_WINS[id] ?? Infinity),
    );
    const owned = ownedWeapons({ earned }, WEAPONS);
    const weapon = weaponById(typeof saved.weapon === 'string' ? saved.weapon : '', owned);
    return { wins, streak, bestLevel: Math.max(count(saved.bestLevel), streak + 1), weapon: weapon.id, earned };
}

export function saveProgress(progress: Progress): void {
    write(PROGRESS_STORAGE_KEY, progress);
}

/** The player's saved statistics. Any number missing or damaged starts over. */
export function loadStats(): Stats {
    const saved: Partial<Record<keyof Stats, unknown>> = read(STATS_STORAGE_KEY);
    const best = saved.bestReactionMs;
    return {
        bestReactionMs: typeof best === 'number' && best >= 0 ? best : NO_STATS.bestReactionMs,
        perfects: count(saved.perfects),
        criticals: count(saved.criticals),
        clashes: count(saved.clashes),
        tooSlow: count(saved.tooSlow),
        early: count(saved.early),
        fooled: count(saved.fooled),
        disgraces: count(saved.disgraces),
        lawmenShot: count(saved.lawmenShot),
        outlawsSpared: count(saved.outlawsSpared),
        lawmenSpared: count(saved.lawmenSpared),
    };
}

export function saveStats(stats: Stats): void {
    write(STATS_STORAGE_KEY, stats);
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

function read(key: string): object {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (typeof parsed === 'object' && parsed !== null) return parsed;
    } catch {
        // No storage (private mode) or a corrupt value: start fresh.
    }
    return {};
}

function write(key: string, value: object): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // It still lasts until the page closes.
    }
}

const count = (value: unknown): number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
