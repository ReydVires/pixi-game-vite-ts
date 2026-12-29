import type { ColorSource } from 'pixi.js';
import type { SfxName } from './audio/sfx';
import type { DuelRules } from './logic/duel';
import type { DifficultyRules, DuelStage, WeaponRules } from './logic/progress';
import type { StatGoal } from './logic/stats';
import type { DriftStyle } from './rules/drift';

/** Logical game resolution. Portrait by default. */
export const GAME_WIDTH = 768;
export const GAME_HEIGHT = 1024;

/** Center of the design resolution — handy for laying out UI. */
export const SCREEN_CENTER = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 };

/** Languages the game speaks, in the order the switch lists them. The first is the fallback. */
export const LANGUAGES = ['en', 'id'] as const;
export type Language = (typeof LANGUAGES)[number];

/** A text in every language. Sentences of the screens themselves are in `texts.ts`. */
export type Localized = Readonly<Record<Language, string>>;

/** Where the player's own language choice is remembered. */
export const LANGUAGE_STORAGE_KEY = 'game-shooter:language';

/** Language switch, in design px: its middle, the distance between codes, and its tap area. */
export const LANGUAGE_VIEW = {
    // At the side, so a tap in the middle to go again never lands on it.
    x: GAME_WIDTH - 92,
    y: 476,
    gap: 88,
    tap: { width: 176, height: 104 },
} as const;

/**
 * Viewport thresholds (in CSS pixels), measured against the *shortest* side
 * so the breakpoint doesn't flip when the device rotates.
 *
 * shortest < tablet  -> "mobile"
 * shortest < desktop -> "tablet"
 * otherwise          -> "desktop"
 */
export const BREAKPOINTS = { tablet: 600, desktop: 900 } as const;

/**
 * Size of one art pixel in design units, so the screen is 192x256 art pixels.
 * Draw sprites at 1x and scale them by this; keep shapes and positions on
 * multiples of it so everything shares one pixel grid.
 */
export const PIXEL = 4;

/** Wild West palette. Everything on screen should use one of these. */
export const COLORS = {
    /** Backdrop; also set in `index.html` (theme-color) and `public/style.css` (splash). */
    clear: 0x6b3a2e,

    // Darks and leathers
    ink: 0x1a1016,
    darkBrown: 0x3b2027,
    brown: 0x6b3a2e,
    leather: 0x9c5a3c,

    // Sand and paper
    tan: 0xc98a55,
    sand: 0xe6b877,
    cream: 0xf7e3b5,
    white: 0xfff8e7,
    skin: 0xe0a070,

    // Hot accents
    blood: 0x7a1f2b,
    red: 0xc0392f,
    orange: 0xe8703a,
    gold: 0xf6b042,

    // Dusk sky
    dusk: 0x3d2645,
    plum: 0x6d3355,
    rose: 0xb0505f,

    // Cool tones
    navy: 0x23304a,
    denim: 0x3f5f7f,
    sky: 0x7fa6b0,
    darkGreen: 0x3a4a35,
    sage: 0x7a8450,

    // Metal
    darkGrey: 0x47434d,
    steel: 0x8a8791,
    silver: 0xc9c6c4,
} as const;

/** Color shown before the first screen draws anything. */
export const CLEAR_COLOR: ColorSource = COLORS.clear;

/** Sound levels, and where the player's own volume/mute choice is remembered. */
export const AUDIO_SETTINGS = {
    /** Master level, 0..1. */
    masterVolume: 0.8,
    /** Level of the effects bus, relative to master. */
    sfxVolume: 1,
    /** Start muted? A choice saved by the player wins over this. */
    muted: false,
    storageKey: 'game-shooter:audio',
} as const;

/**
 * The sound under a duel. TUNE ME. Times in ms, levels 0..1. The build-up runs
 * only on the time waited so far, never on when the signal is due.
 */
