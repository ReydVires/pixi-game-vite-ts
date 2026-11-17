import { Container, FillGradient, Graphics } from 'pixi.js';
import type { DestroyOptions } from 'pixi.js';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config';
import type { Rect, Unsubscribe } from '../core/responsive/layout';
import type { Responsive, ViewportMetrics } from '../core/responsive/Responsive';

/**
 * The ground the honeycomb stands on.
 *
 * The menu and the finale show the wetland as a *scene*, horizon and all. The
 * playfield cannot. Seven holes spread across y 240–880 of the 1024-tall design
 * box, so a horizon would run straight through the middle of them; and a photo
 * would have to be cropped, with the crop moving every time the window did.
 *
 * So the field is drawn as ground seen from directly above instead: a
 * sunlit-to-shaded grass gradient, soft drifts of tone, and ponds and reeds
 * pushed out to the margins, leaving the middle deliberately quiet for the
 * holes to read against. Being drawable in code, it also matches the flat capys
 * and holes rather than fighting them the way a photograph did.
 *
 * Redraws itself on every resize. Call `destroy()` to release it.
 */
export class PlayfieldGround extends Container {
    private readonly art = new Graphics();
    /** Built once and reused: a gradient owns a texture, so rebuilding on every resize would leak them. */
    private readonly ground = createGroundGradient();
    /** Stops the resize listener. Named to avoid clashing with `EventEmitter.off`. */
    private readonly stopResize: Unsubscribe;

    constructor(responsive: Responsive) {
        super();

        this.addChild(this.art);
        this.redraw(responsive.viewport);
        this.stopResize = responsive.onResize((viewport) => this.redraw(viewport));
    }

    override destroy(options?: DestroyOptions): void {
        this.stopResize();
        super.destroy(options);
        this.ground.destroy();
    }

    /** Repaint the whole ground for one viewport. */
    private redraw({ visibleBounds: bounds }: ViewportMetrics): void {
        const { art } = this;

        art.clear();

        art.rect(bounds.x, bounds.y, bounds.width, bounds.height).fill(this.ground);

        // A broad pool of light high on the field, as if the sun sat just off
        // the top edge. Low alpha on purpose — the HUD sits over this band.
        // Sized in design units, not as a share of the viewport: see `TonePatch`.
        art.ellipse(
            bounds.x + bounds.width / 2,
            bounds.y + bounds.height * 0.18,
            GAME_WIDTH * 0.66,
            GAME_HEIGHT * 0.2,
        ).fill({ color: COLORS.grassSun, alpha: 0.13 });

        for (const patch of TONE_PATCHES) {
            art.ellipse(
                bounds.x + bounds.width * patch.x,
                bounds.y + bounds.height * patch.y,
                patch.rx,
                patch.ry,
            ).fill({ color: COLORS[patch.color], alpha: patch.alpha });
        }

        for (const pond of PONDS) drawPond(art, bounds, pond);

        drawReeds(art, bounds, -1);
        drawReeds(art, bounds, 1);
    }
}

/** The base gradient: lit grass at the top of the field, shaded grass at the bottom. */
function createGroundGradient(): FillGradient {
    return new FillGradient({
        type: 'linear',
        // Pulled past both edges so the top and bottom stops land fully on screen.
        start: { x: 0, y: -120 },
        end: { x: 0, y: GAME_HEIGHT + 120 },
        colorStops: [
            { offset: 0, color: COLORS.grassTop },
            { offset: 0.55, color: COLORS.grassMid },
            { offset: 1, color: COLORS.grassDeep },
        ],
        // World coordinates, so the gradient stays put while the window resizes.
        textureSpace: 'global',
    });
}

/**
 * One soft drift of tone.
 *
 * `x`/`y` are fractions of the visible area, so the drifts keep covering
 * whatever the player can see; `rx`/`ry` are sizes in *design units*. Sizing in
 * design units is the important half — a radius taken as a share of the
 * viewport stretches on a landscape screen, where the visible area is far wider
 * than the design box, and every drift turns into a smear.
 */
