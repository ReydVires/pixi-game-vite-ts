# AGENT.md

Guidance for AI agents and contributors working in this repository.

## What this project is

A **2D browser game** built with **PixiJS 8**, **TypeScript 5.7** and **Vite 6**.
The current, implemented game is **Tic-Tac-Toe**. It supports two modes: human vs
AI (default gameplay), and an **AI vs AI simulation** toggled in `config.ts`.

It was created from the official PixiJS + Vite + TypeScript starter template. The
template shipped a small Pong demo to demonstrate its architecture; that demo has
been replaced by the tic-tac-toe screen. The reusable engine plumbing under
`src/game/core/` is the template's and is intentionally stable.

`README.md` is the template's guide, updated to document the tic-tac-toe game
where it previously referenced Pong. Read it for the template APIs; **this file
is the concise source of truth for the current implementation.**

## Commands

| Command | Description |
| --- | --- |
| `yarn` | Install dependencies (equivalent to `yarn install`) |
| `yarn dev` | Dev server on **http://localhost:8080** (opens/refreshes the browser) |
| `yarn dev-nolog` | Dev server without the launcher wrapper (does not open a browser) |
| `yarn build` | Optimized production build into `dist/` |
| `yarn tsc --noEmit` | Type-check only (the build does **not** type-check) |

This project uses **Yarn 1 (Classic)**, pinned via the `packageManager` field and
provided by Corepack (`corepack enable` once). Use `yarn.lock`; do not reintroduce
`package-lock.json`.

**Always run both `yarn tsc --noEmit` and `yarn build-nolog` after a change
that touches types or imports.** `tsconfig.json` is `strict` with
`noUnusedLocals` and `noUnusedParameters` on, so dead imports/params fail the
check.

## Architecture map

```
index.html                 HTML shell; paints #splash instantly (no JS needed)
src/main.ts                Tiny bootstrap; import('./game/Game') loads the engine lazily
src/game/
├── Game.ts                Composition root: Pixi Application + services + first screen
├── config.ts              Design resolution, COLORS, SCREENS keys, ASSETS/FONTS registries, breakpoints
├── core/                  Reusable engine plumbing — treat as stable
│   ├── screens/           Screen interface + ScreenManager (lifecycle & transitions)
│   ├── input/             PointerInput + KeyboardInput (screen-scoped)
│   ├── assets/            AssetLoader (texture + web-font registry with progress)
│   ├── display/           createColorBackground, createTextureBackground, createImage, createLabel, ProgressBar
│   ├── responsive/        Responsive + pure geometry helpers (layout.ts)
│   └── entities/          Entity + Component (composable per-frame behavior)
├── components/            Reusable behaviors attached to entities
│   ├── Mark.ts            Draws an X/O and pops it in (scale animation)
│   ├── Pulse.ts           Sine scale pulse
│   └── Spin.ts            Continuous rotation
├── dev/                   Dev-only tooling, tree-shaken out of prod builds
│   └── DesignGuideline.ts Responsive guideline: design area, letterbox, breakpoint badge (toggle G)
└── screens/               The game's screens — most work happens here
    ├── index.ts           Registers every screen with the ScreenManager
    ├── PreloaderScreen.ts Loads font + assets behind a ProgressBar
    ├── MainMenuScreen.ts   Title screen (logo + Spin/Pulse demo)
    ├── TicTacToeScreen.ts  THE GAME (board, rules, AI)
    └── GameOverScreen.ts   Win/lose/draw result + Play Again / Menu
public/                    Static files served as-is (assets/, style.css, favicon)
vite/                      config.dev.mjs / config.prod.mjs
scripts/dev.mjs            Dev launcher: reuses a running server, else starts one
```

### Boot & screen flow

```
#splash (index.html) → main.ts → Game.ts
   Application + AssetLoader + Responsive + ScreenManager
      Preloader ──▶ MainMenu ──▶ Game (TicTacToe) ──▶ GameOver
                    ▲                                    │
                    └──────────── Play Again / Menu ◀────┘
```

