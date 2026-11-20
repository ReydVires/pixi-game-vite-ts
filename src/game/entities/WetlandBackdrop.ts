import { Container, FillGradient, Graphics } from 'pixi.js';
import type { DestroyOptions } from 'pixi.js';
import { SCREEN_CENTER } from '../config';
import type { Rect, Unsubscribe } from '../core/responsive/layout';
import type { Responsive, ViewportMetrics } from '../core/responsive/Responsive';

/**
 * The wetland the screens sit in — a scene, drawn rather than shipped as a
 * photograph.
 *
 * Two times of day share every layer and differ only in palette and in a couple
 * of details: `day` is the habitat the menu and the preloader open on, `night`
 * is the same water after dark, for the finale and the letter. Same place, so
 * the finale lands somewhere the player already recognises.
 *
 * The composition is built around a horizon at a fixed height *in design units*.
 * Bands (sky, hills, water, shore) stretch to full bleed, but the sun, the
 * lily pads and the reeds are anchored in design coordinates, so the scene
 * still reads as one scene instead of drifting apart across a wide screen.
 *
 * The band from the shore down is kept dark on purpose: that is where the
 * letter and the results text sit, and white text needs something to sit on.
 *
 * Redraws itself on every resize. Call `destroy()` to release it.
 */
export class WetlandBackdrop extends Container {
    private readonly art = new Graphics();
    /** Built once and reused: a gradient owns a texture, so rebuilding on every resize would leak them. */
    private readonly sky: FillGradient;
    private readonly palette: SceneryPalette;
    /** Stops the resize listener. Named to avoid clashing with `EventEmitter.off`. */
    private readonly stopResize: Unsubscribe;

    constructor(responsive: Responsive, time: TimeOfDay) {
        super();

        this.palette = PALETTES[time];
        this.sky = createSkyGradient(this.palette);

        this.addChild(this.art);
        this.redraw(responsive.viewport);
        this.stopResize = responsive.onResize((viewport) => this.redraw(viewport));
    }

    override destroy(options?: DestroyOptions): void {
        this.stopResize();
        super.destroy(options);
        this.sky.destroy();
    }

    /** Repaint the whole scene for one viewport, back to front. */
    private redraw({ visibleBounds: bounds }: ViewportMetrics): void {
        const { art, palette: p } = this;
        const { width, x: left } = bounds;
        const right = left + width;

        art.clear();

        // Sky: full bleed downward to the horizon, and upward past the top of
        // the design box so a tall viewport does not show a seam above it.
        art.rect(left, bounds.y, width, HORIZON_Y - bounds.y).fill(this.sky);

        drawClouds(art, bounds, p);
        if (p.night) drawStars(art, bounds);
        drawOrb(art, p);

        for (const hill of HILLS) {
            art.ellipse(left + width * hill.x, HORIZON_Y + hill.cy, width * hill.rx, hill.ry).fill(
                hill.far ? p.hillFar : p.hillNear,
            );
        }

        drawTreeline(art, left, right, p);

        // Water, in two tones so the far bank sits further away than the near.
        art.rect(left, WATER_TOP, width, BANK_TOP - WATER_TOP).fill(p.waterFar);
        art.rect(left, WATER_TOP + (BANK_TOP - WATER_TOP) * 0.45, width, (BANK_TOP - WATER_TOP) * 0.55).fill(p.waterNear);
        art.rect(left, WATER_TOP, width, 5).fill({ color: p.waterline, alpha: 0.55 });

        drawReflection(art, left, width, p);

        for (const lily of LILIES) {
            art.ellipse(SCREEN_CENTER.x + lily.dx, WATER_TOP + lily.y * (BANK_TOP - WATER_TOP), lily.rx, lily.ry).fill(
                { color: p.lily, alpha: 0.95 },
            );
        }

        for (const mote of MOTES) {
            const x = SCREEN_CENTER.x + mote.dx;
            const y = WATER_TOP + mote.y * (BANK_TOP - WATER_TOP);
            art.circle(x, y, mote.r * 2.6).fill({ color: p.mote, alpha: 0.12 });
            art.circle(x, y, mote.r).fill({ color: p.mote, alpha: 0.9 });
        }

        drawShore(art, bounds, p);
        drawReeds(art, bounds, p, -1);
        drawReeds(art, bounds, p, 1);
    }
}

export type TimeOfDay = 'day' | 'night';

/**
 * Every tone one time of day needs. Kept beside the art rather than in the
 * shared `COLORS` palette: these sixteen values only mean anything together,
 * as one picture.
 *
 * Exported so anything else floating on this water — `PondLoader` — can match
 * it instead of carrying a second, drifting copy of the same tones.
 */
export interface SceneryPalette {
    readonly skyTop: number;
    readonly skyAtHorizon: number;
    readonly orb: number;
    readonly orbGlow: number;
    readonly cloud: number;
    readonly hillFar: number;
    readonly hillNear: number;
    readonly treeline: number;
    readonly waterFar: number;
    readonly waterNear: number;
    readonly waterline: number;
    readonly shore: number;
    readonly reed: number;
    readonly lily: number;
    readonly mote: number;
    /** Swaps the sun and clouds for a moon and stars. */
    readonly night: boolean;
}

