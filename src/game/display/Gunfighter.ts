import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { ASSETS, FRAME, PIXEL, POSES } from '../config';
import type { AssetLoader } from '../core/assets/AssetLoader';

export type GunfighterKind = 'gunslinger' | 'outlaw' | 'lawman';
export type Pose = (typeof POSES)[number];

/** Direction each sheet is drawn in: 1 faces right, -1 faces left. */
const FACING: Record<GunfighterKind, 1 | -1> = { gunslinger: 1, outlaw: -1, lawman: -1 };

/** A duelist drawn from its character sheet. The origin is on the ground between the feet. */
export class Gunfighter extends Container {
    /** Where the bullet leaves the gun in the `shoot` pose, in local design units. */
    readonly muzzle: PointData;

    private readonly sprite: Sprite;
    private readonly frames: Record<Pose, Texture>;

    constructor(assets: AssetLoader, kind: GunfighterKind) {
        super();

        const { source } = assets.texture(ASSETS[kind]);
        const { width, height, groundY, muzzle } = FRAME;
        const frame = (pose: Pose): Texture =>
            new Texture({ source, frame: new Rectangle(POSES.indexOf(pose) * width, 0, width, height) });

        this.frames = { idle: frame('idle'), draw: frame('draw'), shoot: frame('shoot'), hit: frame('hit') };
        this.muzzle = { x: muzzle.x * PIXEL * FACING[kind], y: -muzzle.y * PIXEL };

        this.sprite = new Sprite({ texture: this.frames.idle });
        this.sprite.anchor.set(0.5, groundY / height);
        this.sprite.scale.set(PIXEL);
        this.addChild(this.sprite);
    }

    setPose(pose: Pose): void {
        this.sprite.texture = this.frames[pose];
    }
}
