import { Container } from 'pixi.js';
import { COLORS, DUEL_COLORS, PROMPT_VIEW, SCREEN_CENTER } from '../config';
import { createLabel } from '../core/display/Label';
import { createBoard } from './board';

/**
 * What to do next, along the bottom edge. On its board it blinks and invites a
 * tap; without one it only tells. The whole screen takes the tap, not just this.
 */
export class PromptButton extends Container {
    private readonly board = createBoard(PROMPT_VIEW.width, PROMPT_VIEW.height, COLORS.blood, COLORS.gold);
    private readonly words = createLabel('', { fontSize: 32 });
    private elapsed = 0;

    constructor() {
        super();
        this.position.set(SCREEN_CENTER.x, PROMPT_VIEW.y);
        this.words.anchor.set(0.5);
        this.addChild(this.board, this.words);
    }

    show(text: string, inviting: boolean): void {
        this.visible = text !== '';
        this.words.text = text;
        this.board.visible = inviting;
        this.elapsed = 0;
        this.light();
    }

    update(dt: number): void {
        if (!this.visible) return;
        this.elapsed += dt;
        this.light();
    }

    private light(): void {
        const dimmed = this.board.visible && Math.floor(this.elapsed / PROMPT_VIEW.blinkMs) % 2 === 1;
        const color = dimmed ? DUEL_COLORS.signal : COLORS.white;
        // Setting a style redraws the text, so only when it changes.
        if (this.words.style.fill !== color) this.words.style.fill = color;
    }
}