export const PALETTES: Record<TimeOfDay, SceneryPalette> = {
    day: {
        skyTop: 0x74bdf2,
        skyAtHorizon: 0xd9f0ff,
        orb: 0xfff7cf,
        orbGlow: 0xffd98a,
        cloud: 0xffffff,
        hillFar: 0x8ac47c,
        hillNear: 0x5d9f52,
        treeline: 0x3a7440,
        waterFar: 0x66b3d6,
        waterNear: 0x2f7ba6,
        waterline: 0xe3f7ff,
        shore: 0x245e3a,
        reed: 0x2f6b3b,
        lily: 0x6fbb56,
        mote: 0xfdfbe8,
        night: false,
    },
    night: {
        skyTop: 0x060b1a,
        skyAtHorizon: 0x1d2b4a,
        orb: 0xfdf7dd,
        orbGlow: 0x8fb6ff,
        cloud: 0x2b3a5c,
        hillFar: 0x1a2540,
        hillNear: 0x121c30,
        treeline: 0x0b1422,
        waterFar: 0x152744,
        waterNear: 0x0b1730,
        waterline: 0x6d8fc6,
        shore: 0x070f1c,
        reed: 0x0b1524,
        lily: 0x1c3f33,
        mote: 0xffd98a,
        night: true,
    },
};

/** Design-space height of the waterline. Everything below it is the read zone. */
const HORIZON_Y = 340;
const WATER_TOP = 362;
/** Where the near shore starts — and with it the dark band the text sits on. */
const BANK_TOP = 730;
/** Where the sun or moon hangs: how far above the horizon, and across the design box. */
const ORB_LIFT = 200;
const ORB_OFFSET_X = -230;

/** Hills poking above the horizon. `x`/`rx` are fractions of the visible width, `cy`/`ry` are design units. */
const HILLS: readonly { x: number; cy: number; rx: number; ry: number; far: boolean }[] = [
    { x: 0.04, cy: 150, rx: 0.32, ry: 230, far: true },
    { x: 0.36, cy: 175, rx: 0.28, ry: 255, far: true },
    { x: 0.7, cy: 200, rx: 0.3, ry: 250, far: false },
    { x: 1.04, cy: 185, rx: 0.34, ry: 235, far: false },
];

/** Clouds, as fractions of the visible width, lifted above the horizon in design units. */
const CLOUDS: readonly { x: number; lift: number; scale: number }[] = [
    { x: 0.66, lift: 300, scale: 1 },
    { x: 0.22, lift: 250, scale: 0.72 },
    { x: 0.88, lift: 210, scale: 0.55 },
];

/** Lily pads on the water: `dx` from the design centre, `y` a fraction of the water band. */
const LILIES: readonly { dx: number; y: number; rx: number; ry: number }[] = [
    { dx: -225, y: 0.34, rx: 46, ry: 16 },
    { dx: 150, y: 0.6, rx: 34, ry: 12 },
    { dx: -70, y: 0.82, rx: 28, ry: 10 },
    { dx: 258, y: 0.26, rx: 24, ry: 9 },
    { dx: 60, y: 0.14, rx: 20, ry: 8 },
];

/** Fireflies at night, dragonflies by day — specks of life over the water. */
const MOTES: readonly { dx: number; y: number; r: number }[] = [
    { dx: -180, y: 0.42, r: 5 },
    { dx: 60, y: 0.3, r: 4 },
    { dx: 205, y: 0.55, r: 6 },
    { dx: -300, y: 0.66, r: 4 },
    { dx: 330, y: 0.4, r: 5 },
    { dx: -40, y: 0.74, r: 4 },
];

/** Reed blades framing the field. `baseY`/`height` are design units; `lean` is a fraction of the visible width. */
const REEDS: readonly { baseY: number; height: number; lean: number; halfWidth: number; dark: boolean }[] = [
    { baseY: BANK_TOP + 190, height: 330, lean: 0.04, halfWidth: 16, dark: false },
    { baseY: BANK_TOP + 240, height: 250, lean: 0.07, halfWidth: 12, dark: true },
    { baseY: BANK_TOP + 300, height: 200, lean: 0.02, halfWidth: 10, dark: false },
];

/** The sky: brightest at the waterline, deepest overhead. Fixed in design units so it never stretches. */
function createSkyGradient(p: SceneryPalette): FillGradient {
    return new FillGradient({
        type: 'linear',
        start: { x: 0, y: HORIZON_Y - 520 },
        end: { x: 0, y: HORIZON_Y },
        colorStops: [
            { offset: 0, color: p.skyTop },
            { offset: 1, color: p.skyAtHorizon },
        ],
        textureSpace: 'global',
    });
}

/** The sun or the moon: a disc inside two rings of glow. */
function drawOrb(art: Graphics, p: SceneryPalette): void {
    const x = SCREEN_CENTER.x + ORB_OFFSET_X;
    const y = HORIZON_Y - ORB_LIFT;

    art.circle(x, y, 96).fill({ color: p.orbGlow, alpha: 0.1 });
    art.circle(x, y, 64).fill({ color: p.orbGlow, alpha: 0.16 });
    art.circle(x, y, 42).fill(p.orb);
}

