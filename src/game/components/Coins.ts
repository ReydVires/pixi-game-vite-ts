import { Graphics } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { COLORS, DUEL_VIEW, PIXEL, SHOT_FEEL } from '../config';
import type { Component } from '../core/entities/Component';
import { stepCoins } from '../rules/coins';
import type { Coin } from '../rules/coins';

/** Half-widths of a turning coin, in art pixels: face on, turned, edge on, turned. */
const TURNS = [2.5, 1.5, 0.5, 1.5] as const;
/** Coins blink for this long before they vanish. */
const BLINK_MS = 400;

const snap = (value: number): number => Math.round(value / PIXEL) * PIXEL;
const between = ([min, max]: readonly [number, number]): number => min + Math.random() * (max - min);

/** Gold coins bursting out of a hit, bouncing on the street and lying there a while. */
export class Coins implements Component {
    readonly view = new Graphics();
    private readonly coins: Coin[] = [];

    burst({ x, y }: PointData): void {
        const { count, speedX, speedY, lifeMs, floor } = SHOT_FEEL.coins;
        for (let i = 0; i < count; i++) {
            this.coins.push({
                x,
                y,
                vx: between(speedX),
                vy: -between(speedY),
                floor: DUEL_VIEW.groundY + between(floor),
                spin: Math.random() * Math.PI * 2,
                life: between(lifeMs),
                resting: false,
            });
        }
        this.draw();
    }

    clear(): void {
        this.coins.length = 0;
        this.view.clear();
    }

    update(dt: number): void {
        if (this.coins.length === 0 || dt === 0) return;
        stepCoins(this.coins, dt, SHOT_FEEL.coins);
        this.draw();
    }

    private draw(): void {
        this.view.clear();
        for (const { x, y, spin, life, resting } of this.coins) {
            if (life < BLINK_MS && Math.floor(life / 60) % 2 === 0) continue;

            const cx = snap(x);
            const cy = snap(y);
            if (resting) {
                this.box(cx, cy, 2.5, 1, COLORS.ink).box(cx, cy, 1.5, 0.5, COLORS.gold);
                continue;
            }
            const half = TURNS[Math.floor((spin / (Math.PI * 2)) * TURNS.length) % TURNS.length];
            // Outline, so gold still reads against a sandy street and a setting sun.
            this.box(cx, cy, half + 1, 2.5, COLORS.ink).box(cx, cy, half, 3.5, COLORS.ink);
            this.box(cx, cy, half, 2.5, COLORS.gold);
            if (half > 1) this.box(cx - PIXEL, cy, 0.5, 1.5, COLORS.white);
        }
    }

    /** A filled box around a point, by its half size in art pixels. */
    private box(cx: number, cy: number, halfWidth: number, halfHeight: number, color: number): this {
        this.view
            .rect(cx - halfWidth * PIXEL, cy - halfHeight * PIXEL, halfWidth * 2 * PIXEL, halfHeight * 2 * PIXEL)
            .fill(color);
        return this;
    }
}
