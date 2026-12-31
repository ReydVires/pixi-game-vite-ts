# AGENT.md

Guidance for AI agents and contributors working in this repository.

## What this project is

A **2D browser game template** built with **PixiJS 8**, **TypeScript 6.0** and
**Vite 6**. Its reusable engine plumbing lives under `src/game/core/` and is
intentionally stable. `PreloaderScreen` loads the assets and hands off to
`GameplayScreen`, which holds the game: a Wild West quick-draw duel.

It was created from the official PixiJS + Vite + TypeScript starter template; the
reusable engine plumbing under `src/game/core/` is the template's and is kept
stable.

`README.md` is the template's guide. Read it for the template APIs; **this file
is the concise source of truth for the current implementation.**

## Commands

| Command | Description |
| --- | --- |
| `yarn` | Install dependencies (equivalent to `yarn install`) |
| `yarn dev` | Dev server on **http://localhost:8080** (opens/refreshes the browser) |
| `yarn dev-nolog` | Dev server without the launcher wrapper (does not open a browser) |
| `yarn build` | Optimized production build into `dist/` |
| `yarn tsc --noEmit` | Type-check only (the build does **not** type-check) |
| `yarn size` | Production build + bundle size report (raw/gzip per file; game footprint vs 13 KB nice-to-have) |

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
│   ├── audio/             AudioManager (unlock, volume, mute) + synth.ts (tone/noise)
│   ├── tween.ts           Tweens + Easing, ticked by hand
│   ├── assets/            AssetLoader (texture + web-font registry with progress)
│   ├── display/           createColorBackground, createTextureBackground, createLabel, ProgressBar, snapPixel
│   ├── responsive/        Responsive + pure geometry helpers (layout.ts)
│   └── entities/          Component (per-frame behavior interface)
├── audio/sfx.ts           The sound bank: SFX names and their synthesised recipes
├── rules/                 Pure motion + math: particles.ts (Sparks), drift.ts (TownDrift), coins.ts (Coins), random.ts
├── components/            Reusable components
│   ├── ShotEffects.ts     A whole revolver shot: fire(), hit(), step(dt) — start here
│   ├── MuzzleFlash.ts, Sparks.ts, Shake.ts, Flash.ts   Its parts
│   ├── Suspense.ts        Wind, drone and heartbeat under a duel
│   └── TownDrift.ts       Tumbleweeds, paper and dust blowing through town
├── display/               Game-specific display objects (Gunfighter, Scoreboard, WeaponPicker, PromptButton, LanguageSwitch, StatsButton, StatsDialog)
├── logic/                 Pure game rules, no Pixi (duel.ts, progress.ts, stats.ts)
├── store.ts               Saved progress, statistics and language (localStorage), checked on load
├── texts.ts               Every sentence on screen, in every language
├── dev/                   Dev-only tooling, tree-shaken out of prod builds
│   └── DesignGuideline.ts Responsive guideline: design area, letterbox, breakpoint badge (toggle G)
└── screens/               The game's screens — most work happens here
    ├── index.ts           Registers every screen with the ScreenManager
    ├── PreloaderScreen.ts Loads the display font, then starts Gameplay
    └── GameplayScreen.ts  The quick-draw duel
public/                    Static files served as-is (assets/, style.css, favicon)
vite/                      config.dev.mjs / config.prod.mjs / config.shared.mjs (port, base, chunk split)
scripts/                   dev.mjs (dev launcher), size.mjs (bundle size report), vite-bin.mjs (Vite CLI lookup)
```

### Boot & screen flow

```
#splash (index.html) → main.ts → Game.ts
   Application + AssetLoader + Responsive + ScreenManager
      Preloader ──▶ Gameplay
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

**`ScreenContext`** — `{ app, world, ui, screens, assets, audio, input, keyboard, responsive }`.

**`world` vs `ui`** — both share the 768×1024 design space and the same uniform
scale. `world` may extend past the design area (letterbox margins) for full-bleed
artwork; `ui` may do the same, so HUD/menu chrome is **not** confined to the
design box — lay it out against `responsive.uiBounds` (the whole visible area).
Backgrounds use `responsive.visibleBounds` to cover full-bleed.

**Component** — a plain behavior contract: any object with optional
`update?(dt)` / `destroy?()` (`src/game/core/entities/Component.ts`). There is no
host `Entity` class; screens and effect containers own their components and tick
them manually from `update(dt)`.

**Input** — `input.once()/on()/onMove()` return an `Unsubscribe`; call it in
`destroy()`. `keyboard.onKeyDown(code, cb)` also returns an unsubscribe, and its
listeners live on `window` — `ScreenManager` does **not** clean them up for you.

**Assets** — never hard-code paths. Register in `config.ts` (`ASSETS`/`FONTS`),
load via `await assets.load(def, onProgress)` / `await assets.loadFont(def)`,
then sync-access with `assets.texture(def)`. The display font **must** be loaded
before any text is created (the preloader does this) or text falls back silently.

