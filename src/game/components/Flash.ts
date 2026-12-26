import type { Component } from '../core/entities/Component';

export interface FlashOptions {
    /** Alpha at the moment of the flash. */
    peak: number;
    /** Time to fade out, in ms. */
    ms: number;
}

/**
 * Fades an overlay from `peak` to nothing each time `start()` is called.
 *
 * ```ts
 * const flash = entity.addComponent(new Flash(overlay, { peak: 0.35, ms: 120 }));
 * flash.start(); // on a hit
 * ```
 */
export class Flash implements Component {
    private left = 0;

    constructor(
        private readonly overlay: { alpha: number },
        private readonly options: FlashOptions,
    ) {
        overlay.alpha = 0;
    }

    /** Start (or restart) the flash. */
    start(): void {
        this.left = this.options.ms;
        this.overlay.alpha = this.options.peak;
    }

    update(dt: number): void {
        if (this.left <= 0) return;

        this.left = Math.max(0, this.left - dt);
        this.overlay.alpha = this.options.peak * (this.left / this.options.ms);
    }
}
