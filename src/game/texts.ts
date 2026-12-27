import type { Language } from './config';

/** What the statistics dialog lists, top to bottom. */
export const STAT_SECTIONS = [
    { id: 'record', rows: ['wins', 'losses', 'longestStreak', 'streak'] },
    { id: 'shooting', rows: ['bestReaction', 'perfects', 'criticals', 'clashes'] },
    { id: 'honor', rows: ['outlawsSpared', 'lawmenSpared', 'disgraces', 'lawmenShot'] },
    { id: 'losses', rows: ['tooSlow', 'early', 'fooled'] },
] as const;
export type StatSectionId = (typeof STAT_SECTIONS)[number]['id'];
export type StatId = (typeof STAT_SECTIONS)[number]['rows'][number];

/**
 * Every sentence the game shows, except what belongs to an entry in `config.ts`
 * (weapon names, fake-outs and stage hints), which is translated right there.
 *
 * The pixel font is wide and nothing wraps, so mind the longest line that fits
 * across the screen: 10 characters in a headline, 24 in a detail or banner line,
 * and 32 in a prompt, the status, or the weapon picker.
 */
export interface Texts {
    readonly status: (level: number, best: number, wins: number) => string;
    /** Shown while the sound is off, with the key that brings it back. At most 10 characters. */
    readonly muted: string;

    // Headlines
    readonly title: string;
    readonly steady: string;
    /** The signal. Fake-out words are look-alikes of this one: see `FAKE_OUTS`. */
    readonly draw: string;
    readonly tooEarly: string;
    readonly clash: string;
    readonly perfect: string;
    readonly win: string;
    readonly lose: string;
    readonly foul: string;
    readonly sparedLawman: string;
    readonly sparedOutlaw: string;
    readonly wrongedLawman: string;
    readonly wrongedOutlaw: string;
    readonly headshot: string;
    /** Below `headshot`, at most 16 characters. */
    readonly critical: string;

    // Details, under the headline
    readonly howTo: string;
    readonly noTricks: string;
    readonly forgiven: string;
    readonly you: (ms: number) => string;
    readonly opponent: (ms: number) => string;
    readonly perfectLimit: (ms: number) => string;
    readonly backToStart: string;
    readonly fooled: string;
    readonly drewEarly: string;
    readonly sparedLawmanDetail: string;
    readonly sparedOutlawDetail: string;
    readonly wrongedLawmanDetail: string;
    readonly wrongedOutlawDetail: string;
    readonly newWeapon: (name: string) => string;

    // Prompts, at the bottom
    readonly start: string;
    readonly again: string;
    readonly clashPrompt: string;

    // Weapon picker
    readonly nextWeapon: (name: string, wins: number) => string;
    readonly opponentDelay: (ms: number) => string;
    readonly perfectBonus: (ms: number) => string;
    readonly spareShots: (count: number) => string;
    readonly noPerk: string;

    readonly stats: {
        /** At most 9 characters. */
        readonly button: string;
        /** At most 12 characters. */
        readonly title: string;
        readonly sections: Readonly<Record<StatSectionId, string>>;
        /** At most 18 characters, which leaves room for the number. */
        readonly rows: Readonly<Record<StatId, string>>;
    };
}

