import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { ASSETS, FRAME, OPPONENT_POSES, PIXEL, POSES } from '../config';
import type { AssetLoader } from '../core/assets/AssetLoader';

const ALL_POSES = [...POSES, ...OPPONENT_POSES] as const;

/** The gunslinger's sheets only hold `POSES`. */
export type Pose = (typeof ALL_POSES)[number];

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

    /** Middle of the head while recoiling from a hit, in local design units. */
    hitHead: PointData = { x: 0, y: 0 };

    private readonly sprite = new Sprite();
    private frames: Partial<Record<Pose, Texture>>;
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
        this.frames = {};
        ALL_POSES.slice(0, source.width / width).forEach((pose, i) => {
            this.frames[pose] = new Texture({ source, frame: new Rectangle(i * width, 0, width, height) });
        });
        this.muzzle = { x: muzzle.x * PIXEL * facing, y: -muzzle.y * PIXEL };
        this.hitHead = { x: -FRAME.hitHead.x * PIXEL * facing, y: -FRAME.hitHead.y * PIXEL };
        this.setPose(this.current);
    }

    setPose(pose: Pose): void {
        const frame = this.frames[pose];
        if (!frame) throw new Error(`This character has no '${pose}' pose`);
        this.current = pose;
        this.sprite.texture = frame;
    }
}
