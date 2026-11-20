import { Container, Graphics } from 'pixi.js';
import type { Nullable } from '../core/types';
import { PALETTES } from './WetlandBackdrop';

/** The loader floats on the day backdrop, so it borrows that pond's tones. */
const POND = PALETTES.day;

/** Channel length and depth, in design px. */
const LENGTH = 468;
const DEPTH = 30;
/** Pad size. Deeper than the channel, so the pad covers the water's leading edge. */
const PAD_RX = 30;
const PAD_RY = 18;
/** Time the water needs to catch up with the last `setProgress()`, in ms. */
const SMOOTHING_MS = 220;
/** How far and how fast the pad bobs, in design px and radians per ms. */
const BOB_HEIGHT = 4;
const BOB_RADIANS_PER_MS = 0.0032;

/**
 * Loading, told as a lily pad drifting across the pond.
 *
 * The boot screen has nothing to show while it works, so rather than a bar that
 * fills it draws the habitat doing something: water fills in behind a pad as
 * the pad floats across, bobbing on the ripples it leaves. Progress is what
 * carries the pad from one bank to the other.
 *
 * The pad sits exactly at the head of the water, which hides the straight edge
 * where the channel changes tone — the trick that makes it read as water rather
 * than as a rectangle being resized.
 *
 * `setProgress()` only sets the target — call `update(dt)` every frame to
 * animate toward it, and `settle()` to await the pad reaching the far bank.
 */
export class PondLoader {
    /** Center-anchored container; position it where the pad should float. */
    readonly view = new Container();

    /** The channel and its banks. Drawn once. */
    private readonly bed = new Graphics();
    /** The water that has arrived. Redrawn only when progress moves. */
    private readonly water = new Graphics();
    /** The pad and its wake. Drawn once, then just moved. */
    private readonly pad = new Container();

    private target = 0;
    private value = 0;
    private time = 0;
    private settleResolve: Nullable<() => void> = null;
    private destroyed = false;

    constructor() {
        // A muddy rim, then the channel itself — the part the water has yet to
        // reach. It is a shadow rather than a colour, so whatever the backdrop
        // is doing behind it still shows through as deep water.
        this.bed
            .roundRect(-LENGTH / 2 - 5, -DEPTH / 2 - 5, LENGTH + 10, DEPTH + 10, (DEPTH + 10) / 2)
            .fill({ color: POND.shore, alpha: 0.55 });
        this.bed
            .roundRect(-LENGTH / 2, -DEPTH / 2, LENGTH, DEPTH, DEPTH / 2)
            .fill({ color: 0x000000, alpha: 0.28 });

        this.pad.addChild(createPad());

        this.view.addChild(this.bed, this.water, this.pad);
        this.drawWater();
        this.pad.position.set(this.padX(0), 0);
    }

    /** Set the 0..1 target; the pad drifts toward it over the next frames. */
    setProgress(progress: number): void {
        this.target = Math.min(1, Math.max(0, progress));
    }

    /** Resolves once the pad has visually reached the last `setProgress()` value. */
    settle(): Promise<void> {
        if (this.destroyed || this.value >= this.target) return Promise.resolve();

        return new Promise((resolve) => {
            this.settleResolve = resolve;
        });
    }

    /** Float the pad, and let the water catch up with the target. */
    update(dt: number): void {
        const previous = this.value;
        if (this.value < this.target) {
            this.value = Math.min(this.target, this.value + dt / SMOOTHING_MS);
        }

        if (this.value !== previous) this.drawWater();

        this.time += dt;
        const phase = this.time * BOB_RADIANS_PER_MS;
        this.pad.position.set(this.padX(this.value), Math.sin(phase) * BOB_HEIGHT);
        this.pad.rotation = Math.cos(phase) * 0.045;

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

    /** The water so far: from the near bank to wherever the pad has got to. */
    private drawWater(): void {
        const width = this.padX(this.value) + LENGTH / 2;

        this.water.clear();
        if (width <= 0) return;

        this.water
            .roundRect(-LENGTH / 2, -DEPTH / 2, width, DEPTH, DEPTH / 2)
            .fill({ color: POND.waterFar, alpha: 0.85 });
        // A highlight along the surface of the water, so the lit half reads as
        // water rather than as a flat fill.
        this.water
            .roundRect(-LENGTH / 2 + 3, -DEPTH / 2 + 3, Math.max(4, width - 6), 4, 2)
            .fill({ color: POND.waterline, alpha: 0.5 });
    }

    /** Where the pad sits for a 0..1 progress: it enters at the near bank and leaves at the far. */
    private padX(value: number): number {
        const travel = LENGTH - PAD_RX * 2;
        return -LENGTH / 2 + PAD_RX + travel * value;
    }

    private resolveSettle(): void {
        if (!this.settleResolve) return;

        const resolve = this.settleResolve;
        this.settleResolve = null;
        resolve();
    }
}

/**
 * One lily pad, in the same flat green the backdrop draws its own with, plus
 * the rings it leaves behind it. The wake is drawn first so it sits under the
 * pad, and travels with it because it lives in the pad's container.
 */
function createPad(): Graphics {
    return new Graphics()
        .ellipse(-PAD_RX - 13, 2, 11, 5)
        .stroke({ width: 2, color: POND.waterline, alpha: 0.38 })
        .ellipse(-PAD_RX - 28, 3, 8, 4)
        .stroke({ width: 2, color: POND.waterline, alpha: 0.2 })
        .ellipse(0, 0, PAD_RX, PAD_RY)
        .fill(POND.lily)
        .ellipse(-9, -5, 13, 5)
        .fill({ color: 0xffffff, alpha: 0.12 });
}
