import { Application, TextureStyle } from 'pixi.js';
import { registerSfx } from './audio/sfx';
import { CLEAR_COLOR, GAME_HEIGHT, GAME_WIDTH, SCREENS } from './config';
import { AssetLoader } from './core/assets/AssetLoader';
import { AudioManager } from './core/audio/AudioManager';
import { Responsive } from './core/responsive/Responsive';
import { ScreenManager } from './core/screens/ScreenManager';
import { DesignGuideline } from './dev/DesignGuideline';
import { registerScreens } from './screens';

// Sample every texture (sprites and text) with nearest-neighbour so pixel art
// stays sharp when scaled. Must run before any texture is created.
TextureStyle.defaultOptions.scaleMode = 'nearest';

/** Options for {@link Game.start}. */
export interface GameOptions {
    /**
     * Called once the renderer is mounted and drawing, just before the first
     * screen loads its assets. Use it to hide a DOM loading splash or fade the
     * canvas in.
     */
    onReady?: () => void;
}

/**
 * Composition root: builds the Pixi application and every long-lived
 * service, wires the screens together, and starts the first screen.
 */
export class Game {
    readonly app = new Application();
    readonly assets = new AssetLoader();
    readonly audio = new AudioManager();
    readonly responsive: Responsive;
    readonly screens: ScreenManager;

    /** Dev-only responsive overlay; `null` in production builds. */
    private guideline: DesignGuideline | null = null;

    constructor() {
        this.responsive = new Responsive(this.app);
        this.screens = new ScreenManager(this.app, this.assets, this.audio, this.responsive);
        registerSfx(this.audio);
        registerScreens(this.screens);
    }

    /** Initialize the renderer, mount the canvas and start the first screen. */
    async start(parentId: string, options: GameOptions = {}): Promise<this> {
        const parent = document.getElementById(parentId);
        if (!parent) {
            throw new Error(`Game parent element "#${parentId}" not found in the DOM.`);
        }

        await this.app.init({
            width: GAME_WIDTH,
            height: GAME_HEIGHT,
            background: CLEAR_COLOR,
            resolution: devicePixelRatio,
            autoDensity: true,
            antialias: false,
            // Snap sprites to whole screen pixels so they don't shimmer when moving.
            roundPixels: true,
        });

        parent.appendChild(this.app.canvas);

        // Fit the renderer to the viewport and keep it in sync on resize.
        this.responsive.attach(parent);

        // Expose the running game in dev builds so it can be poked at from the console.
        if (import.meta.env.DEV) {
            (globalThis as { game?: Game }).game = this;

            // Responsive guideline: press G to check the design area, letterbox
            // margins and the current mobile/tablet/desktop breakpoint.
            this.guideline = new DesignGuideline(this.app, this.responsive);
            this.guideline.attach();
        }

        // The renderer is up — let the host hide its loading splash.
        options.onReady?.();

        await this.screens.start(SCREENS.Preloader);
        return this;
    }

    /** Tear down the active screen and the renderer. */
    destroy(): void {
        this.guideline?.destroy();
        this.screens.dispose();
        this.audio.destroy();
        this.responsive.destroy();
        this.app.destroy(true);
    }
}