export const TEXTS: Readonly<Record<Language, Texts>> = {
    en: {
        status: (level, best, wins) => `LEVEL ${level}  BEST ${best}  WINS ${wins}`,
        muted: 'MUTED [M]',

        title: 'QUICK DRAW',
        steady: 'Steady...',
        draw: 'DRAW!',
        tooEarly: 'TOO EARLY!',
        clash: 'CLASH!',
        perfect: 'PERFECT!',
        win: 'YOU WIN',
        lose: 'TOO SLOW',
        foul: 'FOUL!',
        sparedLawman: 'GOOD EYE!',
        sparedOutlaw: 'MERCY!',
        wrongedLawman: 'OUTLAWED!',
        wrongedOutlaw: 'DISGRACE!',
        headshot: 'HEADSHOT!',
        critical: 'CRITICAL HIT',

        howTo: 'Wait for the signal,\nthen shoot first.',
        noTricks: 'No tricks this time.',
        forgiven: 'Forgiven. Hold...',
        you: (ms) => `You: ${ms} ms`,
        opponent: (ms) => `Opponent: ${ms} ms`,
        perfectLimit: (ms) => `Perfect: ${ms} ms or less`,
        backToStart: 'Back to level 1',
        fooled: 'You fell for a fake.',
        drewEarly: 'You drew too early.',
        sparedLawmanDetail: 'He was a lawman.\nYou held your fire.',
        sparedOutlawDetail: 'He gave up.\nYou held your fire.',
        wrongedLawmanDetail: 'You shot a lawman.',
        wrongedOutlawDetail: 'He had given up.',
        newWeapon: (name) => `NEW WEAPON: ${name}`,

        start: 'Tap or Space to start',
        again: 'Tap or Space to duel again',
        clashPrompt: 'Nobody hit. Get ready!',

        nextWeapon: (name, wins) => `Next: ${name} in ${wins} ${wins === 1 ? 'win' : 'wins'}`,
        opponentDelay: (ms) => `Opponent +${ms} ms`,
        perfectBonus: (ms) => `Perfect +${ms} ms`,
        spareShots: (count) => `Forgives ${count} early ${count === 1 ? 'shot' : 'shots'}`,
        noPerk: 'No tricks',

        stats: {
            button: 'STATS',
            title: 'STATISTICS',
            sections: { record: 'RECORD', shooting: 'SHOOTING', honor: 'HONOR', losses: 'HOW YOU LOST' },
            rows: {
                wins: 'Wins',
                losses: 'Losses',
                longestStreak: 'Longest streak',
                streak: 'Current streak',
                bestReaction: 'Best reaction',
                perfects: 'Perfect shots',
                criticals: 'Critical hits',
                clashes: 'Bullet clashes',
                outlawsSpared: 'Outlaws spared',
                lawmenSpared: 'Lawmen spared',
                disgraces: 'Disgraces',
                lawmenShot: 'Lawmen shot',
                tooSlow: 'Too slow',
                early: 'Drew too early',
                fooled: 'Fell for a fake',
            },
        },
    },
    id: {
        status: (level, best, wins) => `LEVEL ${level}  REKOR ${best}  MENANG ${wins}`,
        muted: 'SENYAP [M]',

        title: 'ADU CEPAT',
        steady: 'Tenang...',
        draw: 'TEMBAK!',
        tooEarly: 'SABAR!',
        clash: 'BENTROK!',
        perfect: 'SEMPURNA!',
        win: 'MENANG!',
        lose: 'LAMBAT!',
        foul: 'CURANG!',
        sparedLawman: 'MATA JELI!',
        sparedOutlaw: 'DIAMPUNI!',
        wrongedLawman: 'BURONAN!',
        wrongedOutlaw: 'MEMALUKAN!',
        headshot: 'HEADSHOT!',
        critical: 'TEMBAKAN KRITIS',

        howTo: 'Tunggu aba-aba,\nlalu tembak duluan.',
        noTricks: 'Kali ini tanpa tipuan.',
        forgiven: 'Dimaafkan. Tahan...',
        you: (ms) => `Kamu: ${ms} ms`,
        opponent: (ms) => `Lawan: ${ms} ms`,
        perfectLimit: (ms) => `Sempurna: maks. ${ms} ms`,
        backToStart: 'Kembali ke level 1',
        fooled: 'Kamu kena tipu.',
        drewEarly: 'Belum ada aba-aba.',
        sparedLawmanDetail: 'Dia ternyata sheriff.\nKamu menahan tembakan.',
        sparedOutlawDetail: 'Dia menyerah.\nKamu menahan tembakan.',
        wrongedLawmanDetail: 'Kamu menembak sheriff.',
        wrongedOutlawDetail: 'Dia sudah menyerah.',
        newWeapon: (name) => `DAPAT ${name}!`,

        start: 'Ketuk/Spasi untuk mulai',
        again: 'Ketuk/Spasi untuk duel lagi',
        clashPrompt: 'Tak ada yang kena. Siap-siap!',

        nextWeapon: (name, wins) => `${name}: ${wins} menang lagi`,
        opponentDelay: (ms) => `Lawan +${ms} ms`,
        perfectBonus: (ms) => `Sempurna +${ms} ms`,
        spareShots: (count) => `Maafkan ${count} tembakan dini`,
        noPerk: 'Tanpa keistimewaan',

        stats: {
            button: 'STATISTIK',
            title: 'STATISTIK',
            sections: { record: 'CATATAN', shooting: 'TEMBAKAN', honor: 'KEHORMATAN', losses: 'SEBAB KALAH' },
            rows: {
                wins: 'Menang',
                losses: 'Kalah',
                longestStreak: 'Beruntun terbanyak',
                streak: 'Beruntun saat ini',
                bestReaction: 'Reaksi terbaik',
                perfects: 'Tembakan sempurna',
                criticals: 'Tembakan kritis',
                clashes: 'Peluru bentrok',
                outlawsSpared: 'Bandit diampuni',
                lawmenSpared: 'Sheriff diampuni',
                disgraces: 'Aksi memalukan',
                lawmenShot: 'Sheriff ditembak',
                tooSlow: 'Terlalu lambat',
                early: 'Terlalu dini',
                fooled: 'Kena tipu',
            },
        },
    },
};
