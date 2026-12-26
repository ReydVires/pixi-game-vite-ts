import type { ColorSource } from 'pixi.js';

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