export const SUSPENSE = {
    wind: { level: 0.35, fadeMs: 1500 },
    /** The drone swells over the longest plain wait. */
    dread: { level: 1, fadeMs: 4000 },
    /** It starts once the gun is ready, then speeds up from the first gap to the last over `rampMs`. */
    heartbeat: { firstMs: 900, gapMs: [950, 520], rampMs: 5000, volume: 0.9 },
    /** How fast it all falls silent on the signal, so the click stands alone. */
    cutMs: 40,
} as const;

/** Colors of a shot, by role. */
export const SHOT_COLORS = {
    muzzleCore: COLORS.white,
    muzzleGlow: COLORS.gold,
    muzzleEdge: COLORS.orange,
    spark: COLORS.gold,
    ember: COLORS.red,
    smoke: COLORS.silver,
    dust: COLORS.cream,
    critical: COLORS.red,
} as const;

/** How a shot feels. Times in ms, distances in design px. See `ShotEffects`. */
export const SHOT_FEEL = {
    /** World frozen on a hit. Past ~120 ms it reads as a stutter, not a punch. */
    hitFreezeMs: 90,
    muzzleFlash: { pixel: PIXEL * 2, holdMs: 35, fadeMs: 80 },
    /** Kick of the gun going off, and the bigger one when the bullet lands. */
    fireShake: { amplitude: 9, ms: 180 },
    hitShake: { amplitude: 20, ms: 340 },
    /** Full-screen flash. Faint, and never over 3 a second, to stay safe for photosensitive players. */
    screenFlash: { peak: 0.35, ms: 120, minGapMs: 350 },
    sparks: { count: 18, speed: [260, 900], lifeMs: [180, 460], size: [4, 9] },
    embers: { count: 10, speed: [120, 480], lifeMs: [260, 620], size: [3, 7] },
    smoke: { count: 7, speed: [30, 150], lifeMs: [350, 750], size: [6, 13], gravity: -160 },
    /** Perfect shot: how long the screen stays black, with everything frozen. Input waits for it. */
    criticalMs: 900,
    /** Rifle: how long the streak hangs, and the length of the dashes it breaks into. */
    trail: { ms: 420, dash: 32 },
    /** Shotgun: a short slide back, still standing. */
    pushBack: { distance: 32, ms: 160 },
    /** Golden gun. `floor` spreads the coins around the ground line. */
    coins: {
        count: 26,
        speedX: [-330, 170],
        speedY: [350, 1050],
        lifeMs: [1700, 2600],
        floor: [-24, 20],
        gravity: 2300,
        bounce: 0.45,
        settleSpeed: 260,
        spinRate: 0.018,
    },
    /** Hellfire: a tongue of flame out of the barrel, then the target goes up in it. `cone` of the jet is its half-width. */
    blaze: {
        jet: { count: 16, speed: [240, 820], lifeMs: [140, 380], size: [6, 13], gravity: -200, cone: 0.28 },
        flames: [
            { color: COLORS.red, count: 34, speed: [40, 460], lifeMs: [700, 1500], size: [12, 26] },
            { color: COLORS.orange, count: 28, speed: [40, 380], lifeMs: [550, 1200], size: [9, 20] },
            { color: COLORS.gold, count: 20, speed: [30, 280], lifeMs: [400, 900], size: [6, 14] },
        ],
        rise: { gravity: -380, cone: [-Math.PI / 2, 2.4] },
    },
    /**
     * Headshot: the flight back and the bounce after it. `angle` is how far the
     * body turns, on top of the lean it is drawn with. `middle` and `lying` are
     * the height of the body's middle when standing and when down.
     */
    knockDown: {
        distance: 150,
        height: 130,
        airMs: 460,
        bounceHeight: 22,
        bounceMs: 200,
        angle: Math.PI * 0.36,
        middle: 150,
        lying: 84,
        halfLength: 150,
        dust: { count: 14, speed: [60, 260], lifeMs: [260, 620], size: [4, 9], gravity: -80, cone: [-Math.PI / 2, 1.5] },
    },
    /**
     * Both bullets meet in mid-air. Time runs at `slowMo` for `flightMs` (real
     * time) until they do. Keep `flightMs` above `screenFlash.minGapMs`, or the
     * impact gets no flash.
     */
    clash: {
        flightMs: 480,
        slowMo: 0.2,
        freezeMs: 130,
        shake: { amplitude: 26, ms: 420 },
        /** The opponent's gun, a little deeper so the two shots don't blur into one. */
        opponentRate: 0.85,
        volume: 0.6,
        wave: { ms: 420, radius: [16, 300], blocks: 40 },
        sparks: { count: 34, speed: [300, 1150], lifeMs: [260, 700], size: [4, 10] },
        embers: { count: 16, speed: [120, 620], lifeMs: [400, 900], size: [3, 7] },
    },
    /** Random pitch spread, so repeated shots never sound like one sample. */
    pitchSpread: 0.06,
} as const;

