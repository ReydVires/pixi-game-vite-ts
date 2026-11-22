import { SFX } from '../audio/sfx';
import { Pulse } from '../components/Pulse';
import { COLORS, GAME_HEIGHT, SCREENS, SCREEN_CENTER } from '../config';
import { createButton } from '../core/display/button';
import { createLabel } from '../core/display/label';
import { Entity } from '../core/ecs/Entity';
import type { Screen, ScreenContext } from '../core/screens/screen';
import { WetlandBackdrop } from '../entities/WetlandBackdrop';
import { levelStages } from '../rules/progress';

/** Where the first level button sits, in design px from the top of the box. */
const LIST_TOP = 330;
/** Vertical rhythm of the level list, in design px. */
const ROW_GAP = 96;

/**
 * The level picker, unlocked once every stage has been played.
 *
 * It is purely a way back in: the stages are the same data the run uses, and a
 * tap starts one exactly as the menu's Play button does. No scores or stars are
 * shown, because none are kept — the selection is about access, not records.
 */
export class LevelSelectScreen implements Screen {
    private readonly entities: Entity[] = [];

    init(context: ScreenContext, _params: void): void {
        const { world, ui, screens, responsive, audio } = context;

        // Same habitat as the menu, so the picker reads as a detour rather than
        // a different game.
        world.addChild(new WetlandBackdrop(responsive, 'day'));

        const heading = new Entity();
        const title = createLabel('Choose a level', {
            fontSize: 56,
            fill: COLORS.star,
            stroke: { width: 6 },
        });
        title.anchor.set(0.5);
        heading.addChild(title);
        heading.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y - 360);
        heading.addComponent(new Pulse(heading, { periodMs: 1500 }));
        ui.addChild(heading);
        this.entities.push(heading);

        // One row per level, named by the stage's own title so the table stays
        // the single source of truth for what a level is called.
        levelStages().forEach((stage, index) => {
            const level = createButton(
                stage.title,
                () => {
                    audio.play(SFX.tap);
                    void screens.start(SCREENS.Play, { stageId: stage.id });
                },
                { width: 360, height: 78, fontSize: 36 },
            );
            level.position.set(SCREEN_CENTER.x, LIST_TOP + index * ROW_GAP);
            ui.addChild(level);
        });

        const back = createButton(
            'Back',
            () => {
                audio.play(SFX.tap);
                void screens.start(SCREENS.MainMenu);
            },
            { width: 220, height: 68, fontSize: 30, fill: COLORS.buttonAlt },
        );
        back.position.set(SCREEN_CENTER.x, GAME_HEIGHT - 96);
        ui.addChild(back);
    }

    update(dt: number): void {
        for (const entity of this.entities) {
            entity.update(dt);
        }
    }

    destroy(): void {
        this.entities.length = 0;
    }
}
