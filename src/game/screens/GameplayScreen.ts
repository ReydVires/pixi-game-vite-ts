import type { Sprite, Text } from 'pixi.js';
import { ASSETS, COLORS, DUEL, DUEL_COLORS, DUEL_VIEW, PIXEL, SCREEN_CENTER } from '../config';
import { createTextureBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import type { Unsubscribe } from '../core/responsive/layout';
import type { Screen, ScreenContext } from '../core/screens/Screen';
import { Gunfighter } from '../display/Gunfighter';
import { pressTrigger, tickDuel } from '../logic/duel';
import type { DuelResult, DuelState } from '../logic/duel';

/**
 * One quick-draw round: wait for the signal, shoot first, see the result, go
 * again. The rules live in `logic/duel.ts`; this screen feeds them time and
 * input, and draws whatever state comes back.
 */
export class GameplayScreen implements Screen {
    private state: DuelState = { phase: 'ready' };
    private backdrop: Sprite;
    private player: Gunfighter;
    private opponent: Gunfighter;
    private headline: Text;
    private detail: Text;
    private prompt: Text;
    private subscriptions: Unsubscribe[] = [];

    init(context: ScreenContext, _params: void): void {
        const { world, ui, assets, input, keyboard, responsive } = context;

        this.backdrop = createTextureBackground(assets.texture(ASSETS.town), responsive, 1, PIXEL);
        this.player = new Gunfighter(assets, 'gunslinger');
        this.player.position.set(DUEL_VIEW.playerX, DUEL_VIEW.groundY);
        this.opponent = new Gunfighter(assets, 'outlaw');
        this.opponent.position.set(DUEL_VIEW.opponentX, DUEL_VIEW.groundY);
        world.addChild(this.backdrop, this.player, this.opponent);

        // Kept in the plain sky, above the sun and the shop signs.
        this.headline = createLabel('', { fontSize: 72 });
        this.headline.position.set(SCREEN_CENTER.x, 88);
        this.detail = createLabel('', { fontSize: 32, lineHeight: 48 });
        this.detail.position.set(SCREEN_CENTER.x, 200);
        this.prompt = createLabel('', { fontSize: 24 });
        this.prompt.position.set(SCREEN_CENTER.x, 956);
        for (const label of [this.headline, this.detail, this.prompt]) {
            label.anchor.set(0.5);
            ui.addChild(label);
        }

        // Event timestamps share performance.now()'s clock and mark the press
        // itself, so reaction times aren't rounded up to the next frame.
        this.subscriptions = [
            input.on(({ nativeEvent }) => {
                // Pixi's legacy touch fallback carries no timestamp.
                this.trigger('timeStamp' in nativeEvent ? nativeEvent.timeStamp : performance.now());
            }),
            keyboard.onKeyDown('Space', (event) => {
                event.preventDefault();
                if (!event.repeat) this.trigger(event.timeStamp);
            }),
        ];

        this.show();
    }

    update(): void {
        this.setState(tickDuel(this.state, performance.now()));
    }

    destroy(): void {
        for (const unsubscribe of this.subscriptions) unsubscribe();
        this.subscriptions = [];
    }

    private trigger(now: number): void {
        this.setState(pressTrigger(this.state, now, DUEL));
    }

    private setState(next: DuelState): void {
        if (next === this.state) return;
        this.state = next;
        this.show();
    }

    /** Redraw for the state just entered. Runs once per phase change, not per frame. */
    private show(): void {
        // The whole town changes on the signal, so it reads without reading.
        this.backdrop.tint = this.state.phase === 'draw' ? DUEL_COLORS.signalTint : 0xffffff;

        switch (this.state.phase) {
            case 'ready':
                this.setText('QUICK DRAW', 'Wait for the signal,\nthen shoot first.', 'Tap or Space to start');
                break;
            case 'waiting':
                this.player.setPose('idle');
                this.opponent.setPose('idle');
                this.setText('Steady...', '', '');
                break;
            case 'draw':
                this.player.setPose('draw');
                this.opponent.setPose('draw');
                this.setText('DRAW!', '', '', DUEL_COLORS.signal);
                break;
            case 'over':
                this.showResult(this.state.result);
                break;
        }
    }

    private showResult({ outcome, reactionMs, opponentMs }: DuelResult): void {
        const you = reactionMs === null ? '' : `You: ${Math.round(reactionMs)} ms\n`;
        const times = `${you}Outlaw: ${Math.round(opponentMs)} ms`;
        const again = 'Tap or Space to duel again';

        switch (outcome) {
            case 'perfect':
            case 'win':
                this.player.setPose('shoot');
                this.opponent.setPose('hit');
                if (outcome === 'perfect') this.setText('PERFECT!', times, again, DUEL_COLORS.signal);
                else this.setText('YOU WIN', `${times}\nPerfect: ${DUEL.perfectMs} ms or less`, again);
                break;
            case 'lose':
                this.opponent.setPose('shoot');
                this.player.setPose('hit');
                this.setText('TOO SLOW', times, again, DUEL_COLORS.danger);
                break;
            case 'foul':
                this.player.setPose('shoot');
                this.setText('FOUL!', 'You drew too early.', again, DUEL_COLORS.danger);
                break;
        }
    }

    private setText(headline: string, detail: string, prompt: string, color: number = COLORS.white): void {
        this.headline.text = headline;
        this.headline.style.fill = color;
        this.detail.text = detail;
        this.prompt.text = prompt;
    }
}