/** Sound names a fake-out may play. */
export type FakeSfx = Extract<SfxName, 'rustle' | 'crow' | 'bell' | 'slam'>;

/** One way to bait an early shot. It never turns the town red: only the real signal does. */
export interface FakeOutLook {
    readonly id: string;
    /** Shown as a headline styled like the signal, and spelled much like it. At most 10 characters. */
    readonly word?: Localized;
    /** Small caption for a noise, so it still works with the sound off. */
    readonly caption?: Localized;
    /** The opponent jerks toward his gun. */
    readonly feint?: boolean;
    readonly sound?: FakeSfx;
}

/** Every fake-out. Each is equally likely; list one twice to see it more. */
export const FAKE_OUTS: readonly FakeOutLook[] = [
    { id: 'feint', feint: true, sound: 'rustle' },
    { id: 'heads-up', word: { en: 'HEADS UP!', id: 'AWAS!' } },
    { id: 'hold-up', word: { en: 'HOLD UP!', id: 'TUNGGU!' } },
    { id: 'watch-out', word: { en: 'WATCH OUT!', id: 'HATI-HATI!' } },
    { id: 'ruckus', word: { en: 'RUCKUS!', id: 'RIBUT!' } },
    { id: 'duck', word: { en: 'DUCK!', id: 'TURUN!' } },
    { id: 'crow', caption: { en: 'CAW! CAW!', id: 'KAOK! KAOK!' }, sound: 'crow' },
    { id: 'bell', caption: { en: 'DONG!', id: 'TENG!' }, sound: 'bell' },
    { id: 'slam', caption: { en: 'SLAM!', id: 'BRAK!' }, sound: 'slam' },
];

/**
 * Duel rules. TUNE ME: every number here is a first guess, not a playtested
 * value. All times are in milliseconds.
 */
export const DUEL: DuelRules = {
    // Suspense before the signal. A wider range is harder to anticipate.
    waitMinMs: 1500,
    waitMaxMs: 4000,
    // How long after the signal the opponent fires. Lower is harder.
    opponentMinMs: 450,
    opponentMaxMs: 650,
    // The perfect rule: win, with a reaction at or under this.
    perfectMs: 240,
    // The result ignores input this long, so a late shot can't skip it.
    restartLockMs: 600,
    // Early shots forgiven. Weapons can add to this.
    spareShots: 0,
    // Fake-outs and yielding opponents are off here; `DIFFICULTY.stages` brings them in.
    fakesMin: 0,
    fakesMax: 0,
    yieldChance: 0,
    fakePool: FAKE_OUTS.map(({ id }) => id),
    fakeMs: 550,
    fakeGapMinMs: 800,
    fakeGapMaxMs: 2200,
    fooledMs: 350,
    // Of the opponents who yield, how many are lawmen.
    lawmanShare: 0.5,
    // Hold fire this long to spare one. Longer than any opponent takes to shoot.
    holdMs: 1200,
    // `DIFFICULTY.stages` sets these along with its twists.
    readMs: 0,
    readPerfectMs: 0,
    clashEnabled: true,
    // Shots this close together meet in mid-air and the round is drawn again.
    // Halved by each clash in a row: 25, 12.5, 6.25...
    clashMs: 25,
    clashShrink: 0.5,
    // The clash plays this long. Keep it well above `SHOT_FEEL.clash.flightMs`.
    clashShowMs: 1700,
    // Suspense before the second signal, shorter than the first.
    redrawWaitMinMs: 900,
    redrawWaitMaxMs: 2200,
};

