import type { Container, Text } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { Pulse } from '../components/Pulse';
import { Spin } from '../components/Spin';
import { ASSETS, COLORS, GAME_WIDTH, SCREENS, SCREEN_CENTER } from '../config';
import { createButton } from '../core/display/button';
import { createImage } from '../core/display/image';
import { createLabel } from '../core/display/label';
import { createSceneButton } from '../core/display/sceneButton';
import { createSoundToggle } from '../core/display/soundToggle';
import { Entity } from '../core/ecs/Entity';
import type { Unsubscribe } from '../core/input/PointerInput';
import type { ViewportMetrics } from '../core/responsive/Responsive';
import type { Screen, ScreenContext } from '../core/screens/screen';
import type { Nullable } from '../core/types';
import { WetlandBackdrop } from '../entities/WetlandBackdrop';
import { isLetterOpened, isTutorialDone, startingStageId } from '../rules/progress';

export class MainMenuScreen implements Screen {
    private readonly entities: Entity[] = [];
    private stopListening: Nullable<Unsubscribe> = null;
    private info: Nullable<Text> = null;
    private sound: Nullable<Container> = null;

    init(context: ScreenContext, _params: void): void {
        const { world, ui, assets, screens, responsive, audio } = context;

        // Backdrop lives in the world layer so it can bleed past the design area.
        world.addChild(new WetlandBackdrop(responsive, 'day'));

        // Menu chrome lives in the ui layer, always inside the design area.
        const logo = new Entity();
        const logoImage = createImage(assets.texture(ASSETS.logo));
        logoImage.setSize(0.5 * logoImage.width, 0.5 * logoImage.height);
        logo.addChild(logoImage);
        logo.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y - 200);
        // Two behaviors composed onto one entity — they stack automatically.
        logo.addComponent(new Spin(logo, { speed: 30 }));
        logo.addComponent(new Pulse(logo, { periodMs: 1500 }));
        ui.addChild(logo);
        this.entities.push(logo);

        const play = createButton('Play', () => {
            audio.play(SFX.tap);
            this.stopListening?.();
            this.stopListening = null;
            void screens.start(SCREENS.Play, { stageId: startingStageId() });
        }, { width: 340, height: 88, fontSize: 40 });
        play.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y + 100);
        ui.addChild(play);

        if (isLetterOpened()) {
            const letter = createSceneButton('Read the letter', () => {
                audio.play(SFX.tap);
                this.stopListening?.();
                this.stopListening = null;
                void screens.start(SCREENS.Letter);
            });
            letter.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y + 190);
            ui.addChild(letter);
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
