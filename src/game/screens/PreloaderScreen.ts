import { FONTS, GAME_HEIGHT, SCREENS, SCREEN_CENTER } from '../config';
import type { Screen, ScreenContext } from '../core/screens/screen';
import type { Nullable } from '../core/types';
import { PondLoader } from '../entities/PondLoader';
import { WetlandBackdrop } from '../entities/WetlandBackdrop';

/** How far down the design box the pad floats — low, so it sits in the open water. */
const POND_Y = GAME_HEIGHT * 0.6;

/**
 * Loads the display font behind the pond loader, then hands over to the menu.
 *
 * The backdrop is drawn, not loaded, so the scene is up on the first frame —
 * the splash never shows a colour waiting for the picture that replaces it.
 */
export class PreloaderScreen implements Screen {
    private pond: Nullable<PondLoader> = null;
    /** Set by `destroy()`; checked once the load finishes. */
    private disposed = false;

    async init(context: ScreenContext, _params: void): Promise<void> {
        const { world, ui, assets, screens, responsive } = context;

        world.addChild(new WetlandBackdrop(responsive, 'day'));

        const pond = new PondLoader();
        pond.view.position.set(SCREEN_CENTER.x, POND_Y);
        ui.addChild(pond.view);
        this.pond = pond;

        // The font is the only thing fetched: the scenery is drawn, so there is
        // no download for the pad to track. Settling anyway keeps the scene up
        // for the pad's full drift across the pond instead of blinking past.
        await assets.loadFont(FONTS.display);
        pond.setProgress(1);

        await pond.settle();

        // The screen may have been torn down while loading — don't transition then.
        if (this.disposed) return;

        await screens.start(SCREENS.MainMenu);
    }

    update(dt: number): void {
        this.pond?.update(dt);
    }

    destroy(): void {
        this.disposed = true;
        this.pond?.destroy();
        this.pond = null;
    }
}
