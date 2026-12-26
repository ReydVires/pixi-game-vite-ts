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
    /** Dusk town street, 480x424 art pixels: larger than the screen so it can bleed past it. */
    town: { alias: 'town', src: 'assets/town.png' },
    /** Character sheets, one row of `POSES`, each frame `FRAME` art pixels. */
    gunslinger: { alias: 'gunslinger', src: 'assets/gunslinger.png' },
    outlaw: { alias: 'outlaw', src: 'assets/outlaw.png' },
    lawman: { alias: 'lawman', src: 'assets/lawman.png' },
} as const;

/** Character poses, in the order they appear on every character sheet. */
export const POSES = ['idle', 'draw', 'shoot', 'hit'] as const;

/** Character sheet geometry, in art pixels. */
export const FRAME = {
    width: 72,
    height: 80,
    /** Row the boots stand on. */
    groundY: 79,
    /** Gun muzzle in the `shoot` pose: distance in front of the feet, and height above the ground. */
    muzzle: { x: 27, y: 53 },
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