**Navigation & params** — `screens.start(SCREENS.Gameplay)`, optionally with a
payload like `screens.start(SCREENS.Gameplay, { level: 3 })`. The receiving screen
declares the shape via `implements Screen<Params>`. Params are **per-transition
only**; for durable state create a store in `Game.ts`.

**Config** — `GAME_WIDTH/GAME_HEIGHT` (768×1024 portrait), `SCREEN_CENTER`,
`PIXEL` (one art pixel = 4 design units),
`COLORS` (the Wild West palette), `FONT_GRID` (font sizes must be multiples of 8), `SCREENS` (currently
`Preloader` and `Gameplay`), `ASSETS`, `FONTS`/`FONT_FAMILY` and `BREAKPOINTS`.
All tunables belong here rather than inline in screens.

**Dev handle** — in dev builds only, the running game is `window.game`
(e.g. `game.screens.active`, `game.screens.start('Gameplay')`). Stripped in prod.

**Dev guideline** — in dev builds only, press **`G`** to toggle a responsive
overlay (`dev/DesignGuideline.ts`) that outlines the 768×1024 design area, shades
the letterbox margins and shows a live size/orientation/breakpoint badge — handy
for checking the mobile/tablet/desktop breakpoints in `BREAKPOINTS`. It draws in
screen pixels (outside the world/ui transform) and is tree-shaken from prod.

## Current implementation: quick-draw duel

`GameplayScreen` plays one round of a Wild West duel: ready → waiting → draw → over,
then a tap or `Space` starts the next round. Shooting before the signal is a foul.

- `src/game/logic/duel.ts` holds the rules as pure functions (`startRound`, `tickDuel`,
  `pressTrigger`). It never reads a clock: the screen passes `performance.now()` for frames
  and the input event's own timestamp for shots, so reaction times are not frame-rounded.
- `DUEL` in `config.ts` holds every timing and the perfect rule (a win at or under
  `perfectMs`). The values are first guesses, meant to be tuned.
- **Bullet clash:** shots at most `DUEL.clashMs` apart, whoever was first, meet in mid-air
  (`clash` phase) and the round goes back to waiting for a second signal. Streak and level are
  untouched, and the redraw has no fake-outs or yielding, so it also drops the stage's reading
  time (`readMs`, `readPerfectMs`). Each clash in a row shrinks the window by `clashShrink`. Because
  a late shot can still clash, a loss shows only once the window has passed. A perfect shot never clashes.
- `src/game/logic/progress.ts` holds levels and weapons. Each win in a row is a level, and
  `rulesFor()` speeds the opponent up toward the `DIFFICULTY` floor; a loss or foul goes
  back to level 1. Total wins never drop and unlock `WEAPONS`, whose perks bend the round's
  rules. What was unlocked is saved in `Progress.earned` and never taken back, so `winsToUnlock` can be retuned freely. `store.ts` saves progress. Weapons are swapped between rounds with the arrow keys
  or the picker's arrows; mid-duel every tap is a shot.
- **Statistics:** `src/game/logic/stats.ts` counts every finished round and clash, and `store.ts` saves it.
  Wins and streaks come from `Progress`. `StatsDialog` (the sign on the saloon wall, or `S`) opens between
  rounds only and takes all input but mute. To add a number, count it in `Stats`, read it in `loadStats`, then list it in
  `STAT_SECTIONS` in `texts.ts`; the type-check reports the rest.
- `DIFFICULTY.stages` adds twists as the level rises. **Fake-outs** (`FAKE_OUTS`) play before the
  signal and never tint the town: only the real signal turns it red. **Yielding opponents**
  surrender or show a badge on the signal: holding fire for `holdMs` wins (`spared`), shooting
  them ends the streak (`wronged`). Every opponent wears the outlaw sheet until the signal, so a
  lawman can't be told apart early.
- To add a weapon, add a `WEAPONS` entry in `config.ts` and a gunslinger sheet holding it.
  Each sheet has its own `shoot` pose, so set `muzzle` to match it.
- **Secret weapon:** a `WEAPONS` entry with a `goal` (and `winsToUnlock: Infinity`) unlocks on the win that finds every
  listed statistic at `atLeast` or more, current streak included. Once the other weapons are owned, the poster shows it as `???`
  with how many of those statistics are there, never which ones.
- **Weapon rewards:** between rounds `NextWeaponPoster` shows the next weapon and its progress. A win that
  earns one swaps the poster for `NewWeaponCard`, which spells out the ability. A tap on that card only puts it
  away (`dismissCard`), so reading it can never start the next round; the tap after that starts one. Both, the
  `Scoreboard` and the `PromptButton` are placed by the `*_VIEW` constants in `config.ts`; all of them share `createBoard()`.