/** A stage, plus the hint shown on its first level: two lines of at most 24 characters. */
export interface StageInfo extends DuelStage {
    readonly hint?: Localized;
}

/**
 * Rising difficulty. TUNE ME, as with `DUEL`. Each win in a row is a level, and
 * each level moves the opponent's shot time from `DUEL` toward this floor. The
 * floor is near the limit of human reactions: lower and high levels turn unfair.
 */
export const DIFFICULTY: Omit<DifficultyRules, 'stages'> & { readonly stages: readonly StageInfo[] } = {
    floorMinMs: 270,
    floorMaxMs: 350,
    step: 0.12,
    stages: [
        {
            fromLevel: 3,
            fakesMin: 1,
            fakesMax: 1,
            yieldChance: 0,
            readMs: 0,
            perfectBonusMs: 0,
            hint: {
                en: 'Beware of fakes. Shoot\nonly when it turns red.',
                id: 'Awas tipuan. Tembak\nhanya saat layar merah.',
            },
        },
        {
            fromLevel: 5,
            fakesMin: 0,
            fakesMax: 1,
            yieldChance: 0.25,
            readMs: 120,
            perfectBonusMs: 60,
            hint: {
                en: 'Hands up, or a badge?\nThen hold your fire.',
                id: 'Angkat tangan? Lencana?\nTahan tembakanmu.',
            },
        },
        { fromLevel: 7, fakesMin: 0, fakesMax: 2, yieldChance: 0.25, readMs: 120, perfectBonusMs: 60 },
    ],
};

/** Where wins, level and weapon are remembered. Bump the version if the shape changes. */
export const PROGRESS_STORAGE_KEY = 'game-shooter:progress:v1';

/** Where the statistics are remembered. Bump the version if the shape changes. */
export const STATS_STORAGE_KEY = 'game-shooter:stats:v1';

/** Duel colors, by role. */
export const DUEL_COLORS = {
    signal: COLORS.gold,
    danger: COLORS.orange,
    /** Multiplied over the town while the signal is up. */
    signalTint: 0xff5a4a,
    /** Laid over the town to push it back behind the duelists. */
    haze: COLORS.dusk,
} as const;

/** Placement of the duel. Presentation only: never affects the rules. */
export const DUEL_VIEW = {
    groundY: 860,
    playerX: 170,
    opponentX: GAME_WIDTH - 170,
    /** Strength of the haze over the town while the player swaps weapons, 0..1. */
    pickerHaze: 0.6,
} as const;

/** Side of one square frame on the `props` sheet, in art pixels. */
export const PROP_FRAME = 24;

/** Something the wind carries through town. */
export interface DriftLook extends DriftStyle {
    /** Its frames on the `props` sheet: first, and how many. */
    readonly frames: readonly [number, number];
    /** Design px travelled per frame. */
    readonly frameLength: number;
    /** From its middle down to the ground, in art pixels. */
    readonly radius: number;
    /** Shadow on the ground; `width` in art pixels. */
    readonly shadow?: { readonly width: number; readonly color: number; readonly alpha: number };
}

/**
 * The wind through town, back to front: one entry is one thing crossing again
 * and again. TUNE ME: shorten `gapMs` for a busier street. Lanes stay behind the
 * duelists' boots (`DUEL_VIEW.groundY`) and in front of the shops.
 */
