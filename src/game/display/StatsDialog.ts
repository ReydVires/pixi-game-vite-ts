import { Container, Graphics, Rectangle } from 'pixi.js';
import type { FederatedPointerEvent, FederatedWheelEvent, Text } from 'pixi.js';
import { COLORS, DUEL_COLORS, PIXEL, STATS_VIEW } from '../config';
import type { Language } from '../config';
import { createColorBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import type { Component } from '../core/entities/Component';
import type { Responsive } from '../core/responsive/Responsive';
import type { Progress } from '../logic/progress';
import { longestStreakOf, lossesOf } from '../logic/stats';
import type { Stats } from '../logic/stats';
import { STAT_SECTIONS, TEXTS } from '../texts';
import type { StatId, StatSectionId } from '../texts';

/**
 * The player's statistics over a dimmed town, in a list that scrolls by drag,
 * wheel or `scrollBy()`. While open it takes every tap, so none reaches the duel.
 */
export class StatsDialog extends Container implements Component {
    private readonly title = createLabel('', { fontSize: 40 });
    private readonly list = new Container();
    private readonly thumb = new Graphics();
    private readonly headers = new Map<StatSectionId, Text>();
    private readonly rows = new Map<StatId, { readonly name: Text; readonly value: Text }>();
    private readonly maxScroll: number;
    private scroll = 0;
    /** Glide after a flick, in design px per ms. */
    private velocity = 0;
    private drag: { y: number; at: number } | null = null;

    constructor(responsive: Responsive) {
        super();
        this.visible = false;

        const cover = createColorBackground(COLORS.ink, responsive);
        cover.alpha = STATS_VIEW.dim;
        cover.eventMode = 'static';
        cover.on('pointertap', () => this.close());

        const { x, y, width, height } = STATS_VIEW.panel;
        const { list } = STATS_VIEW;
        const panel = new Container();
        panel.eventMode = 'static';
        panel.hitArea = new Rectangle(x, y, width, height);
        const frame = new Graphics();
        for (const [inset, color] of [
            [0, COLORS.ink],
            [PIXEL, COLORS.leather],
            [PIXEL * 3, COLORS.darkBrown],
        ]) {
            frame.rect(x + inset, y + inset, width - inset * 2, height - inset * 2).fill(color);
        }
        this.title.anchor.set(0.5);
        this.title.position.set(x + width / 2, STATS_VIEW.titleY);

        const contentHeight = this.addRows();
        this.maxScroll = Math.max(0, contentHeight - list.height);
        const window = new Graphics().rect(list.x, list.y, list.width, list.height).fill(COLORS.white);
        this.list.mask = window;

        const track = new Graphics().rect(STATS_VIEW.barX, list.y, PIXEL * 2, list.height).fill(COLORS.brown);
        this.thumb
            .rect(STATS_VIEW.barX, list.y, PIXEL * 2, (list.height * list.height) / Math.max(contentHeight, list.height))
            .fill(COLORS.tan);
        track.visible = this.thumb.visible = this.maxScroll > 0;

        panel.addChild(frame, this.title, window, this.list, track, this.thumb, this.createCloseButton());
        panel.on('pointerdown', this.startDrag);
        panel.on('globalpointermove', this.moveDrag);
        panel.on('pointerup', this.endDrag);
        panel.on('pointerupoutside', this.endDrag);
        panel.on('pointercancel', this.endDrag);
        panel.on('wheel', (event: FederatedWheelEvent) => {
            const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE;
            this.scrollBy(event.deltaY * (lines ? STATS_VIEW.rowHeight : 1));
        });
        this.addChild(cover, panel);
    }

    open(progress: Progress, stats: Stats, language: Language): void {
        const texts = TEXTS[language].stats;
        this.title.text = texts.title;
        for (const [id, header] of this.headers) header.text = texts.sections[id];

        const values = valuesOf(progress, stats);
        for (const [id, { name, value }] of this.rows) {
            name.text = texts.rows[id];
            value.text = values[id];
        }
        this.velocity = 0;
        this.drag = null;
        this.scrollTo(0);
        this.visible = true;
    }

    close(): void {
        this.visible = false;
    }

    /** Move down the list by some design px, or up when negative. */
    scrollBy(distance: number): void {
        this.velocity = 0;
        this.scrollTo(this.scroll + distance);
    }

    update(dt: number): void {
        if (!this.visible || this.drag || this.velocity === 0) return;
        this.scrollTo(this.scroll + this.velocity * dt);
        this.velocity *= Math.exp(-dt / STATS_VIEW.glideMs);
        const stopped = Math.abs(this.velocity) < 0.01 || this.scroll === 0 || this.scroll === this.maxScroll;
        if (stopped) this.velocity = 0;
    }

    private scrollTo(scroll: number): void {
        this.scroll = Math.min(this.maxScroll, Math.max(0, scroll));
        const { height } = STATS_VIEW.list;
        this.list.y = -Math.round(this.scroll);
        this.thumb.y = this.maxScroll > 0 ? (this.scroll / this.maxScroll) * (height - this.thumb.height) : 0;
    }

    /** Lay out every header and row once; `open()` fills them in. Returns the height of the whole list. */
    private addRows(): number {
        const { list, rowHeight, headerHeight } = STATS_VIEW;
        const add = (x: number, y: number, anchorX: number, fill: number): Text => {
            const label = createLabel('', { fontSize: 24, fill });
            label.anchor.set(anchorX, 0.5);
            label.position.set(x, y);
            return this.list.addChild(label);
        };

        let y: number = list.y;
        for (const { id, rows } of STAT_SECTIONS) {
            this.headers.set(id, add(list.x + PIXEL, y + headerHeight / 2, 0, DUEL_COLORS.signal));
            y += headerHeight;
            for (const row of rows) {
                this.rows.set(row, {
                    name: add(list.x + PIXEL, y + rowHeight / 2, 0, COLORS.cream),
                    value: add(list.x + list.width - PIXEL, y + rowHeight / 2, 1, COLORS.white),
                });
                y += rowHeight;
            }
        }
        return y - list.y;
    }

    private createCloseButton(): Container {
        const { x, y, tap } = STATS_VIEW.close;
        const button = new Container();
        button.position.set(x, y);
        button.eventMode = 'static';
        button.cursor = 'pointer';
        button.hitArea = new Rectangle(-tap / 2, -tap / 2, tap, tap);
        const cross = createLabel('X', { fontSize: 40, fill: DUEL_COLORS.danger });
        cross.anchor.set(0.5);
        button.addChild(cross);
        button.on('pointertap', () => this.close());
        return button;
    }

    private readonly startDrag = (event: FederatedPointerEvent): void => {
        this.velocity = 0;
        this.drag = { y: this.toLocal(event.global).y, at: performance.now() };
    };

    private readonly moveDrag = (event: FederatedPointerEvent): void => {
        if (!this.drag) return;
        const { y } = this.toLocal(event.global);
        const at = performance.now();
        const moved = this.drag.y - y;
        this.scrollTo(this.scroll + moved);
        // Averaged with the last move, so one jittery event can't fling the list.
        this.velocity = (this.velocity + moved / Math.max(1, at - this.drag.at)) / 2;
        this.drag = { y, at };
    };

    private readonly endDrag = (): void => {
        if (!this.drag) return;
        // Held still before letting go: that was a stop, not a flick.
        if (performance.now() - this.drag.at > STATS_VIEW.flickMs) this.velocity = 0;
        this.drag = null;
    };
}

function valuesOf(progress: Progress, stats: Stats): Record<StatId, string> {
    const { bestReactionMs } = stats;
    return {
        wins: String(progress.wins),
        losses: String(lossesOf(stats)),
        longestStreak: String(longestStreakOf(progress)),
        streak: String(progress.streak),
        bestReaction: bestReactionMs === null ? '-' : `${Math.round(bestReactionMs)} ms`,
        perfects: String(stats.perfects),
        criticals: String(stats.criticals),
        clashes: String(stats.clashes),
        outlawsSpared: String(stats.outlawsSpared),
        lawmenSpared: String(stats.lawmenSpared),
        disgraces: String(stats.disgraces),
        lawmenShot: String(stats.lawmenShot),
        tooSlow: String(stats.tooSlow),
        early: String(stats.early),
        fooled: String(stats.fooled),
    };
}