interface TonePatch {
    readonly x: number;
    readonly y: number;
    /** Radius across, in design px. */
    readonly rx: number;
    /** Radius down, in design px. */
    readonly ry: number;
    readonly color: 'grassSun' | 'grassShade';
    readonly alpha: number;
}

/**
 * Drifts that break the ground up so it does not read as one flat wash of
 * green. Kept broad and faint: this is meant to be felt, not looked at, and
 * anything with a hard edge would compete with the holes.
 */
const TONE_PATCHES: readonly TonePatch[] = [
    { x: 0.14, y: 0.3, rx: 230, ry: 164, color: 'grassSun', alpha: 0.07 },
    { x: 0.86, y: 0.36, rx: 200, ry: 143, color: 'grassShade', alpha: 0.1 },
    { x: 0.3, y: 0.5, rx: 184, ry: 143, color: 'grassShade', alpha: 0.07 },
    { x: 0.78, y: 0.62, rx: 200, ry: 154, color: 'grassSun', alpha: 0.06 },
    { x: 0.44, y: 0.88, rx: 261, ry: 164, color: 'grassShade', alpha: 0.12 },
    { x: 0.06, y: 0.74, rx: 154, ry: 133, color: 'grassShade', alpha: 0.09 },
];

/** A pond in the margin, with a lily pad on it. Positions are fractions of the visible area; radii are design px. */
interface Pond {
    readonly x: number;
    readonly y: number;
    readonly rx: number;
    readonly ry: number;
}

const PONDS: readonly Pond[] = [
    { x: 0.02, y: 0.12, rx: 115, ry: 56 },
    { x: 0.99, y: 0.9, rx: 131, ry: 61 },
];

function drawPond(art: Graphics, bounds: Rect, pond: Pond): void {
    const x = bounds.x + bounds.width * pond.x;
    const y = bounds.y + bounds.height * pond.y;
    const { rx, ry } = pond;

    // A darker ring of ground around the water, so the pond reads as sunk in.
    art.ellipse(x, y, rx * 1.1, ry * 1.18).fill({ color: COLORS.grassShade, alpha: 0.45 });
    art.ellipse(x, y, rx, ry).fill({ color: COLORS.water, alpha: 0.6 });
    // A light rim: standing water catching the sky.
    art.ellipse(x, y, rx, ry).stroke({ width: 4, color: COLORS.grassSun, alpha: 0.3 });
    // One lily pad, off-centre, with a stem trailing behind it.
    art.ellipse(x - rx * 0.3, y - ry * 0.16, rx * 0.3, ry * 0.24).fill({ color: COLORS.lily, alpha: 0.95 });
}

/** One reed blade. `baseY` is a fraction of the visible height; `height`/`lean`/`halfWidth` are design px. */
interface Reed {
    readonly baseY: number;
    readonly height: number;
    readonly lean: number;
    readonly halfWidth: number;
    readonly color: 'grassDeep' | 'grassShade';
}

const REEDS: readonly Reed[] = [
    { baseY: 1.0, height: 307, lean: 38, halfWidth: 15, color: 'grassDeep' },
    { baseY: 1.04, height: 225, lean: 61, halfWidth: 12, color: 'grassShade' },
    { baseY: 0.96, height: 174, lean: 23, halfWidth: 10, color: 'grassDeep' },
];

/** A cluster of reeds running up one side of the field. `side` is -1 for left, 1 for right. */
function drawReeds(art: Graphics, bounds: Rect, side: -1 | 1): void {
    const edgeX = side < 0 ? bounds.x : bounds.x + bounds.width;

    for (const reed of REEDS) {
        const baseY = bounds.y + bounds.height * reed.baseY;
        const tipX = edgeX + side * reed.lean;
        const tipY = baseY - reed.height;

        // A blade is just a triangle: wide at the ground, pinched to a tip.
        art.poly(
            [edgeX - reed.halfWidth, baseY, edgeX + reed.halfWidth, baseY, tipX, tipY],
            true,
        ).fill({ color: COLORS[reed.color], alpha: 0.85 });
    }
}
