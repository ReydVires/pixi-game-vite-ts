import { Container, Graphics } from 'pixi.js';
import type { ColorSource, FederatedPointerEvent, Text } from 'pixi.js';
import { Mark } from '../components/Mark';
import type { MarkKind } from '../components/Mark';
import {
    COLORS,
    GAME_HEIGHT,
    GAME_WIDTH,
    SCREENS,
    SCREEN_CENTER,
    TIC_TAC_TOE_AUTO_MOVE_MS,
    TIC_TAC_TOE_BOARD_SIZE,
    TIC_TAC_TOE_COLS,
    TIC_TAC_TOE_MOVES_PER_TURN,
    TIC_TAC_TOE_ROWS,
    TIC_TAC_TOE_SIM_BUDGET_MS,
    TIC_TAC_TOE_STAGES,
    TIC_TAC_TOE_WIN_LENGTH,
} from '../config';
import { createColorBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import { Entity } from '../core/entities/Entity';
import type { Unsubscribe } from '../core/input/PointerInput';
import { verticalSlack } from '../core/responsive/layout';
import type { ViewportMetrics } from '../core/responsive/Responsive';
import type { Screen, ScreenContext } from '../core/screens/Screen';

const COLS = TIC_TAC_TOE_COLS;
const ROWS = TIC_TAC_TOE_ROWS;
const WIN_LENGTH = TIC_TAC_TOE_WIN_LENGTH;
const STAGE_COUNT = TIC_TAC_TOE_STAGES;
/** Marks each side places before the turn passes. */
const MOVES_PER_TURN = TIC_TAC_TOE_MOVES_PER_TURN;

/** Board geometry, in design units. All of it derives from config. */
const CELL_SIZE = TIC_TAC_TOE_BOARD_SIZE / Math.max(COLS, ROWS);
const BOARD_WIDTH = CELL_SIZE * COLS;
const BOARD_HEIGHT = CELL_SIZE * ROWS;
const BOARD_LEFT = SCREEN_CENTER.x - BOARD_WIDTH / 2;
const BOARD_TOP = SCREEN_CENTER.y - BOARD_HEIGHT / 2;

/** Half-extent of a drawn mark inside a cell. */
const MARK_SIZE = CELL_SIZE * 0.4;
/** Grid stroke and winning-cell highlight, kept proportional to the cell. */
const GRID_LINE_WIDTH = CELL_SIZE * 0.12;
const HIGHLIGHT_INSET = CELL_SIZE * 0.08;
const HIGHLIGHT_CORNER = CELL_SIZE * 0.2;

/** The four axes a line can run along, as (dx, dy) steps. */
const DIRECTIONS: readonly (readonly [number, number])[] = [
    [1, 0],
    [0, 1],
    [1, 1],
    [-1, 1],
];

/** The two sides. X moves first; both are AI-controlled (spectate mode). */
const X_MARK: MarkKind = 'X';
const O_MARK: MarkKind = 'O';

/**
 * Cell states for the typed board, plus helpers to cross between them and
 * `MarkKind`. Storing the board as an `Int8Array` keeps it contiguous and
 * allocation-free — one byte per cell instead of a pointer per cell.
 */
const EMPTY = 0;
const X_CODE = 1;
const O_CODE = 2;
const codeOf = (kind: MarkKind): number => (kind === X_MARK ? X_CODE : O_CODE);
const kindOf = (code: number): MarkKind | null =>
    code === X_CODE ? X_MARK : code === O_CODE ? O_MARK : null;

/** Delay between automatic moves, so the simulation stays watchable. */
const AUTO_MOVE_MS = TIC_TAC_TOE_AUTO_MOVE_MS;
/** Horizontal drag (in screen pixels) that flips to the neighbouring stage. */
const SWIPE_THRESHOLD = 60;
/** Feeding a settled mark this dt snaps it to full size instead of popping in. */
const SETTLE_MS = 1000;

/** Carousel row layout: the ◀/▶ button size, row y, and gap to the stage label. */
const CAROUSEL_BUTTON_WIDTH = 84;
const CAROUSEL_Y = 62;
const CAROUSEL_GAP = 16;
/**
 * Minimum half-width reserved for the stage label. The offset below grows with
 * the label text (`Stage 1000 / 1000`), but never shrinks below this floor, so a
 * short label (`Stage 1 / 1`) can't pull the ◀/▶ buttons in on top of it.
 */
const CAROUSEL_MIN_LABEL_HALF = 120;

/**
 * HUD and button rows as laid out at the design aspect (no letterbox slack).
 * `layout()` slides the HUD up and the buttons down by the vertical slack, so
 * the chrome spreads into the margins on tall viewports instead of staying
 * compacted inside the design area.
 */
const HUD_BASE_Y = BOARD_TOP - 180;
const BUTTONS_BASE_Y = BOARD_TOP + BOARD_HEIGHT + 40;
/** Vertical gap between the primary buttons row and the "Next playing" pill. */
const NEXT_BUTTON_GAP = 72;
/** FPS readout, pinned to the top-right of the visible area (right-anchored). */
const FPS_POSITION = { x: GAME_WIDTH - 20, y: 16 };

/** The colour a mark kind is drawn in. */
const colorOf = (kind: MarkKind): ColorSource => (kind === X_MARK ? COLORS.xMark : COLORS.oMark);
const opponentOf = (kind: MarkKind): MarkKind => (kind === X_MARK ? O_MARK : X_MARK);

/**
 * Weights on a side's own line (`ATTACK_WEIGHT`) vs. blocking the opponent's
 * (`DEFENSE_WEIGHT`). Attack is weighted well above defence (>1 vs. <1) so a
 * side *out-races* a mirror-blocking opponent instead of the two cancelling
 * forever — with a 10-in-a-row target, perfectly balanced defence never ends.
 */
const ATTACK_WEIGHT = 1.1;
const DEFENSE_WEIGHT = 0.3;
/**
 * Score at or above which a move is a win (or blocks one) and is taken as the
 * single best move. Sits between the near-win tier (`1e9 * openEnds`) and the
 * completed-line tier (`1e15`), so a real win is never passed over.
 */
const WIN_TIER = 1e12;
/**
 * How many of the best moves to choose between at random. Deterministic play
 * would make every stage play the exact same match, so ties in the top few are
 * broken randomly for variety — the move is still always near-optimal.
 */
const TOP_CHOICES = 3;

/**
 * Value of a run of `length` (including the cell under test) with `openEnds`
 * open ends. The tiers keep the AI unambiguous: a completed line always beats a
 * threat, which always beats merely building. A blocked-both-ends run is dead.
 */
function patternScore(length: number, openEnds: number): number {
    if (length >= WIN_LENGTH) return 1e15;
    if (openEnds === 0) return 0;
    if (length >= WIN_LENGTH - 1) return 1e9 * openEnds;
    return length * length * openEnds;
}

/**
 * One self-playing board: pure state, rules and AI with no rendering.
 *
 * The board is a `COLS × ROWS` grid (default 100×100) needing `WIN_LENGTH` marks
 * in a row, with each side placing `MOVES_PER_TURN` marks per turn. It is
 * deliberately display-free so several can run side by side and be watched one
 * at a time.
 */
class BoardSim {
    /** Cell contents as typed codes (`EMPTY` / `X_CODE` / `O_CODE`). */
    readonly board = new Int8Array(ROWS * COLS);
    /** Indices of played cells, in play order. */
    readonly moves: number[] = [];

    filled = 0;
    elapsedMs = 0;
    turn: MarkKind = X_MARK;
    finished = false;
    winner: MarkKind | null = null;
    winLine: number[] | null = null;

    /**
     * Empty cells worth scoring, kept up to date as marks land instead of being
     * rescanned from the whole board every move. A cell enters when a mark appears
     * within `WIN_LENGTH - 1` of it and leaves when it is played, so the AI only
     * ever looks at the frontier — O(cells near the last move) per move rather
     * than O(marks played × radius²).
     */
    private readonly candidates = new Set<number>();
    /** Reused scratch buffers for the top-`TOP_CHOICES` scan (no per-move allocation). */
    private readonly bestIndex = new Int32Array(TOP_CHOICES);
    private readonly bestScore = new Float64Array(TOP_CHOICES);

    private readonly startDelayMs: number;
    private moveCountdown: number;
    /** Moves the current side has already played this turn. */
    private movesThisTurn = 0;

    /**
     * @param startDelayMs Delay before this board's first move, in milliseconds.
     *   The screen passes a different value per board so the boards' moves are
     *   spread across frames. Without it every board shares one countdown and
     *   they all move on the same tick, so the whole simulation lands in a single
     *   frame every `AUTO_MOVE_MS` — a periodic hitch that grows with the count.
     */
    constructor(startDelayMs = 0) {
        this.startDelayMs = startDelayMs;
        this.moveCountdown = startDelayMs;
    }

    /**
     * Advance this board's clock by `dt`. Cheap, and called for every board every
     * frame so a board's elapsed time tracks wall-clock even when its *moves* are
     * deferred by the screen's per-frame budget.
     */
    advance(dt: number): void {
        if (this.finished) return;
        this.elapsedMs += dt;
        this.moveCountdown -= dt;
    }

    /** True while this board is mid-game and its clock has run out for a move. */
    get due(): boolean {
        return !this.finished && this.moveCountdown <= 0;
    }

    /** Play one move for the side to move, then reschedule. Only call while `due`. */
    step(): void {
        this.play(this.turn);
    }

    /** The mark at `index`, or null when the cell is empty. For the renderer. */
    kindAt(index: number): MarkKind | null {
        return kindOf(this.board[index]);
    }

    /** Wipe the board back to a fresh game. */
    reset(): void {
        this.board.fill(EMPTY);
        this.moves.length = 0;
        this.candidates.clear();
        this.filled = 0;
        this.elapsedMs = 0;
        this.turn = X_MARK;
        this.finished = false;
        this.winner = null;
        this.winLine = null;
        this.moveCountdown = this.startDelayMs;
        this.movesThisTurn = 0;
    }

    /** Play the best move for `kind` and settle the outcome. */
    private play(kind: MarkKind): void {
        const index = this.chooseMove(kind);
        if (index === null) {
            this.finished = true;
            return;
        }

        const code = codeOf(kind);
        this.board[index] = code;
        this.moves.push(index);
        this.filled++;
        // The cell just played leaves the frontier, and its neighbourhood joins it.
        this.candidates.delete(index);
        this.addCandidates(index);

        const line = this.runThrough(index, code);
        if (line) {
            this.finished = true;
            this.winner = kind;
            this.winLine = line;
            return;
        }

        if (this.filled >= this.board.length) {
            this.finished = true;
            return;
        }

        // Each side places `MOVES_PER_TURN` marks before the turn passes.
        this.movesThisTurn++;
        if (this.movesThisTurn >= MOVES_PER_TURN) {
            this.movesThisTurn = 0;
            this.turn = opponentOf(kind);
        }
        this.moveCountdown = AUTO_MOVE_MS;
    }

    /**
     * Pick a move for `me`: complete a line if possible, otherwise block the
     * opponent's, otherwise extend the strongest partial line of either side.
     * Attack is weighted above defence, so `me` races to its own line rather than
     * mirror-blocking forever.
     *
     * The scan keeps the best `TOP_CHOICES` moves in reused buffers, so choosing a
     * move allocates nothing.
     */
    private chooseMove(me: MarkKind): number | null {
        if (this.filled === 0) {
            const centre = Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2);
            return this.board[centre] === EMPTY ? centre : this.firstEmpty();
        }
        if (this.candidates.size === 0) return this.firstEmpty();

        const myCode = codeOf(me);
        const foeCode = codeOf(opponentOf(me));
        let top = 0;

        for (const index of this.candidates) {
            const score =
                this.lineScore(index, myCode) * ATTACK_WEIGHT +
                this.lineScore(index, foeCode) * DEFENSE_WEIGHT;

            // Insertion-sort the score into the descending top list.
            if (top === TOP_CHOICES && score <= this.bestScore[TOP_CHOICES - 1]) continue;
            let slot = top < TOP_CHOICES ? top++ : TOP_CHOICES - 1;
            for (; slot > 0 && this.bestScore[slot - 1] < score; slot--) {
                this.bestScore[slot] = this.bestScore[slot - 1];
                this.bestIndex[slot] = this.bestIndex[slot - 1];
            }
            this.bestScore[slot] = score;
            this.bestIndex[slot] = index;
        }

        if (top === 0) return this.firstEmpty();
        // A win is always taken; otherwise pick at random among the best few so
        // the stages don't all play the identical deterministic match.
        if (this.bestScore[0] >= WIN_TIER) return this.bestIndex[0];
        return this.bestIndex[Math.floor(Math.random() * top)];
    }

    /** How valuable it is for code `code` to occupy `index`, summed over four axes. */
    private lineScore(index: number, code: number): number {
        const col = index % COLS;
        const row = (index / COLS) | 0;

        let total = 0;
        for (let d = 0; d < DIRECTIONS.length; d++) {
            const dc = DIRECTIONS[d][0];
            const dr = DIRECTIONS[d][1];
            const before = this.countRun(col, row, -dc, -dr, code);
            const after = this.countRun(col, row, dc, dr, code);
            const openEnds =
                (this.isEmptyAt(col - dc * (before + 1), row - dr * (before + 1)) ? 1 : 0) +
                (this.isEmptyAt(col + dc * (after + 1), row + dr * (after + 1)) ? 1 : 0);
            total += patternScore(before + 1 + after, openEnds);
        }
        return total;
    }

    /** True when (col,row) is on the board and unoccupied. */
    private isEmptyAt(col: number, row: number): boolean {
        return (
            col >= 0 && col < COLS && row >= 0 && row < ROWS && this.board[row * COLS + col] === EMPTY
        );
    }

    /** Add every empty cell within `WIN_LENGTH - 1` of `index` to the frontier. */
    private addCandidates(index: number): void {
        const col = index % COLS;
        const row = (index / COLS) | 0;
        const radius = WIN_LENGTH - 1;

        const rowStart = Math.max(0, row - radius);
        const rowEnd = Math.min(ROWS - 1, row + radius);
        const colStart = Math.max(0, col - radius);
        const colEnd = Math.min(COLS - 1, col + radius);

        for (let r = rowStart; r <= rowEnd; r++) {
            const base = r * COLS;
            for (let c = colStart; c <= colEnd; c++) {
                const i = base + c;
                if (this.board[i] === EMPTY) this.candidates.add(i);
            }
        }
    }

    /** How many `code` marks sit in a row from (col,row) in one direction. */
    private countRun(col: number, row: number, dc: number, dr: number, code: number): number {
        let count = 0;
        let c = col + dc;
        let r = row + dr;
        while (c >= 0 && c < COLS && r >= 0 && r < ROWS && this.board[r * COLS + c] === code) {
            count++;
            c += dc;
            r += dr;
        }
        return count;
    }

    private firstEmpty(): number | null {
        const board = this.board;
        for (let i = 0; i < board.length; i++) {
            if (board[i] === EMPTY) return i;
        }
        return null;
    }

    /** The full run through `index` when it reaches `WIN_LENGTH`, else null. */
    private runThrough(index: number, code: number): number[] | null {
        const col = index % COLS;
        const row = (index / COLS) | 0;

        for (const [dc, dr] of DIRECTIONS) {
            const cells: number[] = [index];

            for (let s = 1; ; s++) {
                const c = col - dc * s;
                const r = row - dr * s;
                if (c < 0 || c >= COLS || r < 0 || r >= ROWS || this.board[r * COLS + c] !== code) break;
                cells.unshift(r * COLS + c);
            }
            for (let s = 1; ; s++) {
                const c = col + dc * s;
                const r = row + dr * s;
                if (c < 0 || c >= COLS || r < 0 || r >= ROWS || this.board[r * COLS + c] !== code) break;
                cells.push(r * COLS + c);
            }

            if (cells.length >= WIN_LENGTH) return cells;
        }
        return null;
    }
}