export const DRIFT: readonly DriftLook[] = [
    // Small tumbleweed, far side of the street.
    {
        frames: [8, 8],
        frameLength: 22,
        radius: 7,
        lane: [784, 796],
        speed: [110, 160],
        gapMs: [3000, 9000],
        lift: { height: [12, 28], length: 130, bounces: true },
        shadow: { width: 10, color: COLORS.darkBrown, alpha: 0.35 },
    },
    // Big tumbleweed, just behind the duelists.
    {
        frames: [0, 8],
        frameLength: 30,
        radius: 9.5,
        lane: [820, 836],
        speed: [170, 250],
        gapMs: [2500, 8000],
        lift: { height: [24, 56], length: 210, bounces: true },
        shadow: { width: 14, color: COLORS.darkBrown, alpha: 0.35 },
    },
    // Loose newspaper page, floating.
    {
        frames: [16, 4],
        frameLength: 48,
        radius: 0,
        lane: [724, 780],
        speed: [120, 190],
        gapMs: [5000, 14000],
        lift: { height: [40, 110], length: 380, bounces: false },
    },
];

/** Dust: thin wisps blowing along the street, and the puff where a tumbleweed lands. */
export const DRIFT_DUST = {
    count: 7,
    color: COLORS.cream,
    alpha: 0.55,
    width: [24, 88],
    lane: [780, 1000],
    speed: [140, 320],
    gapMs: [400, 3500],
    puff: { count: 4, speed: [20, 70], lifeMs: [200, 420], size: [3, 5], gravity: -60, cone: [-Math.PI / 2, 1.3] },
} as const;

/** Unique keys used with `ScreenManager.register` and `ScreenManager.start`. */
export const SCREENS = {
    Preloader: 'Preloader',
    Gameplay: 'Gameplay',
} as const;

/**
 * Registry of static assets: alias → path under `public/`. Add an entry here
 * (and drop the file into `public/assets/`), then load it in `PreloaderScreen`
 * with `await assets.load(ASSETS.yourKey)` — see the README cookbook.
 */
export const ASSETS = {
    /** Dusk town street, 480x424 art pixels: larger than the screen so it can bleed past it. */
    town: { alias: 'town', src: 'assets/town.png' },
    /** Character sheets, one row of `POSES` (opponents add `OPPONENT_POSES`), each frame `FRAME` art pixels. */
    gunslinger: { alias: 'gunslinger', src: 'assets/gunslinger.png' },
    gunslingerRifle: { alias: 'gunslinger-rifle', src: 'assets/gunslinger-rifle.png' },
    gunslingerShotgun: { alias: 'gunslinger-shotgun', src: 'assets/gunslinger-shotgun.png' },
    gunslingerGolden: { alias: 'gunslinger-golden', src: 'assets/gunslinger-golden.png' },
    gunslingerHellfire: { alias: 'gunslinger-hellfire', src: 'assets/gunslinger-hellfire.png' },
    outlaw: { alias: 'outlaw', src: 'assets/outlaw.png' },
    lawman: { alias: 'lawman', src: 'assets/lawman.png' },
    /** Things that drift through town, one row of `PROP_FRAME` squares. See `DRIFT`. */
    props: { alias: 'props', src: 'assets/props.png' },
} as const;

/** Character poses, in the order they appear on every character sheet. */
export const POSES = ['idle', 'draw', 'shoot', 'hit'] as const;

/**
 * Poses that follow `POSES` on the opponents' sheets. `yield` is hands up for the
 * outlaw and a badge held out for the lawman; `shot` is `hit` without a gun.
 */
export const OPPONENT_POSES = ['feint', 'yield', 'shot'] as const;

/** Character sheet geometry, in art pixels. */
export const FRAME = {
    width: 72,
    height: 80,
    /** Row the boots stand on. */
    groundY: 79,
    /** Revolver muzzle in the `shoot` pose: distance in front of the feet, and height above the ground. */
    muzzle: { x: 27, y: 53 },
    /** Middle of the head in the `hit` and `shot` poses: distance behind the feet, and height. */
    hitHead: { x: 19, y: 52 },
} as const;

