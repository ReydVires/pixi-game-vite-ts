import type { Component } from '../core/ecs/Component';

export interface SpinOptions {
    /**
     * Rotation speed in degrees per second. Positive values spin clockwise.
     * @default 30
     */
    speed?: number;
}

/**
 * Rotates its target every frame — for a knob, a wheel or a coin.
 *
 * The game itself no longer uses it: the menu wordmark is text, and rotated
 * text is unreadable. It is kept as a composable behaviour to copy from.
 *
 * ```ts
 * const wheel = new Entity();
 * wheel.addComponent(new Spin(wheel, { speed: 45 }));
 * ```
 */
export class Spin implements Component {
    private readonly radiansPerSecond: number;

    constructor(private readonly target: { rotation: number }, options: SpinOptions = {}) {
        this.radiansPerSecond = ((options.speed ?? 30) * Math.PI) / 180;
    }

    update(dt: number): void {
        this.target.rotation += this.radiansPerSecond * (dt / 1000);
    }
}
