import { PIXEL } from '../../config';

/** Snap a design-space value onto the art's pixel grid. */
export function snapPixel(value: number): number {
    return Math.round(value / PIXEL) * PIXEL;
}
