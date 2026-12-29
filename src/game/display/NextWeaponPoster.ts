import { Container, Graphics } from 'pixi.js';
import type { Text } from 'pixi.js';
import { COLORS, PIXEL, POSTER_VIEW, SCREEN_CENTER, WEAPONS } from '../config';
import type { Language } from '../config';
import { createLabel } from '../core/display/Label';
import { snapPixel } from '../core/display/pixel';
import { nextWeapon } from '../logic/progress';
import type { Progress } from '../logic/progress';
import { goalReached } from '../logic/stats';
import type { Stats } from '../logic/stats';
import { TEXTS } from '../texts';
import { createBoard } from './board';

/** Stands in for the name of a secret weapon. */
const UNKNOWN = '???';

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

    show(progress: Progress, stats: Stats, language: Language): void {
        const texts = TEXTS[language];
        const next = nextWeapon(progress, WEAPONS);
        this.wanted = next !== null;
        if (!next) return;

        this.caption.text = texts.nextWeapon;
        const { goal, winsToUnlock } = next;
        if (goal) {
            // Only how close it is: which statistics count is for the player to find out.
            const done = goalReached(goal, progress, stats);
            this.nameLabel.text = UNKNOWN;
            this.count.text = texts.secretCount(done, goal.stats.length);
            this.drawBar(done / goal.stats.length);
            return;
        }
        this.nameLabel.text = next.name[language];
        this.count.text = `${texts.wins} ${progress.wins}/${winsToUnlock}`;
        this.drawBar(progress.wins / winsToUnlock);
    }

    /** Put it up or take it down. It stays down once every weapon is owned. */
    toggle(up: boolean): void {
        this.visible = up && this.wanted;
    }

    private drawBar(share: number): void {
        const { barY, barWidth, barHeight } = POSTER_VIEW;
        const inner = barWidth - PIXEL * 2;
        // Wins can run past the next weapon's threshold while unlocks arrive one per win.
        const fill = Math.min(inner, Math.max(0, snapPixel(inner * Math.min(1, Math.max(0, share)))));
        this.bar
            .clear()
            .rect(-barWidth / 2, barY - barHeight / 2, barWidth, barHeight)
            .fill(COLORS.darkBrown)
            .rect(-inner / 2, barY - barHeight / 2 + PIXEL, fill, barHeight - PIXEL * 2)
            .fill(COLORS.orange);
    }

    private addLabel(y: number, fill: number): Text {
        const label = createLabel('', { fontSize: 24, fill, stroke: null });
        label.anchor.set(0.5);
        label.y = y;
        return this.addChild(label);
    }
}
