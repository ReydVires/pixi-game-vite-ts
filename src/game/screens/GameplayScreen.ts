import { Container, Graphics } from 'pixi.js';
import type { Text } from 'pixi.js';
import { ShotEffects } from '../components/ShotEffects';
import { COLORS, DUEL, DUEL_COLORS, DUEL_VIEW, SCREEN_CENTER } from '../config';
import { createLabel } from '../core/display/Label';
import type { Rect, Unsubscribe } from '../core/responsive/layout';
import type { ViewportMetrics } from '../core/responsive/Responsive';
import type { Screen, ScreenContext } from '../core/screens/Screen';
import { Gunslinger } from '../display/Gunslinger';
import { pressTrigger, tickDuel } from '../logic/duel';
import type { DuelResult, DuelState } from '../logic/duel';

/**
 * One quick-draw round: wait for the signal, shoot first, see the result, go
 * again. The rules live in `logic/duel.ts`; this screen feeds them time and
 * input, and draws whatever state comes back.
 */
export class GameplayScreen implements Screen {
    private state: DuelState = { phase: 'ready' };
    private bounds: Rect;
    private backdrop: Graphics;
    private player: Gunslinger;
    private opponent: Gunslinger;
    private effects: ShotEffects;
    private headline: Text;
    private detail: Text;
    private prompt: Text;
    private subscriptions: Unsubscribe[] = [];

    init(context: ScreenContext, _params: void): void {
        const { world, ui, input, keyboard, responsive } = context;

        this.bounds = responsive.visibleBounds;
        this.backdrop = new Graphics();
        this.player = new Gunslinger(DUEL_COLORS.player, 1);
        this.player.position.set(DUEL_VIEW.playerX, DUEL_VIEW.groundY);
        this.opponent = new Gunslinger(DUEL_COLORS.opponent, -1);
        this.opponent.position.set(DUEL_VIEW.opponentX, DUEL_VIEW.groundY);

        // Shots shake the scene; the backdrop stays outside it so its edges never show.
        const scene = new Container();
        scene.addChild(this.player, this.opponent);
        world.addChild(this.backdrop, scene);
        this.effects = new ShotEffects(scene, context);

        this.headline = createLabel('', { fontSize: 72 });
        this.headline.position.set(SCREEN_CENTER.x, 210);
        this.detail = createLabel('', { fontSize: 32, lineHeight: 48 });
        this.detail.position.set(SCREEN_CENTER.x, 350);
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

    update(dt: number): void {
        this.setState(tickDuel(this.state, performance.now()));

        // The freeze on a hit holds the gunslingers only. The rules run on the
        // real clock above, so it can never change a reaction time.
        const sceneDt = this.effects.step(dt);
        this.player.update(sceneDt);
        this.opponent.update(sceneDt);
    }

    onResize(viewport: ViewportMetrics): void {
        this.bounds = viewport.visibleBounds;
        this.drawBackdrop();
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
        this.drawBackdrop();

        switch (this.state.phase) {
            case 'ready':
                this.setText('QUICK DRAW', 'Wait for the signal,\nthen shoot first.', 'Tap or Space to start');
                break;
            case 'waiting':
                this.player.reset();
                this.opponent.reset();
                this.setText('Steady...', '', '');
                break;
            case 'draw':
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
                this.shoot(this.player, this.opponent, true);
                if (outcome === 'perfect') this.setText('PERFECT!', times, again, DUEL_COLORS.signal);
                else this.setText('YOU WIN', `${times}\nPerfect: ${DUEL.perfectMs} ms or less`, again);
                break;
            case 'lose':
                this.shoot(this.opponent, this.player, true);
                this.setText('TOO SLOW', times, again, DUEL_COLORS.danger);
                break;
            case 'foul':
                this.shoot(this.player, this.opponent, false);
                this.setText('FOUL!', 'You drew too early.', again, DUEL_COLORS.danger);
                break;
        }
    }

    private shoot(shooter: Gunslinger, target: Gunslinger, lands: boolean): void {
        shooter.shoot();
        this.effects.fire(shooter.muzzle, target.chest);
        if (!lands) return;

        target.fall();
        this.effects.hit(target.chest, shooter.muzzle);
    }

    private setText(headline: string, detail: string, prompt: string, color: number = COLORS.white): void {
        this.headline.text = headline;
        this.headline.style.fill = color;
        this.detail.text = detail;
        this.prompt.text = prompt;
    }

    private drawBackdrop(): void {
        const { x, y, width, height } = this.bounds;
        const { groundY } = DUEL_VIEW;
        // The whole sky changes on the signal, so it reads without reading.
        const sky = this.state.phase === 'draw' ? DUEL_COLORS.skySignal : DUEL_COLORS.sky;
        this.backdrop
            .clear()
            .rect(x, y, width, groundY - y).fill(sky)
            .rect(x, groundY, width, y + height - groundY).fill(DUEL_COLORS.ground);
    }
}
