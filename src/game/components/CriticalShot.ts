import { Container, Graphics } from 'pixi.js';
import type { PointData, Text } from 'pixi.js';
import { COLORS, PIXEL, SCREEN_CENTER, SHOT_COLORS } from '../config';
import { createColorBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import { snapPixel } from '../core/display/pixel';
import type { Component } from '../core/entities/Component';
import type { Responsive } from '../core/responsive/Responsive';
import type { Texts } from '../texts';

/** Sizes of the aiming mark as it snaps shut on the head, in art pixels from its middle. */
const CLOSING = [40, 30, 22, 17] as const;
const CLOSING_FRAME_MS = 40;

/**
 * The finish of a perfect shot: the town goes black behind the duelists and a
 * mark snaps onto the head that was hit.
 *
 * It is in three views because it sits in three layers: `cover` goes behind the
 * duelists, `mark` over them, and `title` with the texts.
 */
export class CriticalShot implements Component {
    readonly cover: Graphics;
    readonly mark = new Graphics();
    readonly title = new Container();
    private readonly headline: Text;
    private readonly detail: Text;
    private elapsed = 0;

    constructor(responsive: Responsive) {
        this.cover = createColorBackground(COLORS.ink, responsive);

        this.headline = createLabel('', { fontSize: 72, fill: COLORS.white });
        this.headline.position.set(SCREEN_CENTER.x, 200);
        this.detail = createLabel('', { fontSize: 48, fill: SHOT_COLORS.critical });
        this.detail.position.set(SCREEN_CENTER.x, 288);
        for (const label of [this.headline, this.detail]) label.anchor.set(0.5);
        this.title.addChild(this.headline, this.detail);

        this.end();
    }

    setText({ headshot, critical }: Texts): void {
        this.headline.text = headshot;
        this.detail.text = critical;
    }

    /** True while the screen is black. */
    get active(): boolean {
        return this.cover.visible;
    }

    start(head: PointData): void {
        this.elapsed = 0;
        this.mark.position.set(snapPixel(head.x), snapPixel(head.y));
        this.setVisible(true);
        this.draw();
    }

    update(dt: number): void {
        if (!this.active) return;
        this.elapsed += dt;
        this.draw();
    }

    /** Bring the town back. */
    end(): void {
        this.setVisible(false);
    }

    private setVisible(visible: boolean): void {
        for (const view of [this.cover, this.mark, this.title]) view.visible = visible;
    }

    private draw(): void {
        const frame = Math.min(CLOSING.length - 1, Math.floor(this.elapsed / CLOSING_FRAME_MS));
        const reach = CLOSING[frame] * PIXEL;
        const arm = 6 * PIXEL;
        const thick = 2 * PIXEL;

        this.mark.clear();
        for (const x of [-1, 1]) {
            for (const y of [-1, 1]) {
                // One corner bracket, opening toward the middle.
                const left = x < 0 ? -reach : reach - arm;
                const top = y < 0 ? -reach : reach - arm;
                this.mark
                    .rect(left, y < 0 ? -reach : reach - thick, arm, thick)
                    .rect(x < 0 ? -reach : reach - thick, top, thick, arm);
            }
        }
        this.mark.fill(COLORS.white);
    }
}
