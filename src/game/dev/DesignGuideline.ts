import { Container, Graphics, Text } from 'pixi.js';
import type { Application } from 'pixi.js';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { KeyboardInput } from '../core/input/KeyboardInput';
import type { KeyCode } from '../core/input/KeyboardInput';
import { designRect } from '../core/responsive/layout';
import type { Unsubscribe } from '../core/responsive/layout';
import type { Responsive, ViewportMetrics } from '../core/responsive/Responsive';

/** Key (by `KeyboardEvent.code`) that shows and hides the guideline. */
export const GUIDELINE_TOGGLE_KEY: KeyCode = 'KeyG';

/**
 * Dev-only palette, kept local so this tool never depends on the game's
 * `COLORS` (or on whatever palette the game happens to use).
 */
const MARGIN_FILL = { color: 0x000000, alpha: 0.45 };
const AREA_OUTLINE = { width: 2, color: 0x38bdf8, alpha: 0.9 };
const EDGE_OUTLINE = { width: 2, color: 0xffffff, alpha: 0.25 };
const BADGE_FILL = { color: 0x0f172a, alpha: 0.85 };
const BADGE_LINE = { width: 1, color: 0x334155, alpha: 0.9 };

/**
 * Dev-only responsive guideline.
 *
 * Drawn straight onto the stage in *screen* pixels — deliberately outside the
 * `world`/`ui` letterbox transform — so it can outline the 768×1024 design area,
 * shade the letterbox margins around it, and show a live badge with the current
 * size, orientation and breakpoint (mobile / tablet / desktop).
 *
 * Shown by default in dev; press {@link GUIDELINE_TOGGLE_KEY} to hide it.
 * Built only when `import.meta.env.DEV` is true (see `Game.start`), so it never
 * ships.
 */
export class DesignGuideline {
    private readonly layer = new Container();
    private readonly frame = new Graphics();
    private readonly badge = new Text({
        text: '',
        style: {
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 14,
            lineHeight: 20,
            fill: 0xffffff,
        },
    });
    private readonly keyboard = new KeyboardInput();
    private readonly stopResize: Unsubscribe;
    private stopKey: Unsubscribe | null = null;
    private attached = false;
    private destroyed = false;
    private shown = false;

    constructor(
        private readonly app: Application,
        private readonly responsive: Responsive,
        private readonly toggleKey: KeyCode = GUIDELINE_TOGGLE_KEY,
    ) {
        this.layer.label = 'dev:guideline';
        this.layer.visible = this.shown;
        this.layer.addChild(this.frame, this.badge);

        this.stopResize = responsive.onResize((viewport) => {
            if (this.shown) this.redraw(viewport);
        });
    }

    /** Whether the guideline is currently shown. */
    get visible(): boolean {
        return this.shown;
    }

    /** Mount above `world`/`ui` and start listening for the toggle key. */
    attach(): void {
        if (this.attached || this.destroyed) return;
        this.attached = true;

        this.app.stage.addChild(this.layer);
        if (this.shown) this.redraw(this.responsive.viewport);
        this.stopKey = this.keyboard.onKeyDown(this.toggleKey, () => this.toggle());
    }

    /** Show the guideline if hidden, hide it if shown. */
    toggle(): void {
        this.shown = !this.shown;
        this.layer.visible = this.shown;
        if (this.shown) this.redraw(this.responsive.viewport);
    }

    /** Unhook the listener and release the layer. Safe to call twice. */
    destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;
        this.attached = false;

        this.stopKey?.();
        this.stopKey = null;
        this.keyboard.destroy();
        this.stopResize();
        this.layer.destroy({ children: true });
    }

    private redraw({ width, height, scale, orientation, breakpoint }: ViewportMetrics): void {
        const { x, y, width: designWidth, height: designHeight } = designRect(width, height, scale, GAME_WIDTH, GAME_HEIGHT);

        const g = this.frame;
        g.clear();

        // Letterbox margins, as four bands around the design area.
        g.rect(0, 0, width, Math.max(0, y)).fill(MARGIN_FILL);
        g.rect(0, y + designHeight, width, Math.max(0, height - y - designHeight)).fill(MARGIN_FILL);
        g.rect(0, y, Math.max(0, x), designHeight).fill(MARGIN_FILL);
        g.rect(x + designWidth, y, Math.max(0, width - x - designWidth), designHeight).fill(MARGIN_FILL);

        // Design area outline, then the true viewport edge.
        g.rect(x, y, designWidth, designHeight).stroke(AREA_OUTLINE);
        g.rect(1, 1, width - 2, height - 2).stroke(EDGE_OUTLINE);

        // Live badge, pinned to the bottom-left (the FPS readout owns the top-left).
        this.badge.text =
            `${breakpoint} · ${Math.round(width)}×${Math.round(height)} ${orientation}\n` +
            `design ${GAME_WIDTH}×${GAME_HEIGHT} · scale ${scale.toFixed(2)} · [G] hide`;
        this.badge.position.set(14, height - 14 - this.badge.height);
        g.rect(this.badge.x - 8, this.badge.y - 6, this.badge.width + 16, this.badge.height + 12)
            .fill(BADGE_FILL)
            .stroke(BADGE_LINE);
    }
}
