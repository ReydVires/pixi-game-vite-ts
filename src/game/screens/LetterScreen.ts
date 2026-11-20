import { Container, Graphics } from 'pixi.js';
import type { FederatedPointerEvent, FederatedWheelEvent } from 'pixi.js';
import { SFX } from '../audio/sfx';
import { CELEBRATION, COLORS, GAME_WIDTH, SCREENS, SCREEN_CENTER } from '../config';
import { createLabel } from '../core/display/label';
import { createSceneButton } from '../core/display/sceneButton';
import { FadeCover, tickCover } from '../core/display/FadeCover';
import type { Screen, ScreenContext } from '../core/screens/screen';
import type { Nullable } from '../core/types';
import { WetlandBackdrop } from '../entities/WetlandBackdrop';
import { markLetterOpened } from '../rules/progress';

/** Vertical rhythm, top to bottom. */
const TITLE_Y = 190;
/** The window the letter scrolls inside, in design px. */
const VIEW_TOP = 300;
const VIEW_BOTTOM = 856;
const VIEW_HEIGHT = VIEW_BOTTOM - VIEW_TOP;
/** Width the letter's words wrap to, in design px. */
const BODY_WIDTH = 600;
/** Leading inside a wrapped block, so a multi-line stanza stays readable. */
const BODY_LINE_HEIGHT = 42;
/** Gap after each block of text, and after a blank entry, in design px. */
const BLOCK_GAP = 26;
const BLANK_GAP = 22;
/** The way out, kept clear of the last line. */
const MENU_Y = 900;

/** The scroll cue down the right edge of the window: a dim track, a gold thumb. */
const INDICATOR_X = GAME_WIDTH - 28;
const INDICATOR_WIDTH = 6;
/** Never let the thumb shrink past this, so it stays a handle at long notes. */
const INDICATOR_MIN_THUMB = 48;

/**
 * The birthday letter itself — the present's promise, kept.
 *
 * The celebration ends on a button that says "Read the letter"; this screen is
 * what that button meant. The words live in `CELEBRATION.letter`, so the whole
 * note can be rewritten without touching the layout.
 *
 * The body scrolls: text is clipped to a window between the title and the way
 * out, and dragged up and down (a wheel works too). A long note therefore runs
 * as far as it likes — it never collides with the title or the `Menu` button,
 * and none of its tail is lost off the bottom of the screen. Drag as far as
 * there is text; the offset clamps at both ends on its own.
 *
 * A scroll cue down the right edge says so: the note is not cut off at the
 * fold, there is more of it below. It only appears when the words outrun the
 * window.
 *
 * The letter ends at `Menu`, back to the title screen: it is the last thing in
 * the run, and leaving from here is the natural way out of the game.
 */
export class LetterScreen implements Screen {
    /** Black sheet the screen fades up from on arrival. */
    private cover: Nullable<FadeCover> = null;

    /** The scrolling letter, moved by `scroll`. */
    private body: Nullable<Container> = null;
    /** How far the body is scrolled, in design px, from 0 to `maxScroll`. */
    private scroll = 0;
    private maxScroll = 0;

    /** Scroll cue, drawn only when the note is longer than the window. */
    private thumb: Nullable<Graphics> = null;
    /** Height of the thumb, sized to how much of the note is on screen. */
    private thumbHeight = 0;

    /** Pointer y (screen px) where the current drag began, or null while idle. */
    private dragFrom: Nullable<number> = null;
    /** `scroll` when the drag began, so a drag is absolute rather than incremental. */
    private dragScroll = 0;
    /** Screen px → design px, for turning pointer travel and wheel notches into scroll. */
    private scale = 1;

