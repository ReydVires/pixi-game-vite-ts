/**
 * Things the wind carries across the street — the pure half of `TownDrift`.
 *
 * Each `Drifter` loops for ever: wait out of sight, cross from left to right,
 * wait again. It knows nothing about the duel on purpose. If the wind reacted to
 * a round, players could read the signal from it.
 */

export type Range = readonly [number, number];

/** How one kind of thing drifts. Distances in design px, times in ms. */
export interface DriftStyle {
    /** Ground line it travels along; its resting height for things in the air. */
    readonly lane: Range;
    /** Px per second. */
    readonly speed: Range;
    /** Time out of sight between two crossings. */
    readonly gapMs: Range;
    /** How high it lifts, and the distance one lift covers. */
    readonly lift?: { readonly height: Range; readonly length: number; readonly bounces: boolean };
}

export interface Drifter {
    x: number;
    lane: number;
    speed: number;
    liftHeight: number;
    /** Distance covered on this crossing. */
    travelled: number;
    /** Time left out of sight. It is crossing once this reaches 0. */
    waitMs: number;
}

/** Horizontal span to cross, edge to edge. */
export interface Span {
    readonly left: number;
    readonly right: number;
}

const between = ([min, max]: Range, rng: () => number): number => min + rng() * (max - min);

/** A drifter waiting for its first crossing, which comes sooner than the later ones. */
export function createDrifter(style: DriftStyle, rng: () => number = Math.random): Drifter {
    return { x: 0, lane: 0, speed: 0, liftHeight: 0, travelled: 0, waitMs: rng() * style.gapMs[0] };
}

export const isCrossing = (drifter: Drifter): boolean => drifter.waitMs <= 0;

/**
 * Advance by `dt` ms, in place. `margin` is how far past the edges it must be to
 * be out of sight. Returns true on the step where a bouncing drifter touches down.
 */
export function stepDrifter(
    drifter: Drifter,
    style: DriftStyle,
    dt: number,
    { left, right }: Span,
    margin: number,
    rng: () => number = Math.random,
): boolean {
    if (!isCrossing(drifter)) {
        drifter.waitMs -= dt;
        if (!isCrossing(drifter)) return false;

        drifter.x = left - margin;
        drifter.lane = between(style.lane, rng);
        drifter.speed = between(style.speed, rng);
        drifter.liftHeight = style.lift ? between(style.lift.height, rng) : 0;
        drifter.travelled = 0;
        return false;
    }

    const distance = (drifter.speed * dt) / 1000;
    const before = drifter.travelled;
    drifter.x += distance;
    drifter.travelled += distance;

    if (drifter.x > right + margin) {
        drifter.waitMs = between(style.gapMs, rng);
        return false;
    }
    if (!style.lift?.bounces) return false;
    const { length } = style.lift;
    return Math.floor(before / length) !== Math.floor(drifter.travelled / length);
}

/** Height above the lane right now: sharp bounces off the ground, or a soft rise and fall. */
export function liftOf({ travelled, liftHeight }: Drifter, { lift }: DriftStyle): number {
    if (!lift) return 0;
    const wave = Math.abs(Math.sin((travelled / lift.length) * Math.PI));
    return liftHeight * (lift.bounces ? wave : wave * wave);
}