- `DUEL_VIEW.pickerHaze` fades the town while the player swaps weapons; the duel plays in full color.
- `TownDrift` blows tumbleweeds, paper and dust through the street, tuned by `DRIFT` and
  `DRIFT_DUST` in `config.ts`. It stays silent, behind the duelists and unaware of the round:
  anything that reacted to the round would act as a fake-out or give the signal away.
- `Suspense` is the sound under a duel, tuned by `SUSPENSE` in `config.ts`: wind between rounds, a drone and
  heartbeat that build while waiting, silence on the signal. It runs only on the time waited so far and must never
  learn when the signal is due. `ShotVoice.ready` (the gun being readied) always plays as the wait
  starts. `SFX.click` marks every real signal and only that, so fake-outs must not use it.
- `src/game/display/Gunfighter.ts` draws both duelists; `DUEL_COLORS` and `DUEL_VIEW` in
  `config.ts` hold the signal tint, text colors and placement.

`PreloaderScreen` loads the display font, then transitions with
`await screens.start(SCREENS.Gameplay)`.

The bundled art is pixel art drawn at 1x in the `COLORS` palette and scaled by
`PIXEL`. `PreloaderScreen` loads everything in `ASSETS` behind a `ProgressBar`.
`public/assets/town.png` is the backdrop: draw it with
`createTextureBackground(texture, responsive, 1, PIXEL)`. `gunslinger.png` faces
right, `outlaw.png` and `lawman.png` face left; each is a row of `POSES` (the two opponents
add `OPPONENT_POSES`), shown through `src/game/display/Gunfighter.ts` (`setPose()`, `muzzle`, origin at the feet).

## Languages

**Before adding or changing any on-screen text, follow `.github/skills/translations/SKILL.md`.**

The game speaks English and Indonesian (`LANGUAGES` in `config.ts`). It starts in the player's saved choice,
else the browser's language, else English. The `EN ID` switch or `L` changes it between rounds.

- Never write a sentence in a screen: add it to `Texts` in `src/game/texts.ts` and show it with `say()`,
  which can repeat it when the language changes. Text that belongs to a `config.ts` entry (weapon names,
  fake-out words, stage hints) is `Localized` there. A missing translation is a type error.
- Nothing wraps, so keep to the line lengths noted in `texts.ts`.
- Fake-out words must remain short, localized warnings or noises: English `HEADS UP!` / Indonesian `AWAS!`,
  or `WATCH OUT!` / `HATI-HATI!`. They must not accidentally include the real `DRAW!` / `TEMBAK!` signal.
- To add a language, extend `LANGUAGES` and fill in what the type-check reports. Check first that the bundled font has
  its letters, and widen `LANGUAGE_VIEW.tap`.

## Shot feel

`ShotEffects` owns everything a shot does to the screen and speakers. Call
`fire(muzzle, target, voice?)` when the gun goes off, `hit(target, muzzle, voice?)` when it
lands and `clear()` before the next round.
Pass every frame through `const gameDt = effects.step(dt)` and simulate with `gameDt`:
it is 0 during the freeze on a hit. The container given to it is shaken, so it must rest
at `(0, 0)`; keep full-bleed backdrops outside it. Tunables: `SHOT_FEEL` in `config.ts`.

- `clash(muzzle, rival, voice, onMeet)` fires both guns: `BulletClash` flies the bullets together in slow
  motion, then come the sparks, shockwave and clang. Tuned by `SHOT_FEEL.clash`. Bullet clashes are
  weapon capability, not a critical: `Weapon.clash` is enabled for the revolver and golden gun and
  disabled for rifle and shotgun.
- `ShotVoice.shot` and `ShotVoice.ready` name the weapon's own firing and readying sounds in `sfx.ts`.
- `ShotVoice.special` is what sets a weapon apart: `trail` (rifle, `BulletTrail`), `push`
  (shotgun, `KnockBack`), `coins` (golden gun, `Coins`) or `blaze` (Hellfire: more `Sparks`,
  and the same `KnockBack` push at `SHOT_FEEL.blaze.pushScale` times the distance).
- A perfect win with a critical-capable weapon (`Weapon.critical` — revolver and golden gun) is a
  headshot: `CriticalShot` blacks out the town for `criticalMs` with everything frozen, and the
  screen hides `hud` and ignores input until it ends. Then `KnockBack` throws the opponent down.
  Rifle and shotgun still score `'perfect'`, but play the normal hit and freeze.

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
   http://localhost:8080): Preloader → Gameplay.
4. No console errors and no leaked subscriptions on screen transitions.
5. (Nice to have) `yarn size`: note the game footprint (code + media, engine excluded);
   the 13 KB zipped target is advisory, not a gate.

Workspace skills for common game tasks live in `.github/skills/` (gameplay-loop,
input-and-pause, responsive-layout, assets-and-fonts, game-feel, pixi-v8-cookbook, audio,
persistence, game-rules-tests, pooling-and-perf, ui-menus-hud, build-and-deploy,
verify-change, translations). Each fact has one owner skill; other skills link (`see \`<skill>\``) instead
of restating it — follow the same rule when adding a skill.