/**
 * Tic-tac-toe — the template's game screen.
 *
 * Several `BoardSim`s self-play in parallel; a carousel (buttons, ←/→ keys or a
 * horizontal swipe) switches which one is shown. Because a large grid would mean
 * thousands of display objects, only the **active** board is rendered: the grid
 * is a single `Graphics`, and the active board's played cells are instantiated
 * from its move list. Switching stage rebuilds those marks; they snap to size
 * rather than popping in, so a spectated board appears fully played.
 */
export class TicTacToeScreen implements Screen {
    /**
     * One simulator per stage, each given a different first-move delay so the
     * boards' moves are staggered across frames rather than all landing on the
     * same tick (see `BoardSim`'s constructor).
     */
    private readonly boards: BoardSim[] = Array.from(
        { length: STAGE_COUNT },
        (_, i) => new BoardSim((AUTO_MOVE_MS * (i + 1)) / STAGE_COUNT),
    );
    private activeStage = 0;
    /** Next board for the per-frame budget loop to visit (round-robin fairness). */
    private simCursor = 0;

    /** Live mark entities for the active board, in creation order. */
    private marks: Entity[] = [];
    /** How many of the active board's moves are already instantiated. */
    private rendered = 0;

    private unsubscribes: Unsubscribe[] = [];
    private swipeStartX: number | null = null;

