import { Container, Rectangle } from 'pixi.js';
import type { PointData, Text } from 'pixi.js';
import { DUEL_COLORS, PICKER_VIEW, SCREEN_CENTER, WEAPONS } from '../config';
import type { Weapon } from '../config';
import { createLabel } from '../core/display/Label';
import { nextWeapon, ownedWeapons } from '../logic/progress';

/** Shows the weapon in hand, its perk and the next one to earn, with arrows to swap. */
export class WeaponPicker extends Container {
    private readonly nameLabel = this.addLabel(32, PICKER_VIEW.nameY);
    private readonly perkLabel = this.addLabel(24, PICKER_VIEW.perkY);
    private readonly nextLabel = this.addLabel(24, PICKER_VIEW.nextY);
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

    show(weapon: Weapon, wins: number): void {
        const next = nextWeapon(wins, WEAPONS);
        const left = next ? next.winsToUnlock - wins : 0;

        this.nameLabel.text = weapon.name;
        this.perkLabel.text = describePerk(weapon);
        this.nextLabel.text = next ? `Next: ${next.name} in ${left} ${left === 1 ? 'win' : 'wins'}` : '';
        const canSwap = ownedWeapons(wins, WEAPONS).length > 1;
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

/** Written from the numbers, so tuning a weapon can't leave its description behind. */
function describePerk({ opponentDelayMs, perfectBonusMs, spareShots }: Weapon): string {
    const perks: string[] = [];
    if (opponentDelayMs > 0) perks.push(`Opponent +${opponentDelayMs} ms`);
    if (perfectBonusMs > 0) perks.push(`Perfect +${perfectBonusMs} ms`);
    if (spareShots > 0) perks.push(`Forgives ${spareShots} early ${spareShots === 1 ? 'shot' : 'shots'}`);
    return perks.join(', ') || 'No tricks';
}
