import { Graphics } from 'pixi.js';
import { PIXEL } from '../config';
import type { Component } from '../core/entities/Component';
import { advance, alphaOf, burst } from '../rules/particles';
import type { BurstOptions, Particle } from '../rules/particles';

/** Onto the art's pixel grid, so sparks look drawn with the same brush. */
const snap = (value: number): number => Math.round(value / PIXEL) * PIXEL;

/**
 * Every live particle of one layer, drawn as chunky squares into a single
 * `Graphics`: any number of overlapping bursts stay one display object.
 *
 * ```ts
 * const sparks = new Sparks();
 * world.addChild(sparks.view);
 * sparks.emit({ x, y, color, count: 12, speed: [200, 600], lifeMs: [200, 400] });
 * ```
 */
export class Sparks implements Component {
    readonly view = new Graphics();
    private readonly particles: Particle[] = [];

    /** Throw a burst. `headStartMs` skips ahead, so it is already spread out when first seen. */
    emit(options: BurstOptions, headStartMs = 0): void {
        const born = burst(options);
        advance(born, headStartMs);
        this.particles.push(...born);
        this.draw();
    }

    update(dt: number): void {
        if (this.particles.length === 0) return;

        advance(this.particles, dt);
        this.draw();
    }

    private draw(): void {
        this.view.clear();

        for (const particle of this.particles) {
            const fade = alphaOf(particle);
            // Shrink as it fades, so a burst looks like it is losing energy
            // rather than switching off.
            const half = particle.size * (0.4 + 0.6 * fade);
            const side = Math.max(PIXEL, snap(half * 2));
            this.view
                .rect(snap(particle.x - half), snap(particle.y - half), side, side)
                .fill({ color: particle.color, alpha: fade });
        }
    }
}
