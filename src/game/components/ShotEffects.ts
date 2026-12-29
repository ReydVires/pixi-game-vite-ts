import { Container, Sprite, Texture } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { SHOT_COLORS, SHOT_FEEL } from '../config';
import type { ShotVoice } from '../config';
import type { ScreenContext } from '../core/screens/Screen';
import { BulletClash } from './BulletClash';
import { BulletTrail } from './BulletTrail';
import { Coins } from './Coins';
import { Flash } from './Flash';
import { MuzzleFlash } from './MuzzleFlash';
import { Shake } from './Shake';
import { Sparks } from './Sparks';

/** The plain revolver, as `SHOT_FEEL` describes it. */
const PLAIN_VOICE: ShotVoice = { shot: 'gunshot', ready: 'ready', kick: 1 };
/** Longest frame the effects will honour, so a tab switch doesn't swallow a shot. */
const MAX_FRAME_MS = 50;
/** Sparks skip their first instant: the freeze should catch them flying, not as one dot. */
const SPARK_HEAD_START_MS = 45;

/**
 * Everything a revolver shot does to the screen and the speakers.
 *
 * The game decides *when* a shot is fired and whether it lands; this only shows
 * it. `scene` is the container that shakes. It must rest at `(0, 0)`. The
 * effects draw on top of what it holds when this is constructed, except a
 * bullet's trail, which passes behind.
 *
 * ```ts
 * this.effects = new ShotEffects(scene, context);
 *
 * this.effects.fire(muzzle, target); // bang: flash, smoke, kick, gunshot
 * this.effects.hit(target, muzzle);  // it landed: sparks, big kick, thud, freeze
 * this.effects.clash(muzzle, theirs, voice, onMeet); // both fired: the bullets meet
 * this.effects.clear();              // next round: sweep up what is left lying around
 *
 * update(dt: number): void {
 *     const gameDt = this.effects.step(dt); // 0 while frozen on a hit
 *     this.outlaw.update(gameDt);
 * }
 * ```
 */
export class ShotEffects {
    private readonly muzzle = new MuzzleFlash();
    /** The opponent's flash in a clash, when both guns go off at once. */
    private readonly rivalMuzzle = new MuzzleFlash();
    private readonly bullets = new BulletClash();
    private readonly sparks = new Sparks();
    private readonly trail = new BulletTrail();
    private readonly coins = new Coins();
    private readonly overlay = new Sprite(Texture.WHITE);
    private readonly flash = new Flash(this.overlay, SHOT_FEEL.screenFlash);
    private readonly shake: Shake;
    private freezeLeft = 0;
    /** What bursts out of a hit once the world moves again. */
    private spill: (() => void) | null = null;
    private flashWait = 0;

    constructor(
        scene: Container,
        private readonly context: Pick<ScreenContext, 'audio' | 'responsive'>,
    ) {
        this.shake = new Shake(scene);
        this.overlay.tint = SHOT_COLORS.muzzleCore;

        const layer = new Container();
        layer.eventMode = 'none';
        layer.addChild(
            this.coins.view,
            this.bullets.view,
            this.sparks.view,
            this.muzzle.view,
            this.rivalMuzzle.view,
            this.overlay,
        );
        scene.addChildAt(this.trail.view, 0);
        scene.addChild(layer);
    }

    /** True while a hit holds the world still. */
    get frozen(): boolean {
        return this.freezeLeft > 0;
    }

    /** The gun goes off at `from`, aimed at `toward`. `voice` makes it a bigger or smaller gun. */
    fire(from: PointData, toward: PointData, voice: ShotVoice = PLAIN_VOICE): void {
        const angle = Math.atan2(toward.y - from.y, toward.x - from.x);

        this.muzzle.start(from.x, from.y, angle);
        this.sparks.emit({ ...SHOT_FEEL.smoke, ...pointOf(from), color: SHOT_COLORS.smoke, cone: [angle, 0.7] });
        if (voice.special === 'trail') this.trail.start(from, toward);
        if (voice.special === 'blaze') {
            const { cone, ...jet } = SHOT_FEEL.blaze.jet;
            this.sparks.emit({ ...jet, ...pointOf(from), color: SHOT_COLORS.muzzleEdge, cone: [angle, cone] });
        }
        this.shake.start({ ...SHOT_FEEL.fireShake, amplitude: SHOT_FEEL.fireShake.amplitude * voice.kick });
        this.flashScreen();
        this.context.audio.play(voice.shot, { rate: this.randomRate() });
    }

