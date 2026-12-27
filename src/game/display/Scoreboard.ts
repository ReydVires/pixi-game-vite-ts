import { Container } from 'pixi.js';
import { COLORS, SCOREBOARD_VIEW, SCREEN_CENTER } from '../config';
import type { Language } from '../config';
import { createLabel } from '../core/display/Label';
import { levelOf } from '../logic/progress';
import type { Progress } from '../logic/progress';
import { TEXTS } from '../texts';
import { createBoard } from './board';

/** Level, best level and wins along the top edge: a small name above a large number each. */
export class Scoreboard extends Container {
    private readonly cells = [-1, 0, 1].map((column) => {
        const { cellWidth, nameY, valueY } = SCOREBOARD_VIEW;
        const name = createLabel('', { fontSize: 24, fill: COLORS.sand });
        const value = createLabel('', { fontSize: 32, fill: COLORS.white });
        name.position.set(column * cellWidth, nameY);
        value.position.set(column * cellWidth, valueY);
        for (const label of [name, value]) label.anchor.set(0.5);
        return { name, value };
    });

    constructor() {
        super();
        const { y, width, height } = SCOREBOARD_VIEW;
        this.position.set(SCREEN_CENTER.x, y);
        this.addChild(createBoard(width, height, COLORS.darkBrown));
        for (const { name, value } of this.cells) this.addChild(name, value);
    }

    show(progress: Progress, language: Language): void {
        const { level, best, wins } = TEXTS[language];
        const entries = [
            [level, levelOf(progress)],
            [best, progress.bestLevel],
            [wins, progress.wins],
        ] as const;
        entries.forEach(([name, value], index) => {
            this.cells[index].name.text = name;
            this.cells[index].value.text = String(value);
        });
    }
}
