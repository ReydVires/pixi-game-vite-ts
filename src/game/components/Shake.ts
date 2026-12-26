import type { Component } from '../core/entities/Component';

/** Two rates, in ms per radian, so the axes never move as one neat wobble. */
const SHAKE_X_RATE = 21;
const SHAKE_Y_RATE = 14;
/** How much of the kick goes sideways — a scene shakes more than it bounces. */
const SHAKE_Y_SCALE = 0.7;

export interface ShakeOptions {
    /** Furthest offset, in design px. */
    amplitude: number;
    /** How long the kick lasts, in ms. */
    ms: number;
}

/**
 * Shakes its target around `(0, 0)` for a short burst, then puts it back.
 * Give it a container that rests at the origin, not one you position yourself.
 *
 * Both axes start at zero and the amplitude dies with the square of the time
 * left, which makes it read as one hit rather than a wobble.
 *
 * ```ts
 * const scene = new Entity();
 * const shake = scene.addComponent(new Shake(scene));
 * shake.start({ amplitude: 12, ms: 250 });
 * ```
 */
export class Shake implements Component {
    private amplitude = 0;
    private ms = 1;
    private left = 0;
    private time = 0;

    constructor(private readonly target: { x: number; y: number }) {}

    /** Start the kick. One weaker than what is still playing is ignored. */
    start(options: ShakeOptions): void {
        if (options.amplitude < this.currentAmplitude) return;

        this.amplitude = options.amplitude;
        this.ms = options.ms;
        this.left = options.ms;
        this.time = 0;
    }

    update(dt: number): void {
        if (this.left <= 0) return;

        this.left = Math.max(0, this.left - dt);
        this.time += dt;

        // Lands on exactly 0 with the last frame, so the target is never left off-centre.
        const amplitude = this.currentAmplitude;
        this.target.x = Math.sin(this.time / SHAKE_X_RATE) * amplitude;
        this.target.y = Math.sin(this.time / SHAKE_Y_RATE) * amplitude * SHAKE_Y_SCALE;
    }

    private get currentAmplitude(): number {
        return this.amplitude * (this.left / this.ms) ** 2;
    }
}
