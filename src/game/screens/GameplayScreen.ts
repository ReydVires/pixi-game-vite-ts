import { COLORS, SCREEN_CENTER } from '../config';
import { createColorBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import type { Screen, ScreenContext } from '../core/screens/Screen';

/**
 * The gameplay screen — this is where the actual game goes.
 *
 * By the time `init()` runs the preloader has already loaded the display font,
 * so labels are safe to create here. Replace the body with your own game.
 */
export class GameplayScreen implements Screen {
    init(context: ScreenContext, _params: void): void {
        const { world, ui, responsive } = context;

        // Backdrop lives in the world layer so it bleeds past the design area.
        world.addChild(createColorBackground(COLORS.clear, responsive));

        const title = createLabel('Gameplay');
        title.anchor.set(0.5);
        title.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y);
        ui.addChild(title);
    }
}
