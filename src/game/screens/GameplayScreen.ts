import { Container } from 'pixi.js';
import type { Graphics, Sprite, Text } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { ShotEffects } from '../components/ShotEffects';
import {
    ASSETS,
    COLORS,
    DIFFICULTY,
    DUEL,
    DUEL_COLORS,
    DUEL_VIEW,
    PIXEL,
    SCREEN_CENTER,
    WEAPONS,
} from '../config';
import type { ShotVoice, Weapon } from '../config';
import { createColorBackground, createTextureBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import type { Unsubscribe } from '../core/responsive/layout';
import type { Screen, ScreenContext } from '../core/screens/Screen';
import { Gunfighter } from '../display/Gunfighter';
import { WeaponPicker } from '../display/WeaponPicker';
import { betweenRounds, pressTrigger, tickDuel } from '../logic/duel';
import type { DuelResult, DuelRules, DuelState } from '../logic/duel';
import { cycleWeapon, levelOf, recordOutcome, rulesFor } from '../logic/progress';
import type { Progress } from '../logic/progress';
import { loadProgress, saveProgress } from '../store';

/**
 * One quick-draw round: wait for the signal, shoot first, see the result, go
 * again. The rules live in `logic/duel.ts`; this screen feeds them time and
 * input, and draws whatever state comes back. Wins raise the level and unlock
 * weapons (`logic/progress.ts`); weapons are swapped between rounds.
 */
export class GameplayScreen implements Screen {
    private state: DuelState = { phase: 'ready' };
    private progress: Progress = loadProgress();
    /** Rules of the round being played, or of the next one between rounds. */
    private rules: DuelRules = this.nextRules();
    private audio: ScreenContext['audio'];
    private backdrop: Sprite;
    private haze: Graphics;
    private player: Gunfighter;
    private opponent: Gunfighter;
    private effects: ShotEffects;
    private headline: Text;
    private detail: Text;
    private prompt: Text;
    private status: Text;
    private banner: Text;
    private picker: WeaponPicker;
    private subscriptions: Unsubscribe[] = [];

    init(context: ScreenContext, _params: void): void {
        const { world, ui, assets, audio, input, keyboard, responsive } = context;
        this.audio = audio;

        this.backdrop = createTextureBackground(assets.texture(ASSETS.town), responsive, 1, PIXEL);
        this.haze = createColorBackground(DUEL_COLORS.haze, responsive);
        this.player = new Gunfighter(assets, { ...this.weapon, facing: 1 });
        this.player.position.set(DUEL_VIEW.playerX, DUEL_VIEW.groundY);
        this.opponent = new Gunfighter(assets, { sheet: 'outlaw', facing: -1 });
        this.opponent.position.set(DUEL_VIEW.opponentX, DUEL_VIEW.groundY);

        // Shots shake the scene; the backdrop stays outside it so its edges never show.
        const scene = new Container();
        scene.addChild(this.player, this.opponent);
        world.addChild(this.backdrop, this.haze, scene);
        this.effects = new ShotEffects(scene, context);

        // Kept in the plain sky, above the sun and the shop signs.
        this.headline = createLabel('', { fontSize: 72 });
        this.headline.position.set(SCREEN_CENTER.x, 88);
        this.detail = createLabel('', { fontSize: 32, lineHeight: 48 });
        this.detail.position.set(SCREEN_CENTER.x, 200);
        this.prompt = createLabel('', { fontSize: 24 });
        this.prompt.position.set(SCREEN_CENTER.x, 1002);
        this.status = createLabel('', { fontSize: 24 });
        this.status.position.set(SCREEN_CENTER.x, 28);
        this.banner = createLabel('', { fontSize: 32, fill: DUEL_COLORS.signal });
        this.banner.position.set(SCREEN_CENTER.x, 296);
        for (const label of [this.headline, this.detail, this.prompt, this.status, this.banner]) {
            label.anchor.set(0.5);
            ui.addChild(label);
        }
        this.picker = new WeaponPicker();
        ui.addChild(this.picker);

        // Event timestamps share performance.now()'s clock and mark the press
        // itself, so reaction times aren't rounded up to the next frame.
        this.subscriptions = [
            input.on(({ nativeEvent, global }) => {
                // Pixi's legacy touch fallback carries no timestamp.
                const now = 'timeStamp' in nativeEvent ? nativeEvent.timeStamp : performance.now();
                // Mid-duel the arrows are hidden and every tap is a shot.
                const arrow = this.picker.visible ? this.picker.arrowAt(this.picker.toLocal(global)) : null;
                if (arrow) this.swapWeapon(arrow, now);
                else this.trigger(now);
            }),
            keyboard.onKeyDown('ArrowLeft', (event) => this.swapWeapon(-1, event.timeStamp)),
            keyboard.onKeyDown('ArrowRight', (event) => this.swapWeapon(1, event.timeStamp)),
            keyboard.onKeyDown('Space', (event) => {
                event.preventDefault();
                if (!event.repeat) this.trigger(event.timeStamp);
            }),
        ];

        this.show();
    }

    update(dt: number): void {
        // The rules run on the real clock, so a freeze on a hit can't change a reaction time.
        this.setState(tickDuel(this.state, performance.now()));
        this.effects.step(dt);
    }

    destroy(): void {
        for (const unsubscribe of this.subscriptions) unsubscribe();
        this.subscriptions = [];
    }

    private trigger(now: number): void {
        this.setState(pressTrigger(this.state, now, this.rules));
    }

    private get weapon(): Weapon {
        return WEAPONS.find(({ id }) => id === this.progress.weapon) ?? WEAPONS[0];
    }

    private nextRules(): DuelRules {
        return rulesFor(DUEL, DIFFICULTY, levelOf(this.progress), this.weapon);
    }

    private swapWeapon(direction: 1 | -1, now: number): void {
        if (!betweenRounds(this.state, now, this.rules)) return;
        const next = cycleWeapon(this.progress, WEAPONS, direction);
        if (next === this.progress) return;

        this.setProgress(next);
        this.equip();
        // Hold the new weapon up, unless the last duel left him in a pose that shows it.
        if (this.player.pose === 'idle') this.player.setPose('draw');
    }

    /** Put the weapon in hand on screen. */
    private equip(): void {
        this.player.setSheet({ ...this.weapon, facing: 1 });
    }

    private setProgress(next: Progress): void {
        this.progress = next;
        this.rules = this.nextRules();
        saveProgress(next);
        this.showProgress();
    }

    private showProgress(): void {
        const { wins, bestLevel } = this.progress;
        this.status.text = `LEVEL ${levelOf(this.progress)}  BEST ${bestLevel}  WINS ${wins}`;
        this.picker.show(this.weapon, wins);
    }

    private setState(next: DuelState): void {
        if (next === this.state) return;
        const last = this.state;
        this.state = next;

        // Same phase, new state: an early shot was forgiven.
        if (next.phase === last.phase) this.showSpareShot();
        else this.show();
    }

    /** Redraw for the state just entered. Runs once per phase change, not per frame. */
    private show(): void {
        // The whole town changes on the signal, so it reads without reading.
        this.backdrop.tint = this.state.phase === 'draw' ? DUEL_COLORS.signalTint : 0xffffff;
        // Haze would dull the signal, so it lifts while the signal is up.
        this.haze.alpha = this.state.phase === 'draw' ? 0 : DUEL_VIEW.haze.calm;

        this.picker.visible = this.state.phase === 'ready' || this.state.phase === 'over';
        this.banner.text = '';

        switch (this.state.phase) {
            case 'ready':
                this.showProgress();
                this.setText('QUICK DRAW', 'Wait for the signal,\nthen shoot first.', 'Tap or Space to start');
                break;
            case 'waiting':
                // A weapon just unlocked is drawn from here on, not halfway through the winning shot.
                this.equip();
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

    private showSpareShot(): void {
        this.shoot(this.player, this.opponent, false, this.weapon.voice);
        // If the signal beat the shot to the screen, leave it up: the duel is on.
        if (this.state.phase === 'waiting') this.setText('TOO EARLY!', 'Forgiven. Hold...', '', DUEL_COLORS.danger);
    }

    private showResult({ outcome, reactionMs, opponentMs }: DuelResult): void {
        // Read before the win is counted: these belong to the round just played.
        const { perfectMs } = this.rules;
        const { voice } = this.weapon;
        const fallen = this.progress.streak > 0 ? '\nBack to level 1' : '';
        const { progress, unlocked } = recordOutcome(this.progress, outcome, WEAPONS);
        this.setProgress(progress);

        const you = reactionMs === null ? '' : `You: ${Math.round(reactionMs)} ms\n`;
        const times = `${you}Outlaw: ${Math.round(opponentMs)} ms`;
        const again = 'Tap or Space to duel again';

        switch (outcome) {
            case 'perfect':
            case 'win':
                this.shoot(this.player, this.opponent, true, voice);
                if (outcome === 'perfect') this.setText('PERFECT!', times, again, DUEL_COLORS.signal);
                else this.setText('YOU WIN', `${times}\nPerfect: ${perfectMs} ms or less`, again);
                break;
            case 'lose':
                this.shoot(this.opponent, this.player, true);
                this.setText('TOO SLOW', times + fallen, again, DUEL_COLORS.danger);
                break;
            case 'foul':
                this.shoot(this.player, this.opponent, false, voice);
                this.setText('FOUL!', `You drew too early.${fallen}`, again, DUEL_COLORS.danger);
                break;
        }

        if (unlocked) {
            this.banner.text = `NEW WEAPON: ${unlocked.name}`;
            this.audio.play(SFX.unlock);
        }
    }

    private shoot(shooter: Gunfighter, target: Gunfighter, lands: boolean, voice?: ShotVoice): void {
        const muzzle = { x: shooter.x + shooter.muzzle.x, y: shooter.y + shooter.muzzle.y };
        // A level shot: it lands at the height it left the barrel.
        const impact = { x: target.x, y: muzzle.y };

        shooter.setPose('shoot');
        // The town falls back so the shot stands out, but never while the signal is up.
        if (this.state.phase !== 'draw') this.haze.alpha = DUEL_VIEW.haze.shot;
        this.effects.fire(muzzle, impact, voice);
        if (!lands) return;

        target.setPose('hit');
        this.effects.hit(impact, muzzle);
    }

    private setText(headline: string, detail: string, prompt: string, color: number = COLORS.white): void {
        this.headline.text = headline;
        this.headline.style.fill = color;
        this.detail.text = detail;
        this.prompt.text = prompt;
    }
}
