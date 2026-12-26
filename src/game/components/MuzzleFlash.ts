import { Graphics } from 'pixi.js';
import { COLORS, SHOT_FEEL } from '../config';
import type { Component } from '../core/entities/Component';
import { Easing, Tweens } from '../core/tween';

/** The flash as pixel art, pointing right; the barrel ends at the left edge's middle. */
const PIXELS = [
    '...e........',
    '....ee..e...',
    '.e..eggee...',
    '..eegggge...',
    'eggccccgggee',
    'cccccccccgge',
    'eggccccgggee',
    '..eegggge...',
    '.e..eggee...',
    '....ee..e...',
    '...e........',
] as const;

const PIXEL_COLORS: Record<string, number> = {
    c: COLORS.muzzleCore,
    g: COLORS.muzzleGlow,
    e: COLORS.muzzleEdge,
};

/** The burst of fire at the end of the barrel: full size at once, then gone. */
export class MuzzleFlash implements Component {
    readonly view = new Graphics();
    private readonly tweens = new Tweens();

    constructor() {
        const size = SHOT_FEEL.muzzleFlash.pixel;
        PIXELS.forEach((row, y) => {
            [...row].forEach((key, x) => {
                const color = PIXEL_COLORS[key];
                if (color === undefined) return;
                this.view.rect(x * size, (y - PIXELS.length / 2) * size, size, size).fill(color);
            });
        });
        this.view.visible = false;
    }

    /** Fire from `(x, y)` toward `angle` (radians). */
    start(x: number, y: number, angle: number): void {
        const { holdMs, fadeMs } = SHOT_FEEL.muzzleFlash;
        const size = 0.9 + Math.random() * 0.25;
        // Mirrored at random, so two shots in a row are not the same picture.
        const flip = Math.random() < 0.5 ? -1 : 1;

        this.view.position.set(x, y);
        this.view.rotation = angle;
        this.view.scale.set(size, size * flip);
        this.view.visible = true;

        this.tweens.to('scale', size, 0, {
            delayMs: holdMs,
            durationMs: fadeMs,
            easing: Easing.easeOutCubic,
            onUpdate: (scale) => this.view.scale.set(scale, scale * flip),
            onComplete: () => {
                this.view.visible = false;
            },
        });
    }

    update(dt: number): void {
        this.tweens.update(dt);
    }
}
