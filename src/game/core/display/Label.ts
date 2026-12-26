import { Text } from 'pixi.js';
import type { TextStyleOptions } from 'pixi.js';
import { COLORS, FONT_FAMILY, FONT_GRID, PIXEL } from '../../config';

/** Text style options, except `stroke` may also be `null` to disable the outline. */
export interface LabelOptions extends Omit<Partial<TextStyleOptions>, 'stroke'> {
    stroke?: TextStyleOptions['stroke'] | null;
}

/** Font size whose pixels are exactly one art pixel wide. */
const DEFAULT_FONT_SIZE = FONT_GRID * PIXEL;

/**
 * Text with the game's pixel style (pixel font + blocky outline) already applied.
 * Pass overrides to tweak size, color, stroke, etc. Keep `fontSize` a multiple
 * of `FONT_GRID`, or the glyph edges blur.
 *
 * The outline is one font pixel thick by default. A partial `stroke` is merged
 * over the defaults, so `{ stroke: { color } }` keeps the square corners. Pass
 * `stroke: null` to remove the outline entirely.
 */
export function createLabel(text: string, style: LabelOptions = {}): Text {
    const { stroke, fontSize = DEFAULT_FONT_SIZE, ...rest } = style;

    // A stroke is centered on the glyph edge and its inner half is covered by
    // the fill, so two font pixels of width show as one. Miter joins keep the
    // corners square, matching the font.
    const defaultStroke = {
        color: COLORS.ink,
        width: (Number.parseFloat(String(fontSize)) / FONT_GRID) * 2,
        join: 'miter',
    } as const;

    // `null` disables the outline; a partial object merges over the defaults.
    const outline =
        stroke === null
            ? undefined
            : stroke === undefined || typeof stroke === 'object'
              ? { ...defaultStroke, ...stroke }
              : stroke;

    return new Text({
        text,
        // Rasterize on the font's own grid; the nearest-neighbour texture then
        // scales with the layer instead of being re-rendered with soft edges.
        resolution: 1,
        style: {
            fontFamily: FONT_FAMILY,
            fontSize,
            fill: COLORS.cream,
            align: 'center',
            ...rest,
            stroke: outline,
        },
    });
}
