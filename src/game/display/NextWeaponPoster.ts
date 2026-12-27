import { Container, Graphics } from 'pixi.js';
import type { Text } from 'pixi.js';
import { COLORS, PIXEL, POSTER_VIEW, SCREEN_CENTER, WEAPONS } from '../config';
import type { Language } from '../config';
import { createLabel } from '../core/display/Label';
import { snapPixel } from '../core/display/pixel';
import { nextWeapon } from '../logic/progress';
import { TEXTS } from '../texts';
import { createBoard } from './board';

/** A poster between the shops: the next weapon to earn, and how close it is. */
export class NextWeaponPoster extends Container {
    private readonly bar = new Graphics();
    private readonly caption: Text;
    private readonly nameLabel: Text;
    private readonly count: Text;
    /** Whether there is still a weapon to earn. */
    private wanted = false;

    constructor() {
        super();
        const { y, width, height, captionY, nameY, countY } = POSTER_VIEW;
        this.position.set(SCREEN_CENTER.x, y);
        this.addChild(createBoard(width, height, COLORS.cream, COLORS.darkBrown), this.bar);
        this.caption = this.addLabel(captionY, COLORS.darkBrown);
        this.nameLabel = this.addLabel(nameY, COLORS.red);
        this.count = this.addLabel(countY, COLORS.darkBrown);
    }

    show(wins: number, language: Language): void {
        const texts = TEXTS[language];
        const next = nextWeapon(wins, WEAPONS);
        this.wanted = next !== null;
        if (!next) return;

        this.caption.text = texts.nextWeapon;
        this.nameLabel.text = next.name[language];
        this.count.text = `${texts.wins} ${wins}/${next.winsToUnlock}`;
        this.drawBar(wins / next.winsToUnlock);
    }

    /** Put it up or take it down. It stays down once every weapon is owned. */
    toggle(up: boolean): void {
        this.visible = up && this.wanted;
    }

    private drawBar(share: number): void {
        const { barY, barWidth, barHeight } = POSTER_VIEW;
        const inner = barWidth - PIXEL * 2;
        this.bar
            .clear()
            .rect(-barWidth / 2, barY - barHeight / 2, barWidth, barHeight)
            .fill(COLORS.darkBrown)
            .rect(-inner / 2, barY - barHeight / 2 + PIXEL, snapPixel(inner * share), barHeight - PIXEL * 2)
            .fill(COLORS.orange);
    }

    private addLabel(y: number, fill: number): Text {
        const label = createLabel('', { fontSize: 24, fill, stroke: null });
        label.anchor.set(0.5);
        label.y = y;
        return this.addChild(label);
    }
}
