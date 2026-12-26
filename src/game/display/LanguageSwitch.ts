import { Container, Rectangle } from 'pixi.js';
import type { PointData } from 'pixi.js';
import { COLORS, DUEL_COLORS, LANGUAGES, LANGUAGE_VIEW } from '../config';
import type { Language } from '../config';
import { createLabel } from '../core/display/Label';

/** Lists every language by its code, with the one in use lit up. */
export class LanguageSwitch extends Container {
    private readonly labels = LANGUAGES.map((language, index) => {
        const label = createLabel(language.toUpperCase(), { fontSize: 32 });
        label.anchor.set(0.5);
        label.x = (index - (LANGUAGES.length - 1) / 2) * LANGUAGE_VIEW.gap;
        this.addChild(label);
        return { language, label };
    });

    constructor() {
        super();
        this.position.set(LANGUAGE_VIEW.x, LANGUAGE_VIEW.y);
    }

    show(current: Language): void {
        for (const { language, label } of this.labels) {
            label.style.fill = language === current ? DUEL_COLORS.signal : COLORS.steel;
        }
    }

    /** Whether a point, in this container's own space, is on the switch. */
    isAt({ x, y }: PointData): boolean {
        const { width, height } = LANGUAGE_VIEW.tap;
        return new Rectangle(-width / 2, -height / 2, width, height).contains(x, y);
    }
}