/** Sound names a gun may fire with, and be readied with on "Steady...". */
export type ShotSfx = Extract<SfxName, 'gunshot' | 'rifleShot' | 'shotgunShot' | 'goldenShot' | 'hellfireShot'>;
export type ReadySfx = Extract<SfxName, 'ready' | 'rifleReady' | 'shotgunReady'>;

/** How a gun sounds, kicks and hits. */
export interface ShotVoice {
    readonly shot: ShotSfx;
    readonly ready: ReadySfx;
    /** Screen shake, relative to the plain revolver. */
    readonly kick: number;
    /** What sets it apart: a streak in the air, a push that shoves the target back, a burst of coins, or fire. */
    readonly special?: 'trail' | 'push' | 'coins' | 'blaze';
}

/** A weapon the player can carry: its rules, plus how it looks and sounds. */
export interface Weapon extends WeaponRules {
    /** Shown in the picker and when unlocked. At most 12 characters. */
    readonly name: Localized;
    /** Gunslinger sheet holding this weapon. */
    readonly sheet: keyof typeof ASSETS;
    /** Its muzzle on that sheet, measured like `FRAME.muzzle`. */
    readonly muzzle: { readonly x: number; readonly y: number };
    readonly voice: ShotVoice;
    /** Whether a perfect shot plays the headshot critical finish. */
    readonly critical: boolean;
}

/**
 * What a secret weapon asks for: every count under Record, Honor and How you
 * lost in the statistics. A win has to finish it, as the current streak is one.
 */
const SECRET_GOAL: StatGoal = {
    atLeast: 10,
    stats: [
        'wins', 'losses', 'longestStreak', 'streak',
        'outlawsSpared', 'lawmenSpared', 'disgraces', 'lawmenShot',
        'tooSlow', 'early', 'fooled',
    ],
};

/**
 * Total wins that unlocked a weapon before progress remembered what was earned.
 * Only read for saves from back then, so nobody loses a weapon. Leave as is.
 */
export const OLD_UNLOCK_WINS: Readonly<Record<string, number>> = { rifle: 2, shotgun: 5, golden: 10 };

/**
 * Every weapon, in unlock order; the first is owned from the start. TUNE ME:
 * the wins needed and the perks are first guesses. Each perk helps against the
 * faster opponents of `DIFFICULTY`. The picker describes perks from these numbers.
 */
export const WEAPONS: readonly [Weapon, ...Weapon[]] = [
    {
        id: 'revolver',
        name: { en: 'REVOLVER', id: 'REVOLVER' },
        winsToUnlock: 0,
        opponentDelayMs: 0,
        perfectBonusMs: 0,
        spareShots: 0,
        sheet: 'gunslinger',
        muzzle: FRAME.muzzle,
        voice: { shot: 'gunshot', ready: 'ready', kick: 1 },
        critical: false,
        clash: true,
    },
    {
        id: 'rifle',
        name: { en: 'RIFLE', id: 'SENAPAN' },
        winsToUnlock: 10,
        opponentDelayMs: 40,
        perfectBonusMs: 0,
        spareShots: 0,
        sheet: 'gunslingerRifle',
        muzzle: { x: 25, y: 51 },
        voice: { shot: 'rifleShot', ready: 'rifleReady', kick: 1.2, special: 'trail' },
        critical: true,
        clash: false,
    },
    {
        id: 'shotgun',
        name: { en: 'SHOTGUN', id: 'SHOTGUN' },
        winsToUnlock: 25,
        opponentDelayMs: 0,
        perfectBonusMs: 0,
        spareShots: 1,
        sheet: 'gunslingerShotgun',
        muzzle: { x: 19, y: 35 },
        voice: { shot: 'shotgunShot', ready: 'shotgunReady', kick: 1.7, special: 'push' },
        critical: true,
        clash: false,
    },
    {
        id: 'golden',
        name: { en: 'GOLDEN GUN', id: 'PISTOL EMAS' },
        winsToUnlock: 50,
        opponentDelayMs: 60,
        perfectBonusMs: 40,
        spareShots: 0,
        sheet: 'gunslingerGolden',
        muzzle: { x: 27, y: 60 },
        voice: { shot: 'goldenShot', ready: 'ready', kick: 1.3, special: 'coins' },
        critical: true,
        clash: true,
    },
    {
        id: 'hellfire',
        name: { en: 'HELLFIRE', id: 'API NERAKA' },
        winsToUnlock: Infinity,
        goal: SECRET_GOAL,
        opponentDelayMs: 80,
        perfectBonusMs: 60,
        spareShots: 0,
        sheet: 'gunslingerHellfire',
        muzzle: { x: 31, y: 42 },
        voice: { shot: 'hellfireShot', ready: 'ready', kick: 1.6, special: 'blaze' },
        critical: true,
        clash: true,
    },
];