    private app: ScreenContext['app'] | null = null;
    private fpsLabel: Text | null = null;
    private statusLabel: Text | null = null;
    private statsLabel: Text | null = null;
    private stageLabel: Text | null = null;
    private prevButton: Container | null = null;
    private nextButton: Container | null = null;
    private winHighlight: Graphics | null = null;
    private boardSurface: Graphics | null = null;
    private marksLayer: Container | null = null;
    private hud: Container | null = null;
    private restartButton: Container | null = null;
    private menuButton: Container | null = null;
    private nextPlayingButton: Container | null = null;

    init(context: ScreenContext, _params: void): void {
        const { app, world, ui, screens, responsive, input, keyboard } = context;
        this.app = app;

        world.addChild(createColorBackground(COLORS.board, responsive));

        this.boardSurface = this.createGrid();
        world.addChild(this.boardSurface);

        // HUD: a vertical column — title, carousel, stats, status — above the board.
        // `layout()` slides it into the top letterbox margin on tall viewports.
        const hud = new Container();
        hud.position.set(SCREEN_CENTER.x, HUD_BASE_Y);
        ui.addChild(hud);
        this.hud = hud;

        const title = createLabel('Tic Tac Toe', { fontSize: 44 });
        title.anchor.set(0.5);
        title.y = 16;
        hud.addChild(title);

        // Carousel row: ◀  Stage i / n  ▶ — the buttons sit outside the label,
        // repositioned in `layoutCarousel()` so a wide label never overlaps them.
        this.prevButton = this.createButton('◀', 0, CAROUSEL_Y, () => this.prevStage(), CAROUSEL_BUTTON_WIDTH);
        this.nextButton = this.createButton('▶', 0, CAROUSEL_Y, () => this.nextStage(), CAROUSEL_BUTTON_WIDTH);
        hud.addChild(this.prevButton, this.nextButton);

        this.stageLabel = createLabel('', { fontSize: 24, fill: COLORS.white });
        this.stageLabel.anchor.set(0.5);
        this.stageLabel.y = CAROUSEL_Y;
        hud.addChild(this.stageLabel);

        this.statsLabel = createLabel('', { fontSize: 24, fill: COLORS.white });
        this.statsLabel.anchor.set(0.5);
        this.statsLabel.y = 112;
        hud.addChild(this.statsLabel);

        this.statusLabel = createLabel('', { fontSize: 28, fill: COLORS.xMark });
        this.statusLabel.anchor.set(0.5);
        this.statusLabel.y = 156;
        hud.addChild(this.statusLabel);

        // FPS readout, pinned to the top-right of the visible area.
        this.fpsLabel = createLabel('', { fontSize: 20, fill: COLORS.white });
        this.fpsLabel.anchor.set(1, 0);
        this.fpsLabel.position.set(FPS_POSITION.x, FPS_POSITION.y);
        ui.addChild(this.fpsLabel);

        // Marks sit above the grid; the highlight and buttons above the marks.
        this.marksLayer = new Container();
        ui.addChild(this.marksLayer);

        this.winHighlight = new Graphics();
        ui.addChild(this.winHighlight);

        this.restartButton = this.createButton('Restart', SCREEN_CENTER.x - 120, BUTTONS_BASE_Y, () =>
            this.restart(),
        );
        this.menuButton = this.createButton('Menu', SCREEN_CENTER.x + 120, BUTTONS_BASE_Y, () => {
            void screens.start(SCREENS.MainMenu);
        });
        // Jump straight to the next stage that is still playing.
        this.nextPlayingButton = this.createButton(
            'Next playing',
            SCREEN_CENTER.x,
            BUTTONS_BASE_Y + NEXT_BUTTON_GAP,
            () => this.nextPlaying(),
        );
        ui.addChild(this.restartButton, this.menuButton, this.nextPlayingButton);

        // Spread the chrome into the letterbox margins for the current viewport.
        this.layout(responsive.viewport);

        // Input: a horizontal drag or the arrow keys moves between stages.
        this.unsubscribes.push(
            input.on((event) => {
                this.swipeStartX = event.global.x;
            }),
            input.onMove((event) => this.handleSwipe(event)),
            keyboard.onKeyDown('ArrowLeft', () => this.prevStage()),
            keyboard.onKeyDown('ArrowRight', () => this.nextStage()),
        );

        this.showActiveBoard();
    }

