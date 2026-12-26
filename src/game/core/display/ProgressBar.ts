import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { COLORS, PIXEL } from '../../config';

export interface ProgressBarOptions {
    /** Total width in px. @default 464 */
    width?: number;
    /** Total height in px. @default 32 */
    height?: number;
    /** Fill height in px. @default 16 */
    fillHeight?: number;
    /** Time the fill needs to catch up with the target, in ms. @default 200 */
    smoothingMs?: number;
}

/**
 * A loading bar composed of an outline and a stretching fill sprite.
 *
 * `setProgress()` only sets the target — call `update(dt)` every frame to
 * animate toward it, and `settle()` to await the visual catch-up.
 */
export class ProgressBar {
    /** Center-anchored container; position it where the bar should be centered. */
    readonly view = new Container();

    private readonly fill: Sprite;
    private readonly trackWidth: number;
    private readonly smoothingMs: number;
    private target = 0;
    private value = 0;
    private settleResolve: (() => void) | null = null;
    private destroyed = false;

    constructor(options: ProgressBarOptions = {}) {
        const { width = 464, height = 32, fillHeight = 16, smoothingMs = 200 } = options;

        // One art pixel of border plus one of gap on each side.
        this.trackWidth = width - PIXEL * 4;
        this.smoothingMs = smoothingMs;

        const outline = new Graphics()
            .rect(0, 0, width, height)
            .fill(COLORS.ink)
            .rect(0, 0, width, height)
            .stroke({ width: PIXEL, color: COLORS.cream, alignment: 1 });
        outline.position.set(-width / 2, -height / 2);

        this.fill = new Sprite({ texture: Texture.WHITE });
        this.fill.anchor.set(0, 0.5);
        this.fill.tint = COLORS.gold;
        this.fill.position.set(-width / 2 + PIXEL * 2, 0);
        this.fill.width = PIXEL;
        this.fill.height = fillHeight;

        this.view.addChild(outline, this.fill);
    }

    /** Set the 0..1 target; the bar animates toward it over the next frames. */
    setProgress(progress: number): void {
        this.target = Math.min(1, Math.max(0, progress));
    }

    /** Resolves once the bar visually matches the last `setProgress()` value. */
    settle(): Promise<void> {
        if (this.destroyed || this.value >= this.target) return Promise.resolve();

        return new Promise((resolve) => {
            this.settleResolve = resolve;
        });
    }

    /** Animate the fill toward the target. Screens call this from their `update()`. */
    update(dt: number): void {
        if (this.value < this.target) {
            this.value = Math.min(this.target, this.value + dt / this.smoothingMs);
            // Grow in whole art pixels rather than sliding smoothly.
            this.fill.width = Math.max(PIXEL, Math.floor((this.trackWidth * this.value) / PIXEL) * PIXEL);
        }

        if (this.value >= this.target) this.resolveSettle();
    }

    /** Releases the view and any pending `settle()` promise. */
    destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;

        this.resolveSettle();
        this.view.removeFromParent();
        this.view.destroy({ children: true });
    }

    private resolveSettle(): void {
        if (!this.settleResolve) return;

        const resolve = this.settleResolve;
        this.settleResolve = null;
        resolve();
    }
}
