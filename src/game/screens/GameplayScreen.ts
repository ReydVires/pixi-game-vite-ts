import { Container } from 'pixi.js';
import type { Graphics, PointData, Sprite, Text } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { CriticalShot } from '../components/CriticalShot';
import { KnockBack } from '../components/KnockBack';
import { ShotEffects } from '../components/ShotEffects';
import { TownDrift } from '../components/TownDrift';
import {
    ASSETS,
    COLORS,
    DIFFICULTY,
    DUEL,
    DUEL_COLORS,
    DUEL_VIEW,
    FAKE_OUTS,
    GAME_WIDTH,
    PIXEL,
    SCREEN_CENTER,
    SHOT_FEEL,
    WEAPONS,
} from '../config';
import type { FakeOutLook, ShotVoice, Weapon } from '../config';
import { createColorBackground, createTextureBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import type { Unsubscribe } from '../core/responsive/layout';
import type { Screen, ScreenContext } from '../core/screens/Screen';
import { Gunfighter } from '../display/Gunfighter';
import type { GunfighterSheet } from '../display/Gunfighter';
import { WeaponPicker } from '../display/WeaponPicker';
import { betweenRounds, fakeAt, pressTrigger, tickDuel } from '../logic/duel';
import type { DuelResult, DuelRules, DuelState } from '../logic/duel';
import { cycleWeapon, levelOf, recordOutcome, rulesFor, stageOf, weaponById } from '../logic/progress';
import type { Progress } from '../logic/progress';
import { loadProgress, saveProgress } from '../store';

/** Every opponent looks like this until the signal, so a lawman can't be told apart early. */
const STRANGER: GunfighterSheet = { sheet: 'outlaw', facing: -1 };
/** Who the stranger turns out to be when he shows his badge. */
const LAWMAN: GunfighterSheet = { sheet: 'lawman', facing: -1 };

/** Where a duelist's bullet leaves the gun, in scene units. */
const muzzleOf = ({ x, y, muzzle }: Gunfighter): PointData => ({ x: x + muzzle.x, y: y + muzzle.y });

/**
 * One quick-draw round: wait for the signal, shoot first, see the result, go
 * again. The rules live in `logic/duel.ts`; this screen feeds them time and
 * input, and draws whatever state comes back. Wins raise the level and unlock
 * weapons (`logic/progress.ts`); weapons are swapped between rounds.
 */
export class GameplayScreen implements Screen {
    private state: DuelState = { phase: 'ready' };
    /** The fake-out on screen. */
    private fake: FakeOutLook | null = null;
    private progress: Progress = loadProgress();
    /** Rules of the round being played, or of the next one between rounds. */
    private rules: DuelRules = this.nextRules();
    private audio: ScreenContext['audio'];
    private responsive: ScreenContext['responsive'];
    private backdrop: Sprite;
    private drift: TownDrift;
    private haze: Graphics;
    private player: Gunfighter;
    private opponent: Gunfighter;
    private effects: ShotEffects;
    private knockBack: KnockBack;
    private critical: CriticalShot;
    /** Every text and button, hidden while a perfect shot has the screen. */
    private hud: Container;
    private headline: Text;
    private detail: Text;
    private prompt: Text;
    private status: Text;
    private banner: Text;
    private mute: Text;
    private picker: WeaponPicker;
    private subscriptions: Unsubscribe[] = [];

    init(context: ScreenContext, _params: void): void {
        const { world, ui, assets, audio, input, keyboard, responsive } = context;
        this.audio = audio;
        this.responsive = responsive;

        this.backdrop = createTextureBackground(assets.texture(ASSETS.town), responsive, 1, PIXEL);
        this.drift = new TownDrift(context);
        this.haze = createColorBackground(DUEL_COLORS.haze, responsive);
        this.haze.alpha = DUEL_VIEW.pickerHaze;
        this.player = new Gunfighter(assets, { ...this.weapon, facing: 1 });
        this.player.position.set(DUEL_VIEW.playerX, DUEL_VIEW.groundY);
        this.opponent = new Gunfighter(assets, STRANGER);
        this.opponent.position.set(DUEL_VIEW.opponentX, DUEL_VIEW.groundY);

        // Shots shake the scene; the backdrop stays outside it so its edges never show.
        const scene = new Container();
        scene.addChild(this.player, this.opponent);
        this.critical = new CriticalShot(responsive);
        world.addChild(this.backdrop, this.drift.view, this.haze, this.critical.cover, scene);
        this.effects = new ShotEffects(scene, context);
        scene.addChild(this.critical.mark);
        this.knockBack = new KnockBack(this.opponent, { onLand: (at) => this.effects.land(at) });

        this.hud = new Container();
        ui.addChild(this.hud, this.critical.title);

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
        this.mute = createLabel('', { fontSize: 24 });
        this.mute.anchor.set(1, 0.5);
        this.mute.position.set(GAME_WIDTH - 24, 28);
        this.mute.text = this.audio.muted ? 'MUTED [M]' : '';
        for (const label of [this.headline, this.detail, this.prompt, this.status, this.banner]) {
            label.anchor.set(0.5);
            this.hud.addChild(label);
        }
        this.hud.addChild(this.mute);
        this.picker = new WeaponPicker();
        this.hud.addChild(this.picker);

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
            keyboard.onKeyDown('KeyM', (event) => {
                if (!event.repeat) this.toggleMute();
            }),
        ];

        this.show();
    }

    update(dt: number): void {
        // The rules run on the real clock, so a freeze on a hit can't change a reaction time.
        const now = performance.now();
        this.setState(tickDuel(this.state, now, this.rules));
        this.setFake(FAKE_OUTS.find(({ id }) => id === fakeAt(this.state, now)?.id) ?? null);
        // The wind blows on through every phase, so it never hints at the signal.
        const live = this.effects.step(dt);
        this.drift.update(live);
        this.knockBack.update(live);
        // The black lasts exactly as long as the freeze it covers.
        if (this.effects.frozen) this.critical.update(dt);
        else this.critical.end();
        this.hud.visible = !this.critical.active;
    }

    destroy(): void {
        for (const unsubscribe of this.subscriptions) unsubscribe();
        this.subscriptions = [];
    }

    private trigger(now: number): void {
        // Let the finish play: what a tap would skip isn't on screen yet.
        if (this.critical.active) return;
        this.setState(pressTrigger(this.state, now, this.rules));
    }

    private get weapon(): Weapon {
        return weaponById(this.progress.weapon, WEAPONS);
    }

    private toggleMute(): void {
        const muted = this.audio.toggleMuted();
        this.mute.text = muted ? 'MUTED [M]' : '';
    }

    private nextRules(): DuelRules {
        return rulesFor(DUEL, DIFFICULTY, levelOf(this.progress), this.weapon);
    }

    private swapWeapon(direction: 1 | -1, now: number): void {
        if (this.critical.active || !betweenRounds(this.state, now, this.rules)) return;
        const next = cycleWeapon(this.progress, WEAPONS, direction);
        if (next === this.progress) return;

        this.setProgress(next);
        this.equip();
        // Puts the focus on the weapon; `show()` lifts it when the round starts.
        this.haze.visible = true;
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

    /** Start or end a fake-out. The town keeps its colors: only the real signal turns it red. */
    private setFake(next: FakeOutLook | null): void {
        const last = this.fake;
        if (next === last) return;
        this.fake = next;

        // Whatever ended the wait has already redrawn everything.
        if (this.state.phase !== 'waiting') return;

        if (last) {
            this.opponent.setPose('idle');
            this.banner.text = '';
            // A forgiven early shot may have replaced the word; leave that up.
            if (last.word && this.headline.text === last.word) this.setText('Steady...', '', '');
        }
        if (next) {
            if (next.feint) this.opponent.setPose('feint');
            if (next.word) this.setText(next.word, '', '', DUEL_COLORS.signal);
            if (next.caption) this.banner.text = next.caption;
            if (next.sound) this.audio.play(SFX[next.sound]);
        }
    }

    /** The hint for a stage's twist, shown while waiting on its first level only. */
    private get hint(): string {
        const level = levelOf(this.progress);
        const stage = stageOf(level, DIFFICULTY.stages);
        return stage?.fromLevel === level ? (stage.hint ?? '') : '';
    }

    /** The opponent gives up, or turns out to be a lawman. Shown on the very frame of the signal. */
    private showYield(intent: 'surrender' | 'lawman'): void {
        if (intent === 'lawman') this.opponent.setSheet(LAWMAN);
        this.opponent.setPose('yield');
        this.audio.play(intent === 'lawman' ? SFX.badge : SFX.gunDrop);
    }

    /** Redraw for the state just entered. Runs once per phase change, not per frame. */
    private show(): void {
        // The whole town changes on the signal, so it reads without reading.
        const tint = this.state.phase === 'draw' ? DUEL_COLORS.signalTint : 0xffffff;
        this.backdrop.tint = tint;
        this.drift.view.tint = tint;
        // The duel itself always plays in the full-color town.
        this.haze.visible = false;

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
                this.effects.clear();
                this.knockBack.reset();
                this.player.setPose('idle');
                this.opponent.setSheet(STRANGER);
                this.opponent.setPose('idle');
                if (this.state.round.clashes > 0) this.setText('Steady...', 'No tricks this time.', '');
                else this.setText('Steady...', this.hint, '');
                break;
            case 'draw':
                this.player.setPose('draw');
                if (this.state.round.intent === 'shoot') this.opponent.setPose('draw');
                else this.showYield(this.state.round.intent);
                this.setText('DRAW!', '', '', DUEL_COLORS.signal);
                break;
            case 'clash':
                this.showClash(this.state);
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

    /** Both shot at almost the same time: the bullets meet, and the round is drawn again. */
    private showClash({ round, reactionMs }: Extract<DuelState, { phase: 'clash' }>): void {
        this.player.setPose('shoot');
        this.opponent.setPose('shoot');
        this.setText('', '', '');
        // Pushes the town back, so the bullets and sparks stand out.
        this.haze.visible = true;
        this.effects.clash(muzzleOf(this.player), muzzleOf(this.opponent), this.weapon.voice, () => {
            const times = formatTimes(reactionMs, round.opponentMs);
            this.setText('CLASH!', times, 'Nobody hit. Get ready!', DUEL_COLORS.signal);
        });
    }

    private showResult({ outcome, reactionMs, opponentMs, perfectMs, intent, fooled }: DuelResult): void {
        // Read before the win is counted: it belongs to the round just played.
        const { voice, critical: canCritical } = this.weapon;
        const fallen = this.progress.streak > 0 ? '\nBack to level 1' : '';
        const { progress, unlocked } = recordOutcome(this.progress, outcome, WEAPONS);
        this.setProgress(progress);

        const times = formatTimes(reactionMs, opponentMs);
        const again = 'Tap or Space to duel again';

        switch (outcome) {
            case 'perfect':
            case 'win':
                this.shoot(this.player, this.opponent, true, voice, outcome === 'perfect' && canCritical);
                if (outcome === 'perfect') this.setText('PERFECT!', times, again, DUEL_COLORS.signal);
                else this.setText('YOU WIN', `${times}\nPerfect: ${perfectMs} ms or less`, again);
                break;
            case 'lose':
                this.shoot(this.opponent, this.player, true);
                this.setText('TOO SLOW', times + fallen, again, DUEL_COLORS.danger);
                break;
            case 'foul':
                this.shoot(this.player, this.opponent, false, voice);
                this.setText(
                    'FOUL!',
                    `${fooled ? 'You fell for a fake.' : 'You drew too early.'}${fallen}`,
                    again,
                    DUEL_COLORS.danger,
                );
                break;
            case 'spared':
                this.player.setPose('idle');
                if (intent === 'lawman') this.setText('GOOD EYE!', 'He was a lawman.\nYou held your fire.', again);
                else this.setText('MERCY!', 'He gave up.\nYou held your fire.', again);
                break;
            case 'wronged':
                this.shoot(this.player, this.opponent, true, voice);
                if (intent === 'lawman') this.setText('OUTLAWED!', `You shot a lawman.${fallen}`, again, DUEL_COLORS.danger);
                else this.setText('DISGRACE!', `He had given up.${fallen}`, again, DUEL_COLORS.danger);
                break;
        }

        if (unlocked) {
            this.banner.text = `NEW WEAPON: ${unlocked.name}`;
            this.audio.play(SFX.unlock);
        }
    }

    /** `critical` is a headshot: the screen goes black and marks it, then the target is knocked down. */
    private shoot(
        shooter: Gunfighter,
        target: Gunfighter,
        lands: boolean,
        voice?: ShotVoice,
        critical = false,
    ): void {
        const { x: left, width } = this.responsive.visibleBounds;
        const edge = left + width;
        const muzzle = muzzleOf(shooter);
        // A level shot: it lands at the height it left the barrel, or flies on past.
        const chest = { x: target.x, y: muzzle.y };

        shooter.setPose('shoot');
        this.effects.fire(muzzle, lands ? chest : { x: edge, y: muzzle.y }, voice);
        if (!lands) return;

        target.setPose(target.pose === 'yield' ? 'shot' : 'hit');
        const head = { x: target.x + target.hitHead.x, y: target.y + target.hitHead.y };
        this.effects.hit(critical ? head : chest, muzzle, voice, critical ? SHOT_FEEL.criticalMs : undefined);
        if (!critical) {
            if (voice?.special === 'push') this.knockBack.push();
            return;
        }

        this.knockBack.knockDown(edge);
        this.critical.start(head);
        this.audio.play(SFX.headshot);
    }

    private setText(headline: string, detail: string, prompt: string, color: number = COLORS.white): void {
        this.headline.text = headline;
        this.headline.style.fill = color;
        this.detail.text = detail;
        this.prompt.text = prompt;
    }
}

/** `You: N ms` (when the player got a shot off) above the opponent's time. */
function formatTimes(reactionMs: number | null, opponentMs: number): string {
    const you = reactionMs === null ? '' : `You: ${Math.round(reactionMs)} ms\n`;
    return `${you}Opponent: ${Math.round(opponentMs)} ms`;
}
