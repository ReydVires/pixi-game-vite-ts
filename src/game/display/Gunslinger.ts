import { Container, Graphics } from 'pixi.js';
import type { ColorSource } from 'pixi.js';
import { COLORS, DUEL_COLORS, DUEL_VIEW } from '../config';

/** Arm angle in radians, from pointing straight ahead. */
const ARM_HOLSTERED = Math.PI * 0.42;
const ARM_AIMING = 0;
/** Pitches forward, toward the middle, so the body stays on narrow screens. */
const FALLEN = Math.PI / 2;

/**
 * Placeholder duelist made of flat blocks. The origin is at the feet; it is
 * drawn facing right, and `facing: -1` mirrors it.
 */
export class Gunslinger extends Container {
    private readonly body = new Container();
    private readonly arm = new Container();
    private readonly flash = new Graphics();
    private flashMs = 0;
    private fallMs = 0;
    private falling = false;

    constructor(coat: ColorSource, facing: 1 | -1) {
        super();
        this.scale.x = facing;

        const figure = new Graphics()
            .rect(-34, -90, 26, 90).rect(8, -90, 26, 90).fill(DUEL_COLORS.leather) // legs
            .rect(-40, -220, 80, 134).fill(coat)
            .rect(-26, -272, 52, 52).fill(DUEL_COLORS.skin)
            .rect(-56, -284, 112, 14).rect(-30, -322, 60, 40).fill(DUEL_COLORS.leather); // hat

        const gunArm = new Graphics()
            .rect(0, -10, 74, 20).fill(coat)
            .rect(70, -16, 48, 12).rect(70, -16, 14, 30).fill(DUEL_COLORS.gun);

        this.flash.rect(118, -28, 36, 36).fill(DUEL_COLORS.signal).rect(126, -20, 52, 20).fill(COLORS.white);
        this.arm.position.set(10, -190);
        this.arm.addChild(gunArm, this.flash);
        this.body.addChild(figure, this.arm);
        this.addChild(this.body);
        this.reset();
    }

    /** Back on their feet with the gun holstered. */
    reset(): void {
        this.falling = false;
        this.fallMs = 0;
        this.flashMs = 0;
        this.flash.visible = false;
        this.body.rotation = 0;
        this.arm.rotation = ARM_HOLSTERED;
    }

    shoot(): void {
        this.arm.rotation = ARM_AIMING;
        this.flashMs = DUEL_VIEW.muzzleFlashMs;
        this.flash.visible = true;
    }

    fall(): void {
        this.falling = true;
    }

    update(dt: number): void {
        if (this.flashMs > 0) {
            this.flashMs -= dt;
            this.flash.visible = this.flashMs > 0;
        }
        if (this.falling) {
            this.fallMs = Math.min(this.fallMs + dt, DUEL_VIEW.fallMs);
            this.body.rotation = FALLEN * (this.fallMs / DUEL_VIEW.fallMs) ** 2;
        }
    }
}
