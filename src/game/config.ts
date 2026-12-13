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

/** Color shown before the first screen draws anything. */
export const CLEAR_COLOR: ColorSource = 0x028af8;

/** Palette used by the screens. */
export const COLORS = {
    clear: 0x028af8,
    gameOver: 0xff0000,
    white: 0xffffff,
    black: 0x000000,
    /** Tic-tac-toe board backdrop. */
    board: 0x0f172a,
    /** Grid lines and board frame. */
    boardLine: 0x334155,
    /** Player mark (X). */
    xMark: 0x38bdf8,
    /** AI mark (O). */
    oMark: 0xfb7185,
    /** Winning-line highlight. */
    win: 0xfbbf24,
} as const;

/** Tic-tac-toe board dimensions, in cells. */
export const TIC_TAC_TOE_COLS = 32;
export const TIC_TAC_TOE_ROWS = 32;
/** Marks in a row needed to win. */
export const TIC_TAC_TOE_WIN_LENGTH = 10;
/** How many marks a player places before the turn passes to the other side. */
export const TIC_TAC_TOE_MOVES_PER_TURN = 1;
/** Drawn side length of the board, in design units (the board is square). */
export const TIC_TAC_TOE_BOARD_SIZE = 600;
/** How many boards self-play at once; switch between them with the carousel. */
export const TIC_TAC_TOE_STAGES = 5000;
/** Delay between automatic moves in the simulations, in milliseconds. */
export const TIC_TAC_TOE_AUTO_MOVE_MS = 60;
/**
 * Per-frame millisecond budget for the whole simulation. Moves that don't fit
 * wait for the next frame, so a large `TIC_TAC_TOE_STAGES` slows the boards down
 * instead of the frame rate.
 */
export const TIC_TAC_TOE_SIM_BUDGET_MS = 22;

/** Unique keys used with `ScreenManager.register` and `ScreenManager.start`. */
export const SCREENS = {
    Preloader: 'Preloader',
    MainMenu: 'MainMenu',
    Game: 'Game',
    GameOver: 'GameOver',
} as const;

/** Bundled text face. The preloader loads it before any label is created. */
export const FONT_FAMILY = 'Titan One';

/** Registry of static assets. Keep every alias/path here so it is easy to swap. */
export const ASSETS = {
    background: { alias: 'background', src: 'assets/bg.png' },
    logo: { alias: 'logo', src: 'assets/logo.svg' },
} as const;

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
