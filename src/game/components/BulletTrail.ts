import { Graphics } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { PIXEL, SHOT_COLORS, SHOT_FEEL } from '../config';
import type { Component } from '../core/entities/Component';

/** The streak a rifle bullet leaves in the air: solid at first, then thinning and breaking up. */
export class BulletTrail implements Component {
    readonly view = new Graphics();
    private left = 0;
    private from = 0;
    private to = 0;

    /** Draw it level from `from` to the x of `toward`: every gun here is fired level. */
    start(from: PointData, toward: PointData): void {
        this.from = from.x;
        this.to = toward.x;
        this.view.y = from.y;
        this.left = SHOT_FEEL.trail.ms;
        this.draw();
    }

    clear(): void {
        this.left = 0;
        this.view.clear();
    }

    update(dt: number): void {
        if (this.left <= 0 || dt === 0) return;
        this.left = Math.max(0, this.left - dt);
        this.draw();
    }

    private draw(): void {
        this.view.clear();
        const fade = this.left / SHOT_FEEL.trail.ms;
        if (fade === 0) return;

        const { dash } = SHOT_FEEL.trail;
        const start = Math.min(this.from, this.to);
        const end = Math.max(this.from, this.to);
        // The gaps grow from nothing until only specks are left.
        const length = Math.max(PIXEL, Math.ceil((dash * fade) / PIXEL) * PIXEL);
        const glow = fade > 0.5;

        for (let x = start; x < end; x += dash) {
            const width = Math.min(length, end - x);
            if (glow) this.view.rect(x, -PIXEL * 1.5, width, PIXEL * 3).fill(SHOT_COLORS.muzzleGlow);
            this.view.rect(x, -PIXEL / 2, width, PIXEL).fill({ color: SHOT_COLORS.muzzleCore, alpha: glow ? 1 : fade * 2 });
        }
    }
}
