import { Container, Rectangle } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { COLORS, DUEL_COLORS, STATS_VIEW } from '../config';
import type { Language } from '../config';
import { createLabel } from '../core/display/Label';
import { TEXTS } from '../texts';
import { createBoard } from './board';

/** The sign on the saloon wall that opens the statistics. */
export class StatsButton extends Container {
    private readonly text = createLabel('', { fontSize: 24, fill: DUEL_COLORS.signal });

    constructor() {
        super();
        const { x, y, width, height } = STATS_VIEW.button;
        this.position.set(x, y);
        this.text.anchor.set(0.5);
        this.addChild(createBoard(width, height, COLORS.brown), this.text);
    }

    show(language: Language): void {
        this.text.text = TEXTS[language].stats.button;
    }

    /** Whether a point, in this container's own space, is on the button. */
    isAt({ x, y }: PointData): boolean {
        const { width, tapHeight } = STATS_VIEW.button;
        return new Rectangle(-width / 2, -tapHeight / 2, width, tapHeight).contains(x, y);
    }
}