/** Weapon picker layout, in design px. The tap areas are boxes centred on each arrow. */
export const PICKER_VIEW = {
    board: { y: 910, width: 744, height: 80 },
    nameY: 894,
    perkY: 930,
    arrowOffsetX: 288,
    arrowTap: { width: 160, height: 104 },
} as const;

/** Level, best and wins along the top edge, in design px. `nameY` and `valueY` are from its middle. */
export const SCOREBOARD_VIEW = { y: 44, width: 744, height: 80, cellWidth: 240, nameY: -19, valueY: 16 } as const;

/** The call to action along the bottom edge. Keep `blinkMs` above 170, or it flashes over 3 times a second. */
export const PROMPT_VIEW = { y: 988, width: 744, height: 60, blinkMs: 600 } as const;

/** Next weapon to earn, over the sun: it fits between the shop signs. Heights are from its middle. */
export const POSTER_VIEW = {
    y: 412,
    width: 288,
    height: 160,
    captionY: -52,
    nameY: -14,
    barY: 20,
    barWidth: 240,
    barHeight: 20,
    countY: 54,
} as const;

/** The card for a weapon just earned, below the result and above the buttons on the shop walls. */
export const CARD_VIEW = {
    y: 366,
    width: 720,
    height: 160,
    captionY: -56,
    nameY: -11,
    abilityY: 44,
    lineHeight: 28,
    popFrom: 1.3,
    popMs: 260,
} as const;

/** Statistics button and dialog, in design px. */
export const STATS_VIEW = {
    /** On the saloon wall, level with the language switch and as far from a tap in the middle. */
    button: { x: 122, y: 476, width: 232, height: 56, tapHeight: 104 },
    /** Darkness laid over the town behind the dialog, 0..1. */
    dim: 0.7,
    panel: { x: 32, y: 112, width: 704, height: 800 },
    titleY: 172,
    close: { x: 684, y: 168, tap: 96 },
    /** The window the list scrolls behind. It fits 25 characters: a name, a gap and its number. */
    list: { x: 60, y: 224, width: 612, height: 656 },
    barX: 692,
    rowHeight: 48,
    headerHeight: 72,
    /** How long the list glides on after a flick, and how late a release still counts as one, in ms. */
    glideMs: 325,
    flickMs: 60,
} as const;

/** Bundled text face. The preloader loads it before any label is created. */
export const FONT_FAMILY = 'Press Start 2P';

/**
 * The font's glyphs are drawn on an 8x8 grid. Text is only crisp when its size
 * is a multiple of this: 32 gives font pixels exactly one `PIXEL` wide.
 */
export const FONT_GRID = 8;

/**
 * Registry of bundled web fonts. Drop a `.woff2` into `public/assets/fonts/`
 * and list it here, then `await assets.loadFont(...)` before creating text.
 */
export const FONTS = {
    display: {
        alias: 'font-display',
        src: 'assets/fonts/press-start-2p.woff2',
        family: FONT_FAMILY,
    },
} as const;