    init(context: ScreenContext, _params: void): void {
        const { world, ui, screens, responsive, input } = context;
        markLetterOpened();

        // The same night sky as the celebration, minus the fireworks: the letter
        // is meant to be read, and a burst behind the words is only a flicker.
        world.addChild(new WetlandBackdrop(responsive, 'night'));

        const title = createLabel(CELEBRATION.letterTitle, { fontSize: 44, fill: COLORS.star });
        title.anchor.set(0.5);
        title.position.set(SCREEN_CENTER.x, TITLE_Y);
        ui.addChild(title);

        // The body lives in its own container so it can travel as one; the mask
        // (a sibling, in the same space) clips it to the window above the way out.
        const body = new Container();
        body.label = 'letter:body';
        ui.addChild(body);
        this.body = body;

        const letterMask = new Graphics().rect(0, VIEW_TOP, GAME_WIDTH, VIEW_HEIGHT).fill(0xffffff);
        ui.addChild(letterMask);
        body.mask = letterMask;

        // Each entry is its own block: measure it, then advance past it. A
        // wrapped paragraph is therefore as tall as it really is, and a blank
        // entry becomes an actual gap rather than an empty line's worth.
        let contentHeight = 0;
        for (const line of CELEBRATION.letter) {
            if (line === '') {
                contentHeight += BLANK_GAP;
                continue;
            }

            const text = createLabel(line, {
                fontSize: 30,
                lineHeight: BODY_LINE_HEIGHT,
                align: 'center',
                wordWrap: true,
                wordWrapWidth: BODY_WIDTH,
            });
            text.anchor.set(0.5, 0);
            text.position.set(SCREEN_CENTER.x, contentHeight);
            body.addChild(text);

            contentHeight += text.height + BLOCK_GAP;
        }

        this.maxScroll = Math.max(0, contentHeight - VIEW_HEIGHT);
        if (this.maxScroll > 0) this.addIndicator(ui, contentHeight);
        this.setScroll(0);

        const menu = createSceneButton('Menu', () => {
            context.audio.play(SFX.tap);
            void screens.start(SCREENS.MainMenu);
        });
        menu.position.set(SCREEN_CENTER.x, MENU_Y);
        ui.addChild(menu);

        this.cover = new FadeCover(ui, responsive);

        this.scale = responsive.scale;
        input.on(this.onDown);
        world.on('globalpointermove', this.onMove);
        world.on('pointerup', this.onUp);
        world.on('pointerupoutside', this.onUp);
        world.on('wheel', this.onWheel);
    }

    update(dt: number): void {
        this.cover = tickCover(this.cover, dt);
    }

    destroy(): void {
        this.cover = null;
        this.body = null;
        this.thumb = null;
    }

    /** Clamp a wanted scroll to the content, move the body, and track the thumb. */
    private setScroll(next: number): void {
        this.scroll = Math.min(Math.max(next, 0), this.maxScroll);
        if (this.body) this.body.y = VIEW_TOP - this.scroll;
        this.moveThumb();
    }

    /**
     * Draw the scroll cue: a dim track the full height of the window, and a
     * gold thumb the size of the visible share of the note. Without it a long
     * letter just looks like a letter that ends at the fold — nothing says the
     * rest is a drag away.
     */
    private addIndicator(ui: Container, contentHeight: number): void {
        const track = new Graphics()
            .roundRect(INDICATOR_X - INDICATOR_WIDTH / 2, VIEW_TOP, INDICATOR_WIDTH, VIEW_HEIGHT, INDICATOR_WIDTH / 2)
            .fill({ color: COLORS.white, alpha: 0.14 });
        ui.addChild(track);

        this.thumbHeight = Math.max(INDICATOR_MIN_THUMB, VIEW_HEIGHT * (VIEW_HEIGHT / contentHeight));
        this.thumb = new Graphics();
        ui.addChild(this.thumb);
    }

    /** Place the thumb along the track in proportion to how far we have scrolled. */
    private moveThumb(): void {
        const thumb = this.thumb;
        if (!thumb) return;

        const travel = VIEW_HEIGHT - this.thumbHeight;
        const progress = this.maxScroll > 0 ? this.scroll / this.maxScroll : 0;
        thumb
            .clear()
            .roundRect(INDICATOR_X - INDICATOR_WIDTH / 2, VIEW_TOP + travel * progress, INDICATOR_WIDTH, this.thumbHeight, INDICATOR_WIDTH / 2)
            .fill({ color: COLORS.star, alpha: 0.7 });
    }

    /** Grab the letter — the drag is measured from here, so it tracks the finger. */
    private readonly onDown = (event: FederatedPointerEvent): void => {
        this.dragFrom = event.global.y;
        this.dragScroll = this.scroll;
    };

    /**
     * Follow the pointer while a drag is in flight. Global on purpose: the drag
     * keeps working even when the finger wanders over the `Menu` button.
     */
    private readonly onMove = (event: FederatedPointerEvent): void => {
        if (this.dragFrom === null) return;
        const travel = (event.global.y - this.dragFrom) / this.scale;
        this.setScroll(this.dragScroll - travel);
    };

    private readonly onUp = (): void => {
        this.dragFrom = null;
    };

    private readonly onWheel = (event: FederatedWheelEvent): void => {
        this.setScroll(this.scroll + event.deltaY / this.scale);
    };
}
