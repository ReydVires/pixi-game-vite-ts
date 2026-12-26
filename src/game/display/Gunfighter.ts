import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { ASSETS, FRAME, PIXEL, POSES } from '../config';
import type { AssetLoader } from '../core/assets/AssetLoader';

export type Pose = (typeof POSES)[number];

/** A character sheet, and which way it is drawn: 1 faces right, -1 faces left. */
export interface GunfighterSheet {
    readonly sheet: keyof typeof ASSETS;
    readonly facing: 1 | -1;
    /** Muzzle in the `shoot` pose, measured like `FRAME.muzzle`. @default FRAME.muzzle */
    readonly muzzle?: PointData;
}

/** A duelist drawn from its character sheet. The origin is on the ground between the feet. */
export class Gunfighter extends Container {
    /** Where the bullet leaves the gun in the `shoot` pose, in local design units. */
    muzzle: PointData = { x: 0, y: 0 };

    private readonly sprite = new Sprite();
    private frames: Record<Pose, Texture>;
    private current: Pose = 'idle';

    constructor(
        private readonly assets: AssetLoader,
        sheet: GunfighterSheet,
    ) {
        super();

        this.sprite.anchor.set(0.5, FRAME.groundY / FRAME.height);
        this.sprite.scale.set(PIXEL);
        this.addChild(this.sprite);
        this.setSheet(sheet);
    }

    get pose(): Pose {
        return this.current;
    }

    /** Redraw from another sheet, such as the same character with another weapon. Keeps the pose. */
    setSheet({ sheet, facing, muzzle = FRAME.muzzle }: GunfighterSheet): void {
        const { source } = this.assets.texture(ASSETS[sheet]);
        const { width, height } = FRAME;
        const frame = (pose: Pose): Texture =>
            new Texture({ source, frame: new Rectangle(POSES.indexOf(pose) * width, 0, width, height) });

        this.frames = { idle: frame('idle'), draw: frame('draw'), shoot: frame('shoot'), hit: frame('hit') };
        this.muzzle = { x: muzzle.x * PIXEL * facing, y: -muzzle.y * PIXEL };
        this.setPose(this.current);
    }

    setPose(pose: Pose): void {
        this.current = pose;
        this.sprite.texture = this.frames[pose];
    }
}
