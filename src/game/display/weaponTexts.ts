import type { Weapon } from '../config';
import type { Texts } from '../texts';

// Written from the numbers, so tuning a weapon can't leave its description behind.

/** A weapon's perks in one short line, for the picker. */
export function describePerk(weapon: Weapon, texts: Texts): string {
    return perksOf(weapon, texts, texts.opponentDelay, texts.perfectBonus).join(', ') || texts.noPerk;
}

/** The same perks spelled out, one to a line, for a weapon the player has just met. */
export function describeAbility(weapon: Weapon, texts: Texts): string {
    return perksOf(weapon, texts, texts.opponentSlower, texts.perfectEasier).join('\n') || texts.noPerk;
}

function perksOf(
    { opponentDelayMs, perfectBonusMs, spareShots }: Weapon,
    texts: Texts,
    delay: (ms: number) => string,
    bonus: (ms: number) => string,
): string[] {
    const perks: string[] = [];
    if (opponentDelayMs > 0) perks.push(delay(opponentDelayMs));
    if (perfectBonusMs > 0) perks.push(bonus(perfectBonusMs));
    if (spareShots > 0) perks.push(texts.spareShots(spareShots));
    return perks;
}
