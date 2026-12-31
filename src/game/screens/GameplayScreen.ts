import { Container } from 'pixi.js';
import type { Graphics, PointData, Sprite, Text } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { CriticalShot } from '../components/CriticalShot';
import { KnockBack } from '../components/KnockBack';
import { ShotEffects } from '../components/ShotEffects';
import { Suspense } from '../components/Suspense';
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
    LANGUAGES,
    PIXEL,
    SCREEN_CENTER,
    SHOT_FEEL,
    STATS_VIEW,
    WEAPONS,
} from '../config';
import type { FakeOutLook, Language, ShotVoice, Weapon } from '../config';
import { createColorBackground, createTextureBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import type { Unsubscribe } from '../core/responsive/layout';
import type { Screen, ScreenContext } from '../core/screens/Screen';
import { Gunfighter } from '../display/Gunfighter';
import type { GunfighterSheet } from '../display/Gunfighter';
import { LanguageSwitch } from '../display/LanguageSwitch';
import { NewWeaponCard } from '../display/NewWeaponCard';
import { NextWeaponPoster } from '../display/NextWeaponPoster';
import { PromptButton } from '../display/PromptButton';
import { Scoreboard } from '../display/Scoreboard';
import { StatsButton } from '../display/StatsButton';
import { StatsDialog } from '../display/StatsDialog';
import { WeaponPicker } from '../display/WeaponPicker';
import { betweenRounds, fakeAt, pressTrigger, tickDuel } from '../logic/duel';
import type { DuelResult, DuelRules, DuelState } from '../logic/duel';
import { cycleWeapon, levelOf, recordOutcome, rulesFor, stageOf, weaponById } from '../logic/progress';
import type { Progress } from '../logic/progress';
import { recordClash, recordResult } from '../logic/stats';
import type { Stats } from '../logic/stats';
import { loadLanguage, loadProgress, loadStats, saveLanguage, saveProgress, saveStats } from '../store';
import { TEXTS } from '../texts';
import type { Texts } from '../texts';

/** Every opponent looks like this until the signal, so a lawman can't be told apart early. */
const STRANGER: GunfighterSheet = { sheet: 'outlaw', facing: -1 };
/** Who the stranger turns out to be when he shows his badge. */
const LAWMAN: GunfighterSheet = { sheet: 'lawman', facing: -1 };

/** What the labels say, in the language they are asked for. Anything left out is blank. */
type Message = (texts: Texts, language: Language) => {
    readonly headline?: string;
    readonly detail?: string;
    readonly prompt?: string;
    readonly banner?: string;
};

/** Where a duelist's bullet leaves the gun, in scene units. */
const muzzleOf = ({ x, y, muzzle }: Gunfighter): PointData => ({ x: x + muzzle.x, y: y + muzzle.y });

/**
 * One quick-draw round: wait for the signal, shoot first, see the result, go
 * again. The rules live in `logic/duel.ts`; this screen feeds them time and
 * input, and draws whatever state comes back. Wins raise the level and unlock
 * weapons (`logic/progress.ts`); weapons and language are swapped between rounds.
 */
export class GameplayScreen implements Screen {
    private state: DuelState = { phase: 'ready' };
    /** The fake-out on screen. */
    private fake: FakeOutLook | null = null;
    /** What is on screen now, kept so it can be said again in another language. */
    private message: Message = () => ({});
    private language: Language = loadLanguage();
    private progress: Progress = loadProgress();
    private stats: Stats = loadStats();
    /** Rules of the round being played, or of the next one between rounds. */
    private rules: DuelRules = this.nextRules();
    private audio: ScreenContext['audio'];
    private responsive: ScreenContext['responsive'];
    private backdrop: Sprite;
    private drift: TownDrift;
    private suspense: Suspense;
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
    private prompt: PromptButton;
    private scoreboard: Scoreboard;
    private banner: Text;
    private mute: Text;
    private picker: WeaponPicker;
    private poster: NextWeaponPoster;
    private newWeapon: NewWeaponCard;
    private languageSwitch: LanguageSwitch;
    private statsButton: StatsButton;
    /** While it is open, only its own controls and the mute key work. */
    private statsDialog: StatsDialog;
    private subscriptions: Unsubscribe[] = [];

    init(context: ScreenContext, _params: void): void {
        const { world, ui, assets, audio, input, keyboard, responsive } = context;
        this.audio = audio;
        this.responsive = responsive;
        this.suspense = new Suspense(audio);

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
        this.statsDialog = new StatsDialog(responsive);
        ui.addChild(this.hud, this.critical.title, this.statsDialog);

        // Kept in the plain sky, above the sun and the shop signs.
        this.headline = createLabel('', { fontSize: 72 });
        this.headline.position.set(SCREEN_CENTER.x, 144);
        // Hangs from its first line, so the gap to the headline is the same for one line or three.
        this.detail = createLabel('', { fontSize: 32, lineHeight: 44 });
        this.detail.anchor.set(0.5, 0);
        this.detail.position.set(SCREEN_CENTER.x, 194);
        this.banner = createLabel('', { fontSize: 32, fill: DUEL_COLORS.signal });
        this.banner.position.set(SCREEN_CENTER.x, 308);
        this.mute = createLabel('', { fontSize: 24 });
        this.mute.anchor.set(1, 0.5);
        // On the jail wall, clear of the scoreboard, which fills the top edge.
        this.mute.position.set(GAME_WIDTH - 16, 520);
        for (const label of [this.headline, this.banner]) label.anchor.set(0.5);
        this.scoreboard = new Scoreboard();
        this.prompt = new PromptButton();
        this.hud.addChild(this.scoreboard, this.headline, this.detail, this.prompt, this.banner, this.mute);
        this.picker = new WeaponPicker();
        this.languageSwitch = new LanguageSwitch();
        this.statsButton = new StatsButton();
        this.poster = new NextWeaponPoster();
        this.newWeapon = new NewWeaponCard();
        this.hud.addChild(this.picker, this.languageSwitch, this.statsButton, this.poster, this.newWeapon);

        // Event timestamps share performance.now()'s clock and mark the press
        // itself, so reaction times aren't rounded up to the next frame.
        this.subscriptions = [
            input.on(({ nativeEvent, global }) => {
                // Pixi's legacy touch fallback carries no timestamp.
                const now = 'timeStamp' in nativeEvent ? nativeEvent.timeStamp : performance.now();
                // Mid-duel the arrows, the language switch and the statistics button are hidden and every tap is a shot.
                const arrow = this.picker.visible ? this.picker.arrowAt(this.picker.toLocal(global)) : null;
                if (arrow) this.swapWeapon(arrow, now);
                else if (this.languageSwitch.visible && this.languageSwitch.isAt(this.languageSwitch.toLocal(global))) {
                    this.swapLanguage(now);
                }
                else if (this.statsButton.visible && this.statsButton.isAt(this.statsButton.toLocal(global))) {
                    this.openStats(now);
                }
                // The reward card covers the middle of the screen: a tap on it puts it away, so it can't start the next round.
                else if (this.newWeapon.visible && this.newWeapon.isAt(this.newWeapon.toLocal(global))) this.dismissCard(now);
                else this.trigger(now);
            }),
            keyboard.onKeyDown('ArrowLeft', (event) => this.swapWeapon(-1, event.timeStamp)),
            keyboard.onKeyDown('ArrowRight', (event) => this.swapWeapon(1, event.timeStamp)),
            keyboard.onKeyDown('KeyL', (event) => {
                if (!event.repeat) this.swapLanguage(event.timeStamp);
            }),
            keyboard.onKeyDown('KeyS', (event) => {
                if (event.repeat) return;
                if (this.statsDialog.visible) this.statsDialog.close();
                else this.openStats(event.timeStamp);
            }),
            keyboard.onKeyDown('Escape', () => this.statsDialog.close()),
            keyboard.onKeyDown('ArrowUp', () => this.statsDialog.scrollBy(-STATS_VIEW.rowHeight)),
            keyboard.onKeyDown('ArrowDown', () => this.statsDialog.scrollBy(STATS_VIEW.rowHeight)),
            keyboard.onKeyDown('Space', (event) => {
                event.preventDefault();
                if (!event.repeat) this.trigger(event.timeStamp);
            }),
            keyboard.onKeyDown('KeyM', (event) => {
                if (!event.repeat) this.toggleMute();
            }),
        ];

        this.setLanguage(this.language);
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
        this.suspense.update(dt);
        this.knockBack.update(live);
        // The black lasts exactly as long as the freeze it covers.
        if (this.effects.frozen) this.critical.update(dt);
        else this.critical.end();
        this.hud.visible = !this.critical.active;
        if (this.hud.visible) {
            this.prompt.update(dt);
            this.newWeapon.update(dt);
        }
        this.statsDialog.update(dt);
    }

    destroy(): void {
        for (const unsubscribe of this.subscriptions) unsubscribe();
        this.subscriptions = [];
        this.suspense.destroy();
    }

    private trigger(now: number): void {
        // Let the finish play: what a tap would skip isn't on screen yet.
        if (this.critical.active || this.statsDialog.visible) return;
        this.setState(pressTrigger(this.state, now, this.rules));
    }

    /** Whether the player may use the menus: between rounds, with nothing covering them. */
    private canChange(now: number): boolean {
        return !this.critical.active && !this.statsDialog.visible && betweenRounds(this.state, now, this.rules);
    }

    private openStats(now: number): void {
        if (this.canChange(now)) this.statsDialog.open(this.progress, this.stats, this.language);
    }

    /** Put the new-weapon card away; the tap after that starts the round. */
    private dismissCard(now: number): void {
        if (this.canChange(now)) this.newWeapon.dismiss();
    }

    private get weapon(): Weapon {
        return weaponById(this.progress.weapon, WEAPONS);
    }

    private toggleMute(): void {
        this.audio.toggleMuted();
        this.showMute();
    }

    private showMute(): void {
        this.mute.text = this.audio.muted ? TEXTS[this.language].muted : '';
    }

    private nextRules(): DuelRules {
        return rulesFor(DUEL, DIFFICULTY, levelOf(this.progress), this.weapon);
    }

    private swapWeapon(direction: 1 | -1, now: number): void {
        if (!this.canChange(now)) return;
        const next = cycleWeapon(this.progress, WEAPONS, direction);
        if (next === this.progress) return;

        this.setProgress(next);
        this.equip();
        // Puts the focus on the weapon; `show()` lifts it when the round starts.
        this.haze.visible = true;
        // Hold the new weapon up, unless the last duel left him in a pose that shows it.
        if (this.player.pose === 'idle') this.player.setPose('draw');
    }

    /** Move on to the next language, between rounds only: mid-duel the words are part of the game. */
    private swapLanguage(now: number): void {
        if (!this.canChange(now)) return;
        const next = LANGUAGES[(LANGUAGES.indexOf(this.language) + 1) % LANGUAGES.length];
        saveLanguage(next);
        this.setLanguage(next);
    }

    private setLanguage(language: Language): void {
        this.language = language;
        // Tells screen readers and the browser's own translator.
        document.documentElement.lang = language;
        this.languageSwitch.show(language);
        this.statsButton.show(language);
        this.critical.setText(TEXTS[language]);
        this.showProgress();
        this.newWeapon.setLanguage(language);
        this.showMute();
        this.showMessage();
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

    private setStats(next: Stats): void {
        this.stats = next;
        saveStats(next);
    }

    private showProgress(): void {
        this.scoreboard.show(this.progress, this.language);
        this.poster.show(this.progress, this.stats, this.language);
        this.picker.show(this.weapon, this.progress, this.language);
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
            if (last.word && this.headline.text === last.word[this.language]) {
                this.say(({ steady }) => ({ headline: steady }));
            }
        }
        if (next) {
            if (next.feint) this.opponent.setPose('feint');
            const { word, caption } = next;
            if (word) this.say((_, language) => ({ headline: word[language] }), DUEL_COLORS.signal);
            // Straight to the label: a noise leaves the other texts up.
            if (caption) this.banner.text = caption[this.language];
            if (next.sound) this.audio.play(SFX[next.sound]);
        }
    }

    /** The hint for a stage's twist, shown while waiting on its first level only. */
    private get hint(): string {
        const level = levelOf(this.progress);
        const stage = stageOf(level, DIFFICULTY.stages);
        return stage?.fromLevel === level ? (stage.hint?.[this.language] ?? '') : '';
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
        this.languageSwitch.visible = this.picker.visible;
        this.statsButton.visible = this.picker.visible;
        this.poster.toggle(this.picker.visible);
        // `showResult` puts it up when the win earned a weapon.
        this.newWeapon.present(null, this.language);

        switch (this.state.phase) {
            case 'ready':
                this.suspense.calm();
                this.showProgress();
                this.say(({ title, howTo, start }) => ({ headline: title, detail: howTo, prompt: start }));
                break;
            case 'waiting':
                this.suspense.build();
                // Always right at the start of the wait, so it says nothing about the signal.
                this.audio.play(this.weapon.voice.ready);
                // Re-equipping keeps the player's currently selected weapon for the next round.
                this.equip();
                this.effects.clear();
                this.knockBack.reset();
                this.player.setPose('idle');
                this.opponent.setSheet(STRANGER);
                this.opponent.setPose('idle');
                if (this.state.round.clashes > 0) {
                    this.say(({ steady, noTricks }) => ({ headline: steady, detail: noTricks }));
                } else {
                    this.say(({ steady }) => ({ headline: steady, detail: this.hint }));
                }
                break;
            case 'draw':
                // Every real signal clicks, whatever the opponent does; no fake-out ever does.
                this.suspense.cut();
                this.audio.play(SFX.click);
                this.player.setPose('draw');
                if (this.state.round.intent === 'shoot') this.opponent.setPose('draw');
                else this.showYield(this.state.round.intent);
                this.say(({ draw }) => ({ headline: draw }), DUEL_COLORS.signal);
                break;
            case 'clash':
                this.showClash(this.state);
                break;
            case 'over':
                this.suspense.calm();
                this.showResult(this.state.result);
                break;
        }
    }

    private showSpareShot(): void {
        this.shoot(this.player, this.opponent, false, this.weapon.voice);
        // If the signal beat the shot to the screen, leave it up: the duel is on.
        if (this.state.phase === 'waiting') {
            // A noise's caption stays up: it may be what drew the shot.
            const banner = this.banner.text;
            this.say(({ tooEarly, forgiven }) => ({ headline: tooEarly, detail: forgiven, banner }), DUEL_COLORS.danger);
        }
    }

    /** Both shot at almost the same time: the bullets meet, and the round is drawn again. */
    private showClash({ round, reactionMs }: Extract<DuelState, { phase: 'clash' }>): void {
        this.setStats(recordClash(this.stats, reactionMs));
        this.player.setPose('shoot');
        this.opponent.setPose('shoot');
        this.say(() => ({}));
        // Pushes the town back, so the bullets and sparks stand out.
        this.haze.visible = true;
        this.effects.clash(muzzleOf(this.player), muzzleOf(this.opponent), this.weapon.voice, () => {
            this.say(
                (texts) => ({
                    headline: texts.clash,
                    detail: formatTimes(texts, reactionMs, round.opponentMs),
                    prompt: texts.clashPrompt,
                }),
                DUEL_COLORS.signal,
            );
        });
    }

    private showResult(result: DuelResult): void {
        const { outcome, reactionMs, opponentMs, perfectMs, intent, fooled } = result;
        // Read before the win is counted: it belongs to the round just played.
        const { voice, critical: canCritical } = this.weapon;
        const fell = this.progress.streak > 0;
        // The statistics go first: they can earn a weapon too.
        this.setStats(recordResult(this.stats, result, canCritical));
        const { progress, unlocked } = recordOutcome(this.progress, outcome, WEAPONS, this.stats);
        this.setProgress(progress);

        /** Show the result as a headline and its detail. */
        const tell = (words: (texts: Texts) => readonly [headline: string, detail: string], color?: number): void =>
            this.say((texts) => {
                const [headline, detail] = words(texts);
                return { headline, detail, prompt: texts.again };
            }, color);
        const times = (texts: Texts): string => formatTimes(texts, reactionMs, opponentMs);
        const fallen = ({ backToStart }: Texts): string => (fell ? `\n${backToStart}` : '');

        switch (outcome) {
            case 'perfect':
                this.shoot(this.player, this.opponent, true, voice, canCritical);
                tell((t) => [t.perfect, times(t)], DUEL_COLORS.signal);
                break;
            case 'win':
                this.shoot(this.player, this.opponent, true, voice);
                // The card of a new weapon needs the room of the last line.
                tell((t) => [t.win, unlocked ? times(t) : `${times(t)}\n${t.perfectLimit(perfectMs)}`]);
                break;
            case 'lose':
                this.shoot(this.opponent, this.player, true);
                tell((t) => [t.lose, times(t) + fallen(t)], DUEL_COLORS.danger);
                break;
            case 'foul':
                this.shoot(this.player, this.opponent, false, voice);
                tell((t) => [t.foul, (fooled ? t.fooled : t.drewEarly) + fallen(t)], DUEL_COLORS.danger);
                break;
            case 'spared':
                this.player.setPose('idle');
                if (intent === 'lawman') tell((t) => [t.sparedLawman, t.sparedLawmanDetail]);
                else tell((t) => [t.sparedOutlaw, t.sparedOutlawDetail]);
                break;
            case 'wronged':
                this.shoot(this.player, this.opponent, true, voice);
                if (intent === 'lawman') {
                    tell((t) => [t.wrongedLawman, t.wrongedLawmanDetail + fallen(t)], DUEL_COLORS.danger);
                } else {
                    tell((t) => [t.wrongedOutlaw, t.wrongedOutlawDetail + fallen(t)], DUEL_COLORS.danger);
                }
                break;
        }

        this.poster.toggle(!unlocked);
        this.newWeapon.present(unlocked, this.language);
        if (unlocked) this.audio.play(SFX.unlock);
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
            else if (voice?.special === 'blaze') this.knockBack.push(SHOT_FEEL.blaze.pushScale);
            return;
        }

        this.knockBack.knockDown(edge);
        this.critical.start(head);
        this.audio.play(SFX.headshot);
    }

    /** Replace everything the labels say. */
    private say(message: Message, color: number = COLORS.white): void {
        this.message = message;
        this.headline.style.fill = color;
        this.showMessage();
    }

    private showMessage(): void {
        const { headline = '', detail = '', prompt = '', banner = '' } = this.message(TEXTS[this.language], this.language);
        this.headline.text = headline;
        this.detail.text = detail;
        // Between rounds a tap goes on; during a clash there is nothing to press.
        this.prompt.show(prompt, this.picker.visible);
        this.banner.text = banner;
    }
}

/** The player's time (when they got a shot off) above the opponent's. */
function formatTimes({ you, opponent }: Texts, reactionMs: number | null, opponentMs: number): string {
    const yours = reactionMs === null ? '' : `${you(Math.round(reactionMs))}\n`;
    return yours + opponent(Math.round(opponentMs));
}
