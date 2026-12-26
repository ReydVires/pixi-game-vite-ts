import { Container } from 'pixi.js';
import { ShotEffects } from '../components/ShotEffects';
import { COLORS, GAME_HEIGHT, SCREEN_CENTER } from '../config';
import { createColorBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import type { Unsubscribe } from '../core/input/PointerInput';
import type { Screen, ScreenContext } from '../core/screens/Screen';

/** Where the placeholder's shots come from, until there is a gunslinger to hold the gun. */
const MUZZLE = { x: SCREEN_CENTER.x, y: GAME_HEIGHT - 160 };

/**
 * The gameplay screen — this is where the actual game goes.
 *
 * By the time `init()` runs the preloader has already loaded the display font,
 * so labels are safe to create here. For now it is a firing range: every tap
 * fires a shot that lands where the player tapped.
 */
export class GameplayScreen implements Screen {
    private effects: ShotEffects | null = null;
    private stopTap: Unsubscribe | null = null;

    init(context: ScreenContext, _params: void): void {
        const { world, responsive, input } = context;

        // The backdrop stays outside the scene, so a shake never bares its edge.
        world.addChild(createColorBackground(COLORS.clear, responsive));

        const scene = new Container();
        world.addChild(scene);

        const title = createLabel('Tap to shoot');
        title.anchor.set(0.5);
        title.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y);
        scene.addChild(title);

        const effects = new ShotEffects(scene, context);
        this.effects = effects;

        this.stopTap = input.on((event) => {
            // The hit holds the world still, trigger finger included.
            if (effects.frozen) return;

            const target = responsive.toWorld(event);
            effects.fire(MUZZLE, target);
            effects.hit(target, MUZZLE);
        });
    }

    update(dt: number): void {
        this.effects?.step(dt);
    }

    destroy(): void {
        this.stopTap?.();
        this.stopTap = null;
        this.effects = null;
    }
}
