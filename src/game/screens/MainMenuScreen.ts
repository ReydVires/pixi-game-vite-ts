import type { Container, Text } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { Pulse } from '../components/Pulse';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, SCREENS, SCREEN_CENTER, TITLE } from '../config';
import { createButton } from '../core/display/button';
import { createLabel } from '../core/display/label';
import { createSceneButton } from '../core/display/sceneButton';
import { createSoundToggle } from '../core/display/soundToggle';
import { Entity } from '../core/ecs/Entity';
import type { Unsubscribe } from '../core/input/PointerInput';
import type { ViewportMetrics } from '../core/responsive/Responsive';
import type { Screen, ScreenContext } from '../core/screens/screen';
import type { Nullable } from '../core/types';
import { WetlandBackdrop } from '../entities/WetlandBackdrop';
import { allLevelsPlayed, isLetterOpened, isTutorialDone, startingStageId } from '../rules/progress';

/** Wordmark size, matching the preloader's so the hand-off between the two is quiet. */
const WORDMARK_SIZE = 64;
/**
 * Where the Play button sits, as a share of the design box's height rather than
 * a pixel offset — so it stays proportionally placed if the design box changes.
 */
const PLAY_Y = 0.89;

export class MainMenuScreen implements Screen {
    private readonly entities: Entity[] = [];
    private stopListening: Nullable<Unsubscribe> = null;
    private info: Nullable<Text> = null;
    private sound: Nullable<Container> = null;

    init(context: ScreenContext, _params: void): void {
        const { world, ui, screens, responsive, audio } = context;

        // Backdrop lives in the world layer so it can bleed past the design area.
        world.addChild(new WetlandBackdrop(responsive, 'day'));

        // Menu chrome lives in the ui layer, always inside the design area.
        const wordmark = new Entity();
        const name = createLabel(TITLE, {
            fontSize: WORDMARK_SIZE,
            fill: COLORS.star,
            stroke: { width: 6 },
        });
        name.anchor.set(0.5);
        wordmark.addChild(name);
        wordmark.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y - 300);
        // The name breathes rather than spins: rotated text is unreadable.
        wordmark.addComponent(new Pulse(wordmark, { periodMs: 1500 }));
        ui.addChild(wordmark);
        this.entities.push(wordmark);

        const play = createButton('Play', () => {
            audio.play(SFX.tap);
            this.stopListening?.();
            this.stopListening = null;
            void screens.start(SCREENS.Play, { stageId: startingStageId() });
        }, { width: 340, height: 88, fontSize: 40 });
        play.position.set(SCREEN_CENTER.x, GAME_HEIGHT * PLAY_Y);
        ui.addChild(play);

        // Once every level has been played the run is done, and a picker opens
        // so any one of them can be replayed. Before that the menu stays a
        // single button, since Play already continues where the run left off.
        if (allLevelsPlayed()) {
            const levels = createButton('Choose a level', () => {
                audio.play(SFX.tap);
                this.stopListening?.();
                this.stopListening = null;
                void screens.start(SCREENS.LevelSelect);
            }, { width: 340, height: 80, fontSize: 32, fill: COLORS.buttonAlt });
            levels.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y + 130);
            ui.addChild(levels);
        }

        // Once the run has been finished there is a present waiting: the button
        // reopens the celebration, not the letter, so the reveal can be watched
        // again — reading the letter is the Celebration screen's own button.
        if (isLetterOpened()) {
            const reward = createSceneButton('Open the reward', () => {
                audio.play(SFX.tap);
                this.stopListening?.();
                this.stopListening = null;
                void screens.start(SCREENS.Celebration);
            });
            reward.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y + 240);
            ui.addChild(reward);
        }

        // Top corner, away from the logo and the Play button. The toggle only
        // flips the mute; confirming the sound is back is the screen's job, so
        // the click is wired here rather than inside the button.
        //
        // `layout` anchors it to `safeArea`, which follows the physical screen
        // edge and the notch rather than the design box — on a tall phone the
        // design box is letterboxed, and anchoring to it would strand the
        // button well below the top.
        this.sound = createSoundToggle(audio);
        this.sound.on('pointerdown', () => {
            if (!audio.muted) audio.play(SFX.tap);
        });
        ui.addChild(this.sound);

        // A tiny blurb so first-time players know the tutorial is ahead — only
        // until it has actually been won; a returning player needs no forecast.
        if (!isTutorialDone()) {
            const tut = createLabel(
                'Starts with a quick tutorial — tap the first capy, then they escape',
                { fontSize: 16, fill: COLORS.white },
            );
            tut.anchor.set(0.5);
            tut.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y + 230);
            ui.addChild(tut);
        }

        // Demonstrates reacting to the live viewport (orientation + breakpoint).
        this.info = createLabel('', { fontSize: 18, fill: COLORS.white });
        this.info.anchor.set(0.5);
        ui.addChild(this.info);
        this.layout(responsive.viewport);
    }

    update(dt: number): void {
        for (const entity of this.entities) {
            entity.update(dt);
        }
    }

    onResize(viewport: ViewportMetrics): void {
        this.layout(viewport);
    }

    destroy(): void {
        this.stopListening?.();
        this.stopListening = null;
        this.entities.length = 0;
        this.info = null;
        this.sound = null;
    }

    /** Pin the chrome to the visible screen, not the centered design box. */
    private layout(viewport: ViewportMetrics): void {
        this.sound?.position.set(GAME_WIDTH - 64, viewport.safeArea.y + 64);

        if (!this.info) return;

        const { visibleBounds } = viewport;
        this.info.text = `from ${viewport.breakpoint} · @2026`;
        this.info.position.set(SCREEN_CENTER.x, visibleBounds.y + visibleBounds.height - 40);
    }
}