/**
 * Cloud banks, each three overlapping lobes.
 *
 * Filled solid rather than translucent: overlapping shapes that share one
 * `fill()` are triangulated as a single path and can tear, and filling them one
 * by one at partial alpha would darken every seam instead. Solid lobes read as
 * one cloud and match the flat capys.
 */
function drawClouds(art: Graphics, bounds: Rect, p: SceneryPalette): void {
    for (const cloud of CLOUDS) {
        const x = bounds.x + bounds.width * cloud.x;
        const y = HORIZON_Y - cloud.lift;
        const s = cloud.scale;

        art.ellipse(x - 46 * s, y, 54 * s, 30 * s).fill(p.cloud);
        art.ellipse(x + 10 * s, y - 14 * s, 66 * s, 38 * s).fill(p.cloud);
        art.ellipse(x + 66 * s, y, 48 * s, 26 * s).fill(p.cloud);
    }
}

/**
 * Stars over the visible sky.
 *
 * Seeded, not `Math.random`: the sky should be the same sky on every run, and
 * a fixed scatter is one less thing to make a screenshot flap.
 */
function drawStars(art: Graphics, bounds: Rect): void {
    const rand = seededRandom(0x5eed);
    const skyHeight = HORIZON_Y - bounds.y;

    for (let i = 0; i < 46; i++) {
        const x = bounds.x + rand() * bounds.width;
        const y = bounds.y + rand() * skyHeight;
        art.circle(x, y, 1.4 + rand() * 2.2).fill({ color: 0xffffff, alpha: 0.3 + rand() * 0.55 });
    }

    // A few brighter ones, so the field of stars has some depth to it.
    for (let i = 0; i < 6; i++) {
        art.circle(bounds.x + rand() * bounds.width, bounds.y + rand() * skyHeight * 0.7, 3.2).fill({
            color: 0xffffff,
            alpha: 0.95,
        });
    }
}

/**
 * A band of lumpy vegetation along the waterline, so the horizon is not a ruler
 * line. Filled a bump at a time — see `drawClouds` for why overlapping shapes
 * never share one `fill()`.
 */
function drawTreeline(art: Graphics, left: number, right: number, p: SceneryPalette): void {
    const spacing = 44;
    const count = Math.ceil((right - left) / spacing);

    for (let i = 0; i <= count; i++) {
        // Alternating sizes, so the band reads as growth rather than a row of dots.
        const rx = i % 2 === 0 ? 26 : 19;
        art.ellipse(left + i * spacing, HORIZON_Y + 4, rx, rx * 1.15).fill(p.treeline);
    }
}

/** The orb's light caught on the water, and a couple of ripples to break the flat band. */
function drawReflection(art: Graphics, left: number, width: number, p: SceneryPalette): void {
    const x = SCREEN_CENTER.x + ORB_OFFSET_X;

    art.ellipse(x, WATER_TOP + 40, 90, 26).fill({ color: p.orbGlow, alpha: 0.16 });
    art.ellipse(x, WATER_TOP + 96, 60, 16).fill({ color: p.orbGlow, alpha: 0.12 });
    art.ellipse(x + 30, WATER_TOP + 150, 44, 12).fill({ color: p.orbGlow, alpha: 0.08 });

    // Ripples: thin light lines drawn across the band.
    for (let i = 0; i < 5; i++) {
        const y = WATER_TOP + 60 + i * 62;
        art.ellipse(left + width * (0.2 + i * 0.17), y, 70, 3).fill({ color: p.waterline, alpha: 0.16 });
    }
}

/** The near bank: a lumpy shore edge over a dark band that the text sits on. */
function drawShore(art: Graphics, bounds: Rect, p: SceneryPalette): void {
    const { x: left, width } = bounds;
    const bottom = bounds.y + bounds.height;
    const spacing = 58;
    const count = Math.ceil(width / spacing);

    for (let i = 0; i <= count; i++) {
        art.ellipse(left + i * spacing, BANK_TOP, i % 2 === 0 ? 36 : 27, 24).fill(p.shore);
    }

    art.rect(left, BANK_TOP, width, bottom - BANK_TOP).fill(p.shore);
}

/** A cluster of reeds running up one side. `side` is -1 for left, 1 for right. */
function drawReeds(art: Graphics, bounds: Rect, p: SceneryPalette, side: -1 | 1): void {
    const edgeX = side < 0 ? bounds.x + 8 : bounds.x + bounds.width - 8;

    for (const reed of REEDS) {
        const tipX = edgeX + side * bounds.width * reed.lean;

        // A blade is a triangle: wide at the ground, pinched to a tip.
        art.poly(
            [edgeX - reed.halfWidth, reed.baseY, edgeX + reed.halfWidth, reed.baseY, tipX, reed.baseY - reed.height],
            true,
        ).fill({ color: p.reed, alpha: reed.dark ? 0.92 : 0.8 });
    }
}

/** A tiny deterministic PRNG — enough for scattering stars, and stable across runs. */
function seededRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