    update(dt: number): void {
        for (const entity of this.marks) {
            entity.update(dt);
        }

        // Advance every board's clock, then spend a slice of the frame on the
        // moves that are due — walking the boards round-robin so none starves.
        // Moves that don't fit in the budget wait for the next frame, so a large
        // stage count slows the boards down instead of the frame rate.
        for (const board of this.boards) board.advance(dt);

        const started = performance.now();
        let visited = this.boards.length;
        let moved = false;
        while (visited-- > 0) {
            const board = this.boards[this.simCursor];
            this.simCursor = (this.simCursor + 1) % this.boards.length;
            if (!board.due) continue;

            board.step();
            moved = true;
            if (performance.now() - started >= TIC_TAC_TOE_SIM_BUDGET_MS) break;
        }

        if (moved) {
            this.renderNewMarks(true);
            this.redrawHighlight();
        }
        this.updateHud();
    }

    onResize(viewport: ViewportMetrics): void {
        this.layout(viewport);
    }

    destroy(): void {
        for (const stop of this.unsubscribes) stop();
        this.unsubscribes = [];
        this.swipeStartX = null;
        this.marks = [];

        this.app = null;
        this.fpsLabel = null;
        this.statusLabel = null;
        this.statsLabel = null;
        this.stageLabel = null;
        this.prevButton = null;
        this.nextButton = null;
        this.winHighlight = null;
        this.boardSurface = null;
        this.marksLayer = null;
        this.hud = null;
        this.restartButton = null;
        this.menuButton = null;
        this.nextPlayingButton = null;
    }

