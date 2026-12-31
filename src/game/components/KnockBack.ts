import type { Container, PointData } from 'pixi.js';
import { DUEL_VIEW, SHOT_FEEL } from '../config';
import { snapPixel } from '../core/display/pixel';
import type { Component } from '../core/entities/Component';
import { Easing } from '../core/tween';

export interface KnockBackOptions {
    /** Called when a body knocked down first hits the ground, with where. */
    onLand: (at: PointData) => void;
}

/**
 * Moves a duelist who was hit: a short `push()` that leaves them standing, or a
 * `knockDown()` that throws them up and back to land flat, with one bounce.
 */
export class KnockBack implements Component {
    private readonly home: PointData;
    private move: 'push' | 'down' | null = null;
    private elapsed = 0;
    private distance = 0;
    private pushScale = 1;

    constructor(
        private readonly target: Container,
        private readonly options: KnockBackOptions,
    ) {
        this.home = { x: target.x, y: target.y };
    }

    /** Slide them back a little, still on their feet. `scale` multiplies the distance. */
    push(scale = 1): void {
        this.pushScale = scale;
        this.move = 'push';
        this.elapsed = 0;
    }

    /** Throw them to the right, no further than `edge` allows the body to stay in view. */
    knockDown(edge: number): void {
        const { distance, halfLength } = SHOT_FEEL.knockDown;
        this.distance = Math.max(0, Math.min(distance, edge - halfLength - this.home.x));
        this.move = 'down';
        this.elapsed = 0;
    }

    /** Back on their feet, where they started. */
    reset(): void {
        this.move = null;
        this.target.position.copyFrom(this.home);
        this.target.rotation = 0;
    }

    update(dt: number): void {
        if (this.move === null || dt === 0) return;
        if (this.move === 'push') this.slide(dt);
        else this.fall(dt);
    }

    private slide(dt: number): void {
        const { distance, ms } = SHOT_FEEL.pushBack;
        this.elapsed = Math.min(this.elapsed + dt, ms);
        const moved = distance * this.pushScale * Easing.easeOutCubic(this.elapsed / ms);
        this.target.x = this.home.x + snapPixel(moved);
    }

    private fall(dt: number): void {
        const { height, airMs, bounceHeight, bounceMs, angle, middle, lying } = SHOT_FEEL.knockDown;
        const before = this.elapsed;
        this.elapsed = Math.min(before + dt, airMs + bounceMs);

        const air = Math.min(1, this.elapsed / airMs);
        const bounce = Math.max(0, this.elapsed - airMs) / bounceMs;
        const arc = (peak: number, t: number): number => peak * 4 * t * (1 - t);

        // The bounce carries him the last stretch.
        const x = this.home.x + this.distance * (0.8 * air + 0.2 * bounce);
        const lift = middle + (lying - middle) * air + arc(height, air) + arc(bounceHeight, bounce);
        const rotation = angle * air;

        // The origin is at the feet, but the body turns around its middle.
        this.target.rotation = rotation;
        this.target.position.set(x - Math.sin(rotation) * middle, this.home.y - lift + Math.cos(rotation) * middle);

        if (before < airMs && this.elapsed >= airMs) this.options.onLand({ x, y: DUEL_VIEW.groundY });
    }
}
