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
} as const;

/** Color shown before the first screen draws anything. */
export const CLEAR_COLOR: ColorSource = COLORS.clear;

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
    muzzleFlashMs: 120,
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
