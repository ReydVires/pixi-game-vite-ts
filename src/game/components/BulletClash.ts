import { Container, Graphics } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { PIXEL, SHOT_COLORS, SHOT_FEEL } from '../config';
import type { Component } from '../core/entities/Component';
import { Easing } from '../core/tween';

const snap = (value: number): number => Math.round(value / PIXEL) * PIXEL;

/** Two bullets that fly at each other and meet halfway, and the shockwave they leave. */
export class BulletClash implements Component {
    readonly view = new Container();
    private readonly bullets = [new Graphics(), new Graphics()] as const;
    private readonly wave = new Graphics();
    private from: readonly [PointData, PointData] = [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
    ];
    private middle: PointData = { x: 0, y: 0 };
    private stage: 'off' | 'flight' | 'wave' = 'off';
    private elapsed = 0;
    private onMeet: (at: PointData) => void = () => {};

    constructor() {
        for (const bullet of this.bullets) {
            // Drawn nose first, pointing right, with its streak behind it.
            bullet
                .rect(-PIXEL * 22, -PIXEL / 2, PIXEL * 10, PIXEL)
                .fill({ color: SHOT_COLORS.muzzleGlow, alpha: 0.4 })
                .rect(-PIXEL * 12, -PIXEL * 1.5, PIXEL * 6, PIXEL * 3)
                .fill(SHOT_COLORS.muzzleGlow)
                .rect(-PIXEL * 6, -PIXEL * 2.5, PIXEL * 4, PIXEL * 5)
                .fill(SHOT_COLORS.muzzleGlow)
                .rect(-PIXEL * 4, -PIXEL * 1.5, PIXEL * 4, PIXEL * 3)
                .fill(SHOT_COLORS.muzzleCore);
        }
        this.view.addChild(this.wave, ...this.bullets);
        this.clear();
    }

    /** True until the bullets meet. */
    get flying(): boolean {
        return this.stage === 'flight';
    }

    /** Send a bullet from each muzzle. `onMeet` is told where they collide. */
    start(left: PointData, right: PointData, onMeet: (at: PointData) => void): void {
        this.from = [left, right];
        this.middle = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
        this.onMeet = onMeet;
        this.enter('flight');
        this.bullets.forEach((bullet, i) => {
            const { x, y } = this.from[i];
            bullet.rotation = Math.atan2(this.middle.y - y, this.middle.x - x);
        });
        this.fly(0);
    }

    clear(): void {
        this.enter('off');
    }

    update(dt: number): void {
        if (this.stage === 'off' || dt === 0) return;
        this.elapsed += dt;

        if (this.stage === 'flight') {
            const progress = this.elapsed / SHOT_FEEL.clash.flightMs;
            if (progress < 1) {
                this.fly(progress);
                return;
            }
            this.enter('wave');
            this.drawWave(0);
            this.onMeet(this.middle);
            return;
        }

        const progress = this.elapsed / SHOT_FEEL.clash.wave.ms;
        if (progress < 1) this.drawWave(progress);
        else this.clear();
    }

    private enter(stage: typeof this.stage): void {
        this.stage = stage;
        this.elapsed = 0;
        for (const bullet of this.bullets) bullet.visible = stage === 'flight';
        this.wave.visible = stage === 'wave';
    }

    private fly(progress: number): void {
        this.bullets.forEach((bullet, i) => {
            const { x, y } = this.from[i];
            bullet.position.set(snap(x + (this.middle.x - x) * progress), snap(y + (this.middle.y - y) * progress));
        });
    }

    /** A ring of square pixels, thinning as it grows. */
    private drawWave(progress: number): void {
        const { radius, blocks } = SHOT_FEEL.clash.wave;
        const [start, end] = radius;
        const reach = start + (end - start) * Easing.easeOutCubic(progress);
        const side = PIXEL * Math.max(1, Math.round(5 * (1 - progress)));

        this.wave.clear();
        for (let i = 0; i < blocks; i++) {
            const angle = (i / blocks) * Math.PI * 2;
            const x = this.middle.x + Math.cos(angle) * reach;
            const y = this.middle.y + Math.sin(angle) * reach;
            this.wave.rect(snap(x - side / 2), snap(y - side / 2), side, side);
        }
        this.wave.fill({ color: SHOT_COLORS.muzzleCore, alpha: 1 - progress });
    }
}