    /** Show the active board from scratch: clear the marks and rebuild them. */
    private showActiveBoard(): void {
        this.clearMarks();
        this.winHighlight?.clear();
        this.renderNewMarks(false);
        this.redrawHighlight();
        this.updateHud();
    }

    private prevStage(): void {
        this.setStage(this.activeStage - 1);
    }

    private nextStage(): void {
        this.setStage(this.activeStage + 1);
    }

    /**
     * Jump to the next stage still in play, searching forward and wrapping. When
     * no board is left playing, fall back to the stage that got the furthest
     * (most moves played), so the button always does something useful.
     */
    private nextPlaying(): void {
        const count = this.boards.length;
        for (let step = 1; step < count; step++) {
            const index = (this.activeStage + step) % count;
            if (!this.boards[index].finished) {
                this.setStage(index);
                return;
            }
        }

        // Every board has finished — go to the one with the most moves played.
        let best = 0;
        for (let i = 1; i < count; i++) {
            if (this.boards[i].filled > this.boards[best].filled) best = i;
        }
        if (best !== this.activeStage) this.setStage(best);
    }

    /** Switch to a stage, wrapping around the ends of the carousel. */
    private setStage(index: number): void {
        const count = this.boards.length;
        this.activeStage = ((index % count) + count) % count;
        this.showActiveBoard();
    }

