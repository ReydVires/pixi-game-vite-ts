import { Container, Rectangle } from 'pixi.js';
import type { PointData, Text } from 'pixi.js';
import { CARD_VIEW, COLORS, DUEL_COLORS, SCREEN_CENTER } from '../config';
import type { Language, Weapon } from '../config';
import { createLabel } from '../core/display/Label';
import { Easing, Tweens } from '../core/tween';
import { TEXTS } from '../texts';
import { createBoard } from './board';
import { describeAbility } from './weaponTexts';

/** The reward for a win that earned a weapon: its name, and what it does. */
export class NewWeaponCard extends Container {
    private readonly tweens = new Tweens();
    private readonly caption: Text;
    private readonly nameLabel: Text;
    private readonly ability: Text;
    private weapon: Weapon | null = null;

    constructor() {
        super();
        const { y, width, height, captionY, nameY, abilityY } = CARD_VIEW;
        this.position.set(SCREEN_CENTER.x, y);
        this.addChild(createBoard(width, height, COLORS.darkBrown, COLORS.gold));
        this.caption = this.addLabel(24, captionY, COLORS.cream);
        this.nameLabel = this.addLabel(48, nameY, DUEL_COLORS.signal);
        this.ability = this.addLabel(24, abilityY, COLORS.white);
        this.visible = false;
    }

    /** Pop the card up for a weapon just earned, or take it down with `null`. */
    present(weapon: Weapon | null, language: Language): void {
        this.weapon = weapon;
        this.visible = weapon !== null;
        if (!weapon) return;
        this.setLanguage(language);
        const { popFrom, popMs } = CARD_VIEW;
        this.scale.set(popFrom);
        this.tweens.to('pop', popFrom, 1, {
            durationMs: popMs,
            easing: Easing.easeOutCubic,
            onUpdate: (scale) => this.scale.set(scale),
        });
    }

    /** Take the card down without starting the next round. */
    dismiss(): void {
        this.weapon = null;
        this.visible = false;
    }

    /** Whether a point, in this container's own space, is on the card. */
    isAt({ x, y }: PointData): boolean {
        const { width, height } = CARD_VIEW;
        return new Rectangle(-width / 2, -height / 2, width, height).contains(x, y);
    }

    setLanguage(language: Language): void {
        if (!this.weapon) return;
        const texts = TEXTS[language];
        this.caption.text = this.weapon.goal ? texts.newSecretWeapon : texts.newWeapon;
        this.nameLabel.text = this.weapon.name[language];
        this.ability.text = describeAbility(this.weapon, texts);
    }

    update(dt: number): void {
        this.tweens.update(dt);
    }

    private addLabel(fontSize: number, y: number, fill: number): Text {
        const label = createLabel('', { fontSize, fill, lineHeight: CARD_VIEW.lineHeight });
        label.anchor.set(0.5);
        label.y = y;
        return this.addChild(label);
    }
}
