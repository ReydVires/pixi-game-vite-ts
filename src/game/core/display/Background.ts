import { Graphics, Sprite } from 'pixi.js';
import type { ColorSource, Texture } from 'pixi.js';
import { coverScale } from '../responsive/layout';
import type { Responsive, ViewportMetrics } from '../responsive/Responsive';

/**
 * Wire a display object to redraw for the full visible area now and on every
 * resize, unsubscribing when the object is destroyed.
 */
function bindFullBleed<T extends Graphics | Sprite>(
    responsive: Responsive,
    view: T,
    draw: (metrics: ViewportMetrics) => void,
): T {
    draw(responsive.viewport);
    view.once('destroyed', responsive.onResize(draw));
    return view;
}

/**
 * Full-bleed solid backdrop. Redraws to cover the whole visible world area
 * (including the letterbox margins) and cleans up its resize listener when
 * the graphics is destroyed.
 */
export function createColorBackground(color: ColorSource, responsive: Responsive): Graphics {
    const background = new Graphics();
    return bindFullBleed(responsive, background, ({ visibleBounds: { x, y, width, height } }) => {
        background.clear().rect(x, y, width, height).fill(color);
    });
}

/**
 * Full-bleed image backdrop, scaled like CSS `background-size: cover`
 * (uniform scale, cropped) and re-fit whenever the viewport changes.
 * Pass an alpha below 1 to dim it (e.g. 0.5), and a `minScale` to keep
 * oversized art (such as pixel art) at a fixed scale until it no longer covers.
 */
export function createTextureBackground(texture: Texture, responsive: Responsive, alpha = 1, minScale = 0): Sprite {
    const sprite = new Sprite({ texture });
    sprite.anchor.set(0.5);
    sprite.alpha = alpha;

    return bindFullBleed(responsive, sprite, ({ visibleBounds: { x, y, width, height } }) => {
        sprite.scale.set(Math.max(minScale, coverScale(width, height, texture.width, texture.height)));
        sprite.position.set(x + width / 2, y + height / 2);
    });
}
