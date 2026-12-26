import { Container, Sprite, Texture } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { SHOT_COLORS, SHOT_FEEL } from '../config';
import type { ShotVoice } from '../config';
import type { ScreenContext } from '../core/screens/Screen';
import { Flash } from './Flash';
import { MuzzleFlash } from './MuzzleFlash';
import { Shake } from './Shake';
import { Sparks } from './Sparks';

/** The plain revolver, as `SHOT_FEEL` and the gunshot recipe describe it. */
const PLAIN_VOICE: ShotVoice = { rate: 1, kick: 1 };
/** Longest frame the effects will honour, so a tab switch doesn't swallow a shot. */
const MAX_FRAME_MS = 50;
/** Sparks skip their first instant: the freeze should catch them flying, not as one dot. */
const SPARK_HEAD_START_MS = 45;

/**
 * Everything a revolver shot does to the screen and the speakers.
 *
 * The game decides *when* a shot is fired and whether it lands; this only shows
 * it. `scene` is the container that shakes. It must rest at `(0, 0)`, and the
 * effects draw on top of what it holds when this is constructed.
 *
 * ```ts
 * this.effects = new ShotEffects(scene, context);
 *
 * this.effects.fire(muzzle, target); // bang: flash, smoke, kick, gunshot
 * this.effects.hit(target, muzzle);  // it landed: sparks, big kick, thud, freeze
 *
 * update(dt: number): void {
 *     const gameDt = this.effects.step(dt); // 0 while frozen on a hit
 *     this.outlaw.update(gameDt);
 * }
 * ```
 */
export class ShotEffects {
    private readonly muzzle = new MuzzleFlash();
    private readonly sparks = new Sparks();
    private readonly overlay = new Sprite(Texture.WHITE);
    private readonly flash = new Flash(this.overlay, SHOT_FEEL.screenFlash);
    private readonly shake: Shake;
    private freezeLeft = 0;
    private flashWait = 0;

    constructor(
        scene: Container,
        private readonly context: Pick<ScreenContext, 'audio' | 'responsive'>,
    ) {
        this.shake = new Shake(scene);
        this.overlay.tint = SHOT_COLORS.muzzleCore;

        const layer = new Container();
        layer.eventMode = 'none';
        layer.addChild(this.sparks.view, this.muzzle.view, this.overlay);
        scene.addChild(layer);
    }

    /** The gun goes off at `from`, aimed at `toward`. `voice` makes it a bigger or smaller gun. */
    fire(from: PointData, toward: PointData, voice: ShotVoice = PLAIN_VOICE): void {
        const angle = Math.atan2(toward.y - from.y, toward.x - from.x);

        this.muzzle.start(from.x, from.y, angle);
        this.sparks.emit({ ...SHOT_FEEL.smoke, ...pointOf(from), color: SHOT_COLORS.smoke, cone: [angle, 0.7] });
        this.shake.start({ ...SHOT_FEEL.fireShake, amplitude: SHOT_FEEL.fireShake.amplitude * voice.kick });
        if (this.flashWait <= 0) {
            this.coverScreen();
            this.flash.start();
            this.flashWait = SHOT_FEEL.screenFlash.minGapMs;
        }
        this.context.audio.play(SFX.gunshot, { rate: voice.rate * this.randomRate() });
    }

    /** The bullet lands at `at`, having come from `from`. */
    hit(at: PointData, from: PointData): void {
        const back = Math.atan2(from.y - at.y, from.x - at.x);

        // Sparks spray back at the shooter; embers go everywhere.
        this.sparks.emit(
            { ...SHOT_FEEL.sparks, ...pointOf(at), color: SHOT_COLORS.spark, cone: [back, 1.2] },
            SPARK_HEAD_START_MS,
        );
        this.sparks.emit({ ...SHOT_FEEL.embers, ...pointOf(at), color: SHOT_COLORS.ember }, SPARK_HEAD_START_MS);
        this.shake.start(SHOT_FEEL.hitShake);
        this.freezeLeft = SHOT_FEEL.hitFreezeMs;
        this.context.audio.play(SFX.hit, { rate: this.randomRate() });
    }

    /**
     * Advance the effects by a frame and return how much of it the game should
     * simulate: `0` while frozen, `dt` otherwise.
     *
     * The shake and screen flash run through the freeze; the muzzle flash and
     * sparks hang in the air with everything else.
     */
    step(dt: number): number {
        const frame = Math.min(dt, MAX_FRAME_MS);
        this.shake.update(frame);
        this.flash.update(frame);
        this.flashWait -= frame;

        const held = Math.min(this.freezeLeft, frame);
        this.freezeLeft -= held;
        const live = frame - held;

        this.muzzle.update(live);
        this.sparks.update(live);
        return live;
    }

    /** Fit the overlay to the current viewport, with room for the shake to move it. */
    private coverScreen(): void {
        const { x, y, width, height } = this.context.responsive.visibleBounds;
        const margin = SHOT_FEEL.hitShake.amplitude;
        this.overlay.position.set(x - margin, y - margin);
        this.overlay.setSize(width + margin * 2, height + margin * 2);
    }

    private randomRate(): number {
        return 1 + (Math.random() * 2 - 1) * SHOT_FEEL.pitchSpread;
    }
}

/** Just the coordinates: a Pixi `Point` spreads its private fields too. */
const pointOf = ({ x, y }: PointData): PointData => ({ x, y });