    /** A drag past the threshold moves one stage in the dragged direction. */
    private handleSwipe(event: FederatedPointerEvent): void {
        if (this.swipeStartX === null) return;

        const dx = event.global.x - this.swipeStartX;
        if (Math.abs(dx) < SWIPE_THRESHOLD) return;

        if (dx < 0) this.nextStage();
        else this.prevStage();
        this.swipeStartX = null;
    }

    private restart(): void {
        for (const board of this.boards) board.reset();
        this.showActiveBoard();
    }

    /** Drop the active board's mark entities (owned by `marksLayer`). */
    private clearMarks(): void {
        if (this.marksLayer) {
            for (const child of this.marksLayer.removeChildren()) {
                child.destroy({ children: true });
            }
        }
        this.marks = [];
        this.rendered = 0;
    }

    /** Instantiate any of the active board's not-yet-drawn moves. */
    private renderNewMarks(animate: boolean): void {
        const board = this.boards[this.activeStage];

        while (this.rendered < board.moves.length) {
            const index = board.moves[this.rendered++];
            const kind = board.kindAt(index);
            if (!kind) continue;

            const col = index % COLS;
            const row = Math.floor(index / COLS);

            const entity = new Entity();
            entity.position.set(
                BOARD_LEFT + (col + 0.5) * CELL_SIZE,
                BOARD_TOP + (row + 0.5) * CELL_SIZE,
            );

            const mark = entity.addComponent(new Mark(kind, MARK_SIZE, colorOf(kind)));
            entity.addChild(mark.view);

            // Rebuilt marks skip the pop animation; fresh ones play it.
            if (!animate) entity.update(SETTLE_MS);

            this.marksLayer?.addChild(entity);
            this.marks.push(entity);
        }
    }

