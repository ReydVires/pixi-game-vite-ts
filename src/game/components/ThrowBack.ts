import type { Container, PointData } from 'pixi.js';
import { DUEL_VIEW, SHOT_FEEL } from '../config';
import type { Component } from '../core/entities/Component';

export interface ThrowBackOptions {
    /** Called when the body first hits the ground, with where. */
    onLand: (at: PointData) => void;
}

/**
 * Throws a duelist off their feet: up and back, landing flat with one bounce.
 * The target's origin is at the feet, but the body turns around its middle.
 */
export class ThrowBack implements Component {
    private readonly home: PointData;
    private elapsed: number | null = null;
    private distance = 0;

    constructor(
        private readonly target: Container,
        private readonly options: ThrowBackOptions,
    ) {
        this.home = { x: target.x, y: target.y };
    }

    /** Throw them to the right, no further than `edge` allows the body to stay in view. */
    start(edge: number): void {
        const { distance, halfLength } = SHOT_FEEL.throwBack;
        this.distance = Math.max(0, Math.min(distance, edge - halfLength - this.home.x));
        this.elapsed = 0;
    }

    /** Back on their feet, where they started. */
    reset(): void {
        this.elapsed = null;
        this.target.position.copyFrom(this.home);
        this.target.rotation = 0;
    }

    update(dt: number): void {
        if (this.elapsed === null || dt === 0) return;

        const { height, airMs, bounceHeight, bounceMs, angle, middle, lying } = SHOT_FEEL.throwBack;
        const before = this.elapsed;
        this.elapsed = Math.min(before + dt, airMs + bounceMs);

        const air = Math.min(1, this.elapsed / airMs);
        const bounce = Math.max(0, this.elapsed - airMs) / bounceMs;
        const arc = (peak: number, t: number): number => peak * 4 * t * (1 - t);

        // The bounce carries him the last stretch.
        const x = this.home.x + this.distance * (0.8 * air + 0.2 * bounce);
        const lift = middle + (lying - middle) * air + arc(height, air) + arc(bounceHeight, bounce);
        const rotation = angle * air;

        this.target.rotation = rotation;
        this.target.position.set(x - Math.sin(rotation) * middle, this.home.y - lift + Math.cos(rotation) * middle);

        if (before < airMs && this.elapsed >= airMs) this.options.onLand({ x, y: DUEL_VIEW.groundY });
    }
}
