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
 * 22 in a prompt, and 29 in the weapon picker, all perks together.
 */
export interface Texts {
    /** Names on the scoreboard, at most 9 characters. `wins` is on the next weapon's poster too: at most 6. */
    readonly level: string;
    readonly best: string;
    readonly wins: string;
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

    // Prompts, at the bottom
    readonly start: string;
    readonly again: string;
    readonly clashPrompt: string;

    // Weapon picker
    readonly opponentDelay: (ms: number) => string;
    readonly perfectBonus: (ms: number) => string;
    readonly spareShots: (count: number) => string;
    readonly noPerk: string;

    // Weapon rewards
    /** Over the next weapon to earn, at most 11 characters. */
    readonly nextWeapon: string;
    /** The same poster for a secret weapon: how many of its statistics are there. At most 11 characters. */
    readonly secretCount: (done: number, total: number) => string;
    /** Over a weapon just earned, at most 29 characters. */
    readonly newWeapon: string;
    readonly newSecretWeapon: string;
    /** `opponentDelay` and `perfectBonus` spelled out, at most 29 characters each. */
    readonly opponentSlower: (ms: number) => string;
    readonly perfectEasier: (ms: number) => string;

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
        level: 'LEVEL',
        best: 'BEST',
        wins: 'WINS',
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

        start: 'Tap or Space to start',
        again: 'Tap or Space to duel',
        clashPrompt: 'Nobody hit. Get ready!',

        opponentDelay: (ms) => `Opponent +${ms}ms`,
        perfectBonus: (ms) => `Perfect +${ms}ms`,
        spareShots: (count) => `Forgives ${count} early ${count === 1 ? 'shot' : 'shots'}`,
        noPerk: 'No tricks',

        nextWeapon: 'NEXT WEAPON',
        secretCount: (done, total) => `STATS ${done}/${total}`,
        newWeapon: 'NEW WEAPON! SWAP WITH < >',
        newSecretWeapon: 'SECRET WEAPON! SWAP WITH < >',
        opponentSlower: (ms) => `Opponent shoots ${ms} ms later`,
        perfectEasier: (ms) => `Perfect limit +${ms} ms`,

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
        level: 'LEVEL',
        best: 'REKOR',
        wins: 'MENANG',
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

        start: 'Ketuk/Spasi: mulai',
        again: 'Ketuk/Spasi: duel lagi',
        clashPrompt: 'Meleset! Siap-siap!',

        opponentDelay: (ms) => `Lawan +${ms}ms`,
        perfectBonus: (ms) => `Sempurna +${ms}ms`,
        spareShots: (count) => `Maafkan ${count} tembakan dini`,
        noPerk: 'Tanpa keistimewaan',

        nextWeapon: 'BERIKUTNYA',
        secretCount: (done, total) => `STAT ${done}/${total}`,
        newWeapon: 'SENJATA BARU! GANTI: < >',
        newSecretWeapon: 'SENJATA RAHASIA! GANTI: < >',
        opponentSlower: (ms) => `Lawan ${ms} ms lebih lambat`,
        perfectEasier: (ms) => `Batas sempurna +${ms} ms`,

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