    /** Refresh the HUD from the active board. */
    private updateHud(): void {
        const board = this.boards[this.activeStage];

        if (this.fpsLabel && this.app) {
            this.fpsLabel.text = `${Math.round(this.app.ticker.FPS)} FPS`;
        }
        if (this.stageLabel) {
            this.stageLabel.text = `Stage ${this.activeStage + 1} / ${this.boards.length}`;
            this.layoutCarousel();
        }
        if (this.statsLabel) {
            this.statsLabel.text = `Moves ${board.filled} · Time ${(board.elapsedMs / 1000).toFixed(1)}s`;
        }
        if (!this.statusLabel) return;

        if (board.finished) {
            this.statusLabel.text = board.winner ? `${board.winner} wins!` : "It's a draw";
            this.statusLabel.style.fill = board.winner ? colorOf(board.winner) : COLORS.white;
        } else {
            this.statusLabel.text = `${board.turn} playing…`;
            this.statusLabel.style.fill = colorOf(board.turn);
        }
    }

    /**
     * Spread the chrome over the visible area: on tall viewports the HUD column
     * slides up and the buttons slide down into the letterbox margins, keeping
     * each element's distance to its screen edge constant (see `verticalSlack`).
     */
    private layout(viewport: ViewportMetrics): void {
        const slack = verticalSlack(viewport.visible, GAME_HEIGHT);

        if (this.hud) this.hud.y = HUD_BASE_Y - slack;
        if (this.fpsLabel) this.fpsLabel.y = FPS_POSITION.y - slack;

        if (this.restartButton) this.restartButton.y = BUTTONS_BASE_Y + slack;
        if (this.menuButton) this.menuButton.y = BUTTONS_BASE_Y + slack;
        if (this.nextPlayingButton) this.nextPlayingButton.y = BUTTONS_BASE_Y + NEXT_BUTTON_GAP + slack;
    }