`Game.ts` builds the long-lived services once. `ScreenManager.start(key, params)`
destroys the current screen (its `destroy()`, its `world`/`ui` containers and its
`PointerInput`) **before** calling the next screen's `init()`, and only ever ticks
the active screen.

## Core concepts (cheat sheet)

**Screen** — a plain object, no base class:
```ts
interface Screen<P = void> {
    init(context: ScreenContext, params: P): Promise<void> | void;
    update?(dt: number): void;              // dt in milliseconds
    onResize?(viewport: ViewportMetrics): void;
    destroy?(): void;
}
```

**`ScreenContext`** — `{ app, world, ui, screens, assets, input, keyboard, responsive }`.

**`world` vs `ui`** — both share the 768×1024 design space and the same uniform
scale. `world` may extend past the design area (letterbox margins) for full-bleed
artwork; `ui` may do the same, so HUD/menu chrome is **not** confined to the
design box — lay it out against `responsive.uiBounds` (the whole visible area)
and let it spread into the letterbox margins on tall/narrow viewports via
`verticalSlack()` (screens offset top-anchored chrome by `-slack` and
bottom-anchored chrome by `+slack`). Backgrounds use `responsive.visibleBounds`
to cover full-bleed.

**Entity + Component** — `Entity` is a `Container` that hosts behaviors. Compose
at runtime, then tick manually from the screen:
```ts
const e = new Entity();
e.addComponent(new Mark('X', 64, COLORS.xMark));
ui.addChild(e);
// in update(dt): for (const entity of this.entities) entity.update(dt);
```
A `Component` is any object with optional `update?(dt)` / `destroy?()`.

**Input** — `input.once()/on()/onMove()` return an `Unsubscribe`; call it in
`destroy()`. `keyboard.onKeyDown(code, cb)` also returns an unsubscribe, and its
listeners live on `window` — `ScreenManager` does **not** clean them up for you.

**Assets** — never hard-code paths. Register in `config.ts` (`ASSETS`/`FONTS`),
load via `await assets.load(def, onProgress)` / `await assets.loadFont(def)`,
then sync-access with `assets.texture(def)`. The display font **must** be loaded
before any text is created (the preloader does this) or text falls back silently.

**Navigation & params** — `screens.start(SCREENS.Game)`, optionally with a payload:
`screens.start(SCREENS.GameOver, { outcome: 'win' })`. The receiving screen
declares the shape via `implements Screen<Params>`. Params are **per-transition
only**; for durable state create a store in `Game.ts`.

**Config** — `GAME_WIDTH/GAME_HEIGHT` (768×1024 portrait), `SCREEN_CENTER`,
`COLORS`, `SCREENS`, `ASSETS`, `FONTS`/`FONT_FAMILY`, `BREAKPOINTS`, and the
tic-tac-toe board keys `TIC_TAC_TOE_COLS` / `TIC_TAC_TOE_ROWS` /
`TIC_TAC_TOE_WIN_LENGTH` / `TIC_TAC_TOE_BOARD_SIZE` / `TIC_TAC_TOE_MOVES_PER_TURN`,
plus the simulation keys `TIC_TAC_TOE_STAGES` (how many boards self-play at once,
default **3**) / `TIC_TAC_TOE_AUTO_MOVE_MS` (delay between automatic moves, default
**60 ms**) / `TIC_TAC_TOE_SIM_BUDGET_MS` (per-frame millisecond budget for the whole
simulation, default **6 ms**). All tunables belong here rather than inline in
screens.

**Dev handle** — in dev builds only, the running game is `window.game`
(e.g. `game.screens.active`, `game.screens.start('Game')`). Stripped in prod.

**Dev guideline** — in dev builds only, press **`G`** to toggle a responsive
overlay (`dev/DesignGuideline.ts`) that outlines the 768×1024 design area, shades
the letterbox margins and shows a live size/orientation/breakpoint badge — handy
for checking the mobile/tablet/desktop breakpoints in `BREAKPOINTS`. It draws in
screen pixels (outside the world/ui transform) and is tree-shaken from prod.

