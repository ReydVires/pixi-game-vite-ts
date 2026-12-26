import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { ASSETS, DRIFT, DRIFT_DUST, PIXEL, PROP_FRAME } from '../config';
import type { DriftLook } from '../config';
import type { Component } from '../core/entities/Component';
import type { ScreenContext } from '../core/screens/Screen';
import { createDrifter, isCrossing, liftOf, stepDrifter } from '../rules/drift';
import type { Drifter, DriftStyle } from '../rules/drift';
import { Sparks } from './Sparks';

/** Onto the art's pixel grid, so nothing slides between art pixels. */
const snap = (value: number): number => Math.round(value / PIXEL) * PIXEL;

interface Prop {
    readonly look: DriftLook;
    readonly drifter: Drifter;
    readonly frames: readonly Texture[];
    readonly sprite: Sprite;
    readonly shadow: Graphics | null;
}

interface Wisp {
    readonly style: DriftStyle;
    readonly drifter: Drifter;
    readonly sprite: Sprite;
}

/**
 * The wind in the street: tumbleweeds, loose paper and dust.
 *
 * Add `view` right above the town and below the duelists, so nothing ever covers
 * them, and tint it with the town. It is silent and is told nothing about the
 * round, so it can't be a fake-out or give the signal away.
 */
export class TownDrift implements Component {
    readonly view = new Container();
    private readonly props: readonly Prop[];
    private readonly wisps: readonly Wisp[];
    private readonly puffs = new Sparks();

    constructor(private readonly context: Pick<ScreenContext, 'assets' | 'responsive'>) {
        this.view.eventMode = 'none';
        this.wisps = Array.from({ length: DRIFT_DUST.count }, () => this.createWisp());
        this.view.addChild(this.puffs.view);
        this.props = DRIFT.map((look) => this.createProp(look));
    }

    update(dt: number): void {
        const { x, width } = this.context.responsive.visibleBounds;
        const span = { left: x, right: x + width };

        for (const { style, drifter, sprite } of this.wisps) {
            stepDrifter(drifter, style, dt, span, sprite.width);
            sprite.visible = isCrossing(drifter);
            sprite.position.set(snap(drifter.x), snap(drifter.lane));
        }

        for (const { look, drifter, frames, sprite, shadow } of this.props) {
            const landed = stepDrifter(drifter, look, dt, span, PROP_FRAME * PIXEL);
            const visible = isCrossing(drifter);
            sprite.visible = visible;
            if (shadow) shadow.visible = visible;
            if (!visible) continue;

            sprite.texture = frames[Math.floor(drifter.travelled / look.frameLength) % frames.length];
            sprite.position.set(snap(drifter.x), snap(drifter.lane - look.radius * PIXEL - liftOf(drifter, look)));
            shadow?.position.set(snap(drifter.x), snap(drifter.lane));
            if (landed) this.puffs.emit({ ...DRIFT_DUST.puff, x: drifter.x, y: drifter.lane, color: DRIFT_DUST.color });
        }
        this.puffs.update(dt);
    }

    private createProp(look: DriftLook): Prop {
        const { source } = this.context.assets.texture(ASSETS.props);
        const [first, count] = look.frames;
        const frames = Array.from(
            { length: count },
            (_, i) => new Texture({ source, frame: new Rectangle((first + i) * PROP_FRAME, 0, PROP_FRAME, PROP_FRAME) }),
        );

        let shadow: Graphics | null = null;
        if (look.shadow) {
            const { width, color, alpha } = look.shadow;
            shadow = new Graphics().rect((-width / 2) * PIXEL, -PIXEL, width * PIXEL, PIXEL * 2).fill({ color, alpha });
            shadow.visible = false;
            this.view.addChild(shadow);
        }

        const sprite = new Sprite(frames[0]);
        sprite.anchor.set(0.5);
        sprite.scale.set(PIXEL);
        sprite.visible = false;
        this.view.addChild(sprite);
        return { look, drifter: createDrifter(look), frames, sprite, shadow };
    }

    private createWisp(): Wisp {
        const [min, max] = DRIFT_DUST.width;
        const sprite = new Sprite(Texture.WHITE);
        sprite.setSize(snap(min + Math.random() * (max - min)), PIXEL);
        sprite.tint = DRIFT_DUST.color;
        sprite.alpha = DRIFT_DUST.alpha;
        sprite.visible = false;
        this.view.addChild(sprite);
        return { style: DRIFT_DUST, drifter: createDrifter(DRIFT_DUST), sprite };
    }
}
