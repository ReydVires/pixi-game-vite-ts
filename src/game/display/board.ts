import { Graphics } from 'pixi.js';
import { COLORS, PIXEL } from '../config';

/** A flat panel with a one-pixel edge, centred on its own origin. */
export function createBoard(width: number, height: number, fill: number, edge: number = COLORS.ink): Graphics {
    return new Graphics()
        .rect(-width / 2, -height / 2, width, height)
        .fill(edge)
        .rect(-width / 2 + PIXEL, -height / 2 + PIXEL, width - PIXEL * 2, height - PIXEL * 2)
        .fill(fill);
}