    /**
     * Park the ◀/▶ buttons just outside the stage label. The label width grows
     * with the stage count (`Stage 1000 / 1000`), so the offset is measured from
     * it rather than fixed — otherwise the text runs under the buttons. But a
     * short label must not squash the row, so the label's half-width is floored
     * at `CAROUSEL_MIN_LABEL_HALF`.
     */
    private layoutCarousel(): void {
        if (!this.stageLabel || !this.prevButton || !this.nextButton) return;

        const halfLabel = Math.max(this.stageLabel.width / 2, CAROUSEL_MIN_LABEL_HALF);
        const offset = halfLabel + CAROUSEL_GAP + CAROUSEL_BUTTON_WIDTH / 2;
        this.prevButton.x = -offset;
        this.nextButton.x = offset;
    }

    /** Draw the whole grid (frame + every inner line) as one geometry. */
    private createGrid(): Graphics {
        const grid = new Graphics();

        for (let col = 0; col <= COLS; col++) {
            const x = BOARD_LEFT + col * CELL_SIZE;
            grid.moveTo(x, BOARD_TOP).lineTo(x, BOARD_TOP + BOARD_HEIGHT);
        }
        for (let row = 0; row <= ROWS; row++) {
            const y = BOARD_TOP + row * CELL_SIZE;
            grid.moveTo(BOARD_LEFT, y).lineTo(BOARD_LEFT + BOARD_WIDTH, y);
        }
        grid.stroke({ width: GRID_LINE_WIDTH, color: COLORS.boardLine });

        return grid;
    }

    /** Tint the winning run. Drawn above the marks at low alpha. */
    private redrawHighlight(): void {
        if (!this.winHighlight) return;

        this.winHighlight.clear();
        const line = this.boards[this.activeStage].winLine;
        if (!line) return;

        for (const index of line) {
            const col = index % COLS;
            const row = Math.floor(index / COLS);
            const x = BOARD_LEFT + col * CELL_SIZE;
            const y = BOARD_TOP + row * CELL_SIZE;
            this.winHighlight
                .roundRect(
                    x + HIGHLIGHT_INSET,
                    y + HIGHLIGHT_INSET,
                    CELL_SIZE - HIGHLIGHT_INSET * 2,
                    CELL_SIZE - HIGHLIGHT_INSET * 2,
                    HIGHLIGHT_CORNER,
                )
                .fill({ color: COLORS.win, alpha: 0.5 });
        }
    }

    /** A small tappable button, matching the template's rounded-pill style. */
    private createButton(text: string, x: number, y: number, onTap: () => void, width = 200): Container {
        const button = new Container();
        button.eventMode = 'static';
        button.cursor = 'pointer';
        button.position.set(x, y);

        const half = width / 2;
        const background = new Graphics()
            .roundRect(-half, -26, width, 52, 14)
            .fill(COLORS.boardLine)
            .stroke({ width: 2, color: COLORS.white });

        const label = createLabel(text, {
            fontSize: 24,
            fill: COLORS.white,
            stroke: { color: COLORS.black, width: 3 },
        });
        label.anchor.set(0.5);

        button.addChild(background, label);
        button.on('pointerdown', onTap);
        return button;
    }
}