## Current implementation: Tic-Tac-Toe

All in `src/game/screens/TicTacToeScreen.ts` unless noted. The board is
`TIC_TAC_TOE_COLS × TIC_TAC_TOE_ROWS` cells (default **100×100**) with
`TIC_TAC_TOE_WIN_LENGTH` (default **10**) marks in a row to win, and each side
places `TIC_TAC_TOE_MOVES_PER_TURN` (default **2**) marks per turn; those values
and the drawn `TIC_TAC_TOE_BOARD_SIZE` live in `config.ts`.

- **Multi-board carousel** — `TIC_TAC_TOE_STAGES` (default **3**) `BoardSim`s
  self-play **in parallel**, and the screen shows one at a time. `BoardSim` is a
  display-free class holding a board's state, rules and AI, so several run without
  any rendering cost. Every board's clock is advanced each frame, but its *moves*
  are spent inside a per-frame budget (below); only the **active** board is drawn.
- Switching stages: the `◀` / `▶` HUD buttons, `ArrowLeft` / `ArrowRight`, or a
  horizontal swipe past `SWIPE_THRESHOLD` (`input.on` records the start x,
  `input.onMove` → `handleSwipe()`). `setStage()` wraps around the ends, and a
  **Next playing** pill button below the board jumps forward to the next stage
  that has not finished (or, when every board is done, to the one with the most
  moves played). Switching rebuilds the active board's marks from its move
  list — they **snap** to full size (`entity.update(SETTLE_MS)`) instead of
  re-running the pop-in, so a spectated board appears fully played.
- **Staggered starts** — each `BoardSim` gets a different first-move delay
  (`AUTO_MOVE_MS * (i + 1) / STAGES`) so the boards' moves spread across frames
  instead of all firing on the same tick. Without it, `N` boards move in one frame
  every `AUTO_MOVE_MS`, a periodic hitch that grows with the stage count.
- Board: a 100×100 grid is 10,000 cells, so it is **not** built from per-cell
  entities. The whole grid is one `Graphics` (`createGrid()`), and only played
  cells spawn an `Entity` onto which a `Mark` component (`components/Mark.ts`) is
  composed — it draws the glyph and plays an `easeOutBack` scale-in.
- Rules: `runThrough(index, kind)` scans all four axes (`DIRECTIONS`) for a run of
  `WIN_LENGTH`; `play()` settles the outcome (win / draw) and records `winLine`.
- AI (`chooseMove(me)`): scores each **frontier** cell by `lineScore()` /
  `patternScore()` — complete a line (1e15) > block a threat (1e9·openEnds) >
  extend the strongest partial run — as `own · ATTACK_WEIGHT + opponent ·
  DEFENSE_WEIGHT`. Attack is weighted **above** defence (1.1 vs. 0.3) on purpose:
  with a 10-in-a-row target, two perfectly balanced greedy sides mirror each other
  and **never finish**, so a lighter defence lets a side out-race the other. A
  `WIN_TIER` (1e12) guards the winning move so it is never passed over, and
  `TOP_CHOICES` (3) picks at random among the best few — deterministic play would
  make all stages play the identical match. Still 1-ply, not minimax.
- **Frontier candidates** — an empty cell counts only within `WIN_LENGTH - 1` of a
  mark, so `BoardSim` keeps that set in a live `candidates` `Set`: a cell is added
  when a mark lands near it (`addCandidates()`) and dropped when it is played.
  Scoring therefore touches only `O(radius²)` cells per move instead of rescanning
  every played mark (`O(marks × radius²)`) — the growing cost that dominated the
  earlier implementation.
- **Allocation-free moves** — the board is an `Int8Array` (`EMPTY`/`X_CODE`/`O_CODE`
  via `codeOf`/`kindOf`), and `chooseMove()` keeps the best `TOP_CHOICES` in reused
  `Int32Array`/`Float64Array` scratch buffers instead of building and sorting a
  throwaway array of objects. A move allocates nothing, so thousands of boards
  don't produce GC pressure.
