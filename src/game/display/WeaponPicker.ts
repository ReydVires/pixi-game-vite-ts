import { Container, Rectangle } from 'pixi.js';
import type { PointData, Text } from 'pixi.js';
import { COLORS, DUEL_COLORS, PICKER_VIEW, SCREEN_CENTER, WEAPONS } from '../config';
import type { Language, Weapon } from '../config';
import { createLabel } from '../core/display/Label';
import { ownedWeapons } from '../logic/progress';
import type { Progress } from '../logic/progress';
import { TEXTS } from '../texts';
import { createBoard } from './board';
import { describePerk } from './weaponTexts';

/** Shows the weapon in hand and its perk, with arrows to swap. */
export class WeaponPicker extends Container {
    private readonly board = this.addChild(
        createBoard(PICKER_VIEW.board.width, PICKER_VIEW.board.height, COLORS.darkBrown),
    );
    private readonly nameLabel = this.addLabel(32, PICKER_VIEW.nameY);
    private readonly perkLabel = this.addLabel(24, PICKER_VIEW.perkY);
    private readonly arrows = ([-1, 1] as const).map((direction) => {
        const { nameY, arrowOffsetX, arrowTap } = PICKER_VIEW;
        const x = SCREEN_CENTER.x + direction * arrowOffsetX;
        const label = this.addLabel(48, nameY);
        label.x = x;
        label.text = direction < 0 ? '<' : '>';
        label.style.fill = DUEL_COLORS.signal;
        const { width, height } = arrowTap;
        return { direction, label, area: new Rectangle(x - width / 2, nameY - height / 2, width, height) };
    });

    constructor() {
        super();
        this.board.position.set(SCREEN_CENTER.x, PICKER_VIEW.board.y);
        this.perkLabel.style.fill = DUEL_COLORS.signal;
    }

    show(weapon: Weapon, progress: Progress, language: Language): void {
        const texts = TEXTS[language];

        this.nameLabel.text = weapon.name[language];
        this.perkLabel.text = describePerk(weapon, texts);
        const canSwap = ownedWeapons(progress, WEAPONS).length > 1;
        for (const { label } of this.arrows) label.visible = canSwap;
    }

    /** Which arrow is under a point in design space, or `null` for neither. */
    arrowAt({ x, y }: PointData): 1 | -1 | null {
        return this.arrows.find(({ label, area }) => label.visible && area.contains(x, y))?.direction ?? null;
    }

    private addLabel(fontSize: number, y: number): Text {
        const label = createLabel('', { fontSize });
        label.anchor.set(0.5);
        label.position.set(SCREEN_CENTER.x, y);
        return this.addChild(label);
    }
}
