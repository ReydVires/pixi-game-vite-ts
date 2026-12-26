import { ASSETS, COLORS, FONTS, SCREENS, SCREEN_CENTER } from '../config';
import { createColorBackground } from '../core/display/Background';
import { ProgressBar } from '../core/display/ProgressBar';
import type { Screen, ScreenContext } from '../core/screens/Screen';

/**
 * Draws a backdrop, loads the display font, then loads the game's assets behind
 * an animated progress bar before handing over to the gameplay screen.
 *
 * Everything registered in `ASSETS` is loaded here, so later screens can read
 * `assets.texture(...)` synchronously.
 */
export class PreloaderScreen implements Screen {
    private bar: ProgressBar | null = null;

    async init(context: ScreenContext, _params: void): Promise<void> {
        const { world, ui, assets, screens, responsive } = context;

        world.addChild(createColorBackground(COLORS.clear, responsive));

        // The font has to resolve before any label is created, or text falls
        // back to a browser default.
        await assets.loadFont(FONTS.display);

        // Everything the game draws, loaded behind a progress bar. `assets.load`
        // reports 0..1 progress; `update()` animates the fill toward it.
        const bar = new ProgressBar();
        bar.view.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y);
        ui.addChild(bar.view);
        this.bar = bar;

        const art = Object.values(ASSETS);
        for (const [index, asset] of art.entries()) {
            await assets.load(asset, (progress) => bar.setProgress((index + progress) / art.length));
        }
        bar.setProgress(1);
        await bar.settle();

        // The screen may have been torn down while loading — don't transition then.
        if (this.bar !== bar) return;

        await screens.start(SCREENS.Gameplay);
    }

    update(dt: number): void {
        this.bar?.update(dt);
    }

    destroy(): void {
        this.bar?.destroy();
        this.bar = null;
    }
}