    /**
     * Both guns go off at once and the bullets meet halfway, in slow motion.
     * `from` is the player's muzzle, on the left, and `voice` their gun.
     * `onMeet` runs on the impact.
     */
    clash(from: PointData, rival: PointData, voice: ShotVoice, onMeet: () => void): void {
        const { sparks, embers, shake, freezeMs, opponentRate, volume } = SHOT_FEEL.clash;
        const { audio } = this.context;

        this.muzzle.start(from.x, from.y, 0);
        this.rivalMuzzle.start(rival.x, rival.y, Math.PI);
        for (const [at, angle] of [[from, 0], [rival, Math.PI]] as const) {
            this.sparks.emit({ ...SHOT_FEEL.smoke, ...pointOf(at), color: SHOT_COLORS.smoke, cone: [angle, 0.7] });
        }
        this.shake.start({ ...SHOT_FEEL.fireShake, amplitude: SHOT_FEEL.fireShake.amplitude * voice.kick });
        this.flashScreen();
        // Two at once would clip at full level.
        audio.play(voice.shot, { rate: this.randomRate(), volume });
        audio.play(SFX.gunshot, { rate: opponentRate * this.randomRate(), volume });

        this.bullets.start(from, rival, (at) => {
            this.sparks.emit({ ...sparks, ...at, color: SHOT_COLORS.spark }, SPARK_HEAD_START_MS);
            this.sparks.emit({ ...embers, ...at, color: SHOT_COLORS.ember }, SPARK_HEAD_START_MS);
            this.shake.start(shake);
            this.flashScreen();
            this.freezeLeft = freezeMs;
            audio.play(SFX.clang, { rate: this.randomRate() });
            onMeet();
        });
    }

    /** The bullet lands at `at`, having come from `from`, and holds the world still for `freezeMs`. */
    hit(
        at: PointData,
        from: PointData,
        voice: ShotVoice = PLAIN_VOICE,
        freezeMs: number = SHOT_FEEL.hitFreezeMs,
    ): void {
        const back = Math.atan2(from.y - at.y, from.x - at.x);

        // Sparks spray back at the shooter; embers go everywhere.
        this.sparks.emit(
            { ...SHOT_FEEL.sparks, ...pointOf(at), color: SHOT_COLORS.spark, cone: [back, 1.2] },
            SPARK_HEAD_START_MS,
        );
        this.sparks.emit({ ...SHOT_FEEL.embers, ...pointOf(at), color: SHOT_COLORS.ember }, SPARK_HEAD_START_MS);
        this.shake.start(SHOT_FEEL.hitShake);
        this.freezeLeft = freezeMs;
        this.context.audio.play(SFX.hit, { rate: this.randomRate() });

        if (voice.special === 'coins') {
            const source = pointOf(at);
            this.spill = () => {
                this.coins.burst(source);
                this.context.audio.play(SFX.coins);
            };
        }
        if (voice.special === 'blaze') {
            const source = pointOf(at);
            const { flames, rise } = SHOT_FEEL.blaze;
            this.spill = () => {
                for (const flame of flames) this.sparks.emit({ ...flame, ...rise, ...source });
                this.context.audio.play(SFX.blaze);
            };
        }
    }

    /** A body hits the ground at `at`: dust and a thud. */
    land(at: PointData): void {
        this.sparks.emit({ ...SHOT_FEEL.knockDown.dust, ...pointOf(at), color: SHOT_COLORS.dust });
        this.shake.start(SHOT_FEEL.fireShake);
        this.context.audio.play(SFX.bodyFall);
    }

    /** Sweep away what outlives a shot, before the next round. */
    clear(): void {
        this.spill = null;
        this.coins.clear();
        this.trail.clear();
        this.bullets.clear();
    }

    /**
     * Advance the effects by a frame and return how much of it the game should
     * simulate: `0` while frozen, a part of it in slow motion, `dt` otherwise.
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
        const moving = frame - held;
        const live = this.bullets.flying ? moving * SHOT_FEEL.clash.slowMo : moving;
        // The flight is timed in real time: it is what the slow motion is for.
        this.bullets.update(moving);
        if (this.spill && !this.frozen) {
            this.spill();
            this.spill = null;
        }

        this.muzzle.update(live);
        this.rivalMuzzle.update(live);
        this.sparks.update(live);
        this.trail.update(live);
        this.coins.update(live);
        return live;
    }

    /** Flash the whole screen, unless the last flash was too recent to be safe. */
    private flashScreen(): void {
        if (this.flashWait > 0) return;
        this.coverScreen();
        this.flash.start();
        this.flashWait = SHOT_FEEL.screenFlash.minGapMs;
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
