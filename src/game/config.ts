import type { ColorSource } from 'pixi.js';
import type { DuelRules } from './logic/duel';

/** Logical game resolution. Portrait by default. */
export const GAME_WIDTH = 768;
export const GAME_HEIGHT = 1024;

/** Center of the design resolution — handy for laying out UI. */
export const SCREEN_CENTER = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 };

/**
 * Viewport thresholds (in CSS pixels), measured against the *shortest* side
 * so the breakpoint doesn't flip when the device rotates.
 *
 * shortest < tablet  -> "mobile"
 * shortest < desktop -> "tablet"
 * otherwise          -> "desktop"
 */
export const BREAKPOINTS = { tablet: 600, desktop: 900 } as const;

/** Palette used by the screens. */
export const COLORS = {
    clear: 0x028af8,
    white: 0xffffff,
    black: 0x000000,
    muzzleCore: 0xfff6d8,
    muzzleGlow: 0xffc83d,
    muzzleEdge: 0xf0641e,
    spark: 0xffb62e,
    ember: 0xe8481c,
    smoke: 0xcfc4b4,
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

/** How a shot feels. Times in ms, distances in design px. See `ShotEffects`. */
export const SHOT_FEEL = {
    /** World frozen on a hit. Past ~120 ms it reads as a stutter, not a punch. */
    hitFreezeMs: 90,
    muzzleFlash: { pixel: 11, holdMs: 35, fadeMs: 80 },
    /** Kick of the gun going off, and the bigger one when the bullet lands. */
    fireShake: { amplitude: 9, ms: 180 },
    hitShake: { amplitude: 20, ms: 340 },
    /** Full-screen flash. Faint, and never over 3 a second, to stay safe for photosensitive players. */
    screenFlash: { peak: 0.35, ms: 120, minGapMs: 350 },
    sparks: { count: 18, speed: [260, 900], lifeMs: [180, 460], size: [4, 9] },
    embers: { count: 10, speed: [120, 480], lifeMs: [260, 620], size: [3, 7] },
    smoke: { count: 7, speed: [30, 150], lifeMs: [350, 750], size: [6, 13], gravity: -160 },
    /** Random pitch spread, so repeated shots never sound like one sample. */
    pitchSpread: 0.06,
} as const;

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
    perfectMs: 300,
    // The result ignores input this long, so a late shot can't skip it.
    restartLockMs: 600,
};

/** Colors of the placeholder duel art, by role. */
export const DUEL_COLORS = {
    sky: 0xe08a4a,
    skySignal: 0xb3261e,
    ground: 0x8a5a34,
    leather: 0x4a2c1a,
    skin: 0xe8b88a,
    gun: 0x2b2b33,
    player: 0x2f6f9f,
    opponent: 0x3a3a3a,
    signal: 0xffd23f,
    danger: 0xff6b57,
} as const;

/** Placement and animation of the duel. Presentation only: never affects the rules. */
export const DUEL_VIEW = {
    groundY: 860,
    playerX: 170,
    opponentX: GAME_WIDTH - 170,
    fallMs: 350,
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
    /** Example asset: the logo the preloader loads behind its progress bar. */
    logo: { alias: 'logo', src: 'assets/logo.svg' },
} as const;

/** Bundled text face. The preloader loads it before any label is created. */
export const FONT_FAMILY = 'Titan One';

/**
 * Registry of bundled web fonts. Drop a `.woff2` into `public/assets/fonts/`
 * and list it here, then `await assets.loadFont(...)` before creating text.
 */
export const FONTS = {
    display: {
        alias: 'font-display',
        src: 'assets/fonts/titan-one.woff2',
        family: FONT_FAMILY,
    },
} as const;
