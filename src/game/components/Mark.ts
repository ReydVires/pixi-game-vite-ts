import { Graphics } from 'pixi.js';
import type { ColorSource } from 'pixi.js';
import type { Component } from '../core/entities/Component';

export type MarkKind = 'X' | 'O';

/** Duration of the pop-in animation, in milliseconds. */
const POP_MS = 180;

/**
 * Draws a single X or O and pops it in with a quick eased scale animation.
 *
 * A composable behavior in the template's `Component` style: it owns its `view`
 * and the owning entity just adds that display object to its own list. Add it to
 * a cell when that cell is played; the scale animation runs until settled.
 */
export class Mark implements Component {
    /** The drawn mark. Add it to the owning entity's display list. */
    readonly view = new Graphics();

    private elapsed = 0;
    private settled = false;

    /**
     * @param kind  Which mark to draw.
     * @param size  Half-extent in pixels (the mark's box is `size * 2`).
     * @param color Stroke color.
     */
    constructor(kind: MarkKind, size: number, color: ColorSource) {
        const stroke = { width: size * 0.3, color, cap: 'round', join: 'round' } as const;

        if (kind === 'X') {
            this.view.moveTo(-size, -size).lineTo(size, size);
            this.view.moveTo(size, -size).lineTo(-size, size);
            this.view.stroke(stroke);
        } else {
            this.view.circle(0, 0, size).stroke(stroke);
        }

        // Start collapsed so `update()` can scale it up into place.
        this.view.scale.set(0);
    }

    update(dt: number): void {
        if (this.settled) return;

        this.elapsed += dt;
        const t = Math.min(1, this.elapsed / POP_MS);

        // easeOutBack — overshoots slightly, then settles at 1.
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const eased = 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;

        this.view.scale.set(eased);
        if (t >= 1) this.settled = true;
    }

    destroy(): void {
        this.view.destroy();
    }
}
