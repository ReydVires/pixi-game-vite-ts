/** Random-range and interpolation helpers shared by the game's pure rules. */

export type Range = readonly [number, number];

/** A random value inside `[min, max]`. */
export function between([min, max]: Range, rng: () => number = Math.random): number {
    return min + rng() * (max - min);
}

/** Linear interpolation from `min` to `max` at `t` (0..1). */
export function lerp(min: number, max: number, t: number): number {
    return min + (max - min) * t;
}