- **Per-frame work budget** — `update()` advances every board's clock, then spends
  at most `TIC_TAC_TOE_SIM_BUDGET_MS` on the moves that are due, walking the boards
  round-robin (`simCursor`) so none starves; anything that doesn't fit waits for
  the next frame. Past a few hundred stages the boards simply run **slower** while
  the frame rate holds — the trade-off chosen over dropping frames.
- Flow: fully **AI-vs-AI, spectate-only** — each side places `MOVES_PER_TURN`
  marks every `TIC_TAC_TOE_AUTO_MOVE_MS`, a finished board **freezes on its result**
  (status names the winner or "It's a draw"), and `Restart` wipes every board back
  to a fresh game. Games resolve in roughly 20–170 moves (~2–10 s at the default
  60 ms).
- HUD: a centred **vertical column** above the board — title, carousel row
  (`Stage i / n`), then **running readouts** "Moves n · Time n.ns" that count up
  while the round runs and freeze on the result (`updateHud()`), plus a status
  label, a translucent win highlight drawn **above** the marks, and Restart /
  "Menu" / "Next playing" pill buttons. An **FPS** readout sits in the top-left
  corner (`app.ticker.FPS`).
- `GameOverScreen.ts` is still registered but no longer reached (no outcome is
  handed over); it keeps its own `RoundOutcome` verdict mapping.

### Notable decisions

- The grid is one `Graphics` instead of 10,000 entities, and only the active
  board's marks exist as display objects — the composition model (Entity/Component)
  is still used for the marks, which is where per-object behavior actually matters.
- Several boards self-play at once but share the single grid/layer, so the
  carousel adds essentially no rendering cost.
- `Restart` resets every `BoardSim` and rebuilds the active board's marks — no
  screen reload needed.
- Cell size, mark size, grid stroke and the win highlight all derive from the
  computed cell size, so changing the grid dimensions or board size in config just
  works.

## Conventions

- **Gameplay lives in `src/game/screens/`.** `src/game/core/` is engine plumbing —
  extend it only when it genuinely helps and keep its API stable.
- **One screen per file**, named `SomethingScreen.ts`, registered in
  `screens/index.ts`.
- **Reusable per-frame behavior goes in `src/game/components/`** as a `Component`.
- **All assets, colors and tunables go through `config.ts`.** No hard-coded paths,
  no magic palette numbers in screens.
- **Scale by `dt`**, never by frame count (`dt` is milliseconds).
- **Clean up in `destroy()`**: every `input`/`keyboard`/`responsive.onResize`
  subscription you created.
- **Entities are ticked manually** from the owning screen's `update()`.
- Match the surrounding style: 4-space indent, single quotes, explicit return types
  on exported members, `import type` for type-only imports (required by
  `isolatedModules`).

## Gotchas

- `yarn build` does **not** type-check — run `yarn tsc --noEmit` separately.
- Unused locals/params are **errors** (`noUnusedLocals`/`noUnusedParameters`).
  Prefix intentionally unused params with `_` (e.g. `_params: void`).
- `Responsive.viewport` throws if read before `attach()` — it is only valid inside
  a screen (screens are created after attach).
- Keyboard listeners are global to `window`; forgetting to unsubscribe leaks them
  across screen transitions.
- `world`/`ui` containers and all their children are destroyed on transition — do
  not keep references to display objects past `destroy()`.
- Pixi v8 `Graphics` path building: a `.fill()`/`.stroke()` call applies to the
  current path and resets it; stroke the frame and the inner lines separately.

## Definition of done for a change

1. `yarn tsc --noEmit` passes.
2. `yarn build-nolog` passes.
3. The affected flow works in the dev server (`yarn dev-nolog` →
   http://localhost:8080): Preloader → MainMenu → Game → GameOver.
4. No console errors and no leaked subscriptions on screen transitions.
