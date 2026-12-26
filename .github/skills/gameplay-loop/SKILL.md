---
name: gameplay-loop
description: Build or extend the playable Gameplay screen in this PixiJS template — game phase state machine (ready/playing/paused/round-over/game-over), Entity/Component ticking with dt, ball and paddle physics, scoring, rounds, restart. Use when implementing gameplay, scoring, rounds, win/lose, game over, or restart logic.
---

# Gameplay loop (PixiJS template)

## Where things go

- Screen: `src/game/screens/GameplayScreen.ts` (placeholder today — build the real game here).
- Tunables (sizes, speeds, colors, playfield rect): `src/game/config.ts`.
- Reusable per-frame behaviors: `src/game/components/` as `Component`s.
- Registration: `src/game/screens/index.ts` (already registers `Gameplay`).

## Screen contract

Implement `Screen` (`src/game/core/screens/Screen.ts`; interface in AGENT.md). `update(dt)`
runs every frame while the screen is active; display objects must not outlive `destroy()`
(lifecycle details in `pixi-v8-cookbook`).

## Phase state machine

Keep one `phase` field on the screen; `update()` switches on it:

```ts
type Phase = 'ready' | 'playing' | 'paused' | 'roundOver' | 'gameOver';
private phase: Phase = 'ready';
```

Only advance physics in `'playing'`. Pause is a phase, **not** stopping the ticker.

## Entities & components

`Entity` is a `Container` hosting `Component` behaviors; it does **not** self-tick:

```ts
const e = new Entity();
e.addComponent(new Spin(e, { speed: 45 }));
ui.addChild(e);
// in update(dt): for (const entity of this.entities) entity.update(dt);
```

## Simulation rules

- Scale everything by `dt`: `x += vx * (dt / 1000)`. Never count frames.
- Work in design coordinates (`GAME_WIDTH` 768, `GAME_HEIGHT` 1024, `SCREEN_CENTER`).
- Keep the playfield rectangle a tunable (e.g. `PLAYFIELD` in `config.ts`), not literals.
- Collision: simple AABB / circle checks in plain functions; reflect velocity, then clamp
  position out of the overlap so the ball cannot tunnel-stick.
- Serve: launch from center toward the round loser with a random angle inside a cone;
  bump speed each rally if you want difficulty.
- Scores: `createLabel` (see `pixi-v8-cookbook`); update in place with `label.text = String(score)`.

## Round / game reset

Reset positions, zero velocities, clear held-input effects, set `phase`, and re-serve.
Restarting the whole screen is also valid: `screens.start(SCREENS.Gameplay)`.

## Params & durable state

Per-transition data uses `implements Screen<Params>` (`screens.start(SCREENS.Gameplay, { score })`);
durable state (high score, settings) goes in a store — see `persistence`.

## Related skills

`input-and-pause`, `responsive-layout`, `game-feel`, `pixi-v8-cookbook`, `verify-change`.
