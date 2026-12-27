---
name: game-feel
description: Add juice and polish to a PixiJS template game — easing tweens, squash/stretch, screen shake, hitstop, particle bursts, flash effects, reusing the template's Shake/Flash/Sparks effects without a tween library. Use when asked for polish, juice, animation, shake, hit feedback, or making hits feel satisfying.
---

# Game feel (juice)

## Existing building blocks

- `src/game/components/` — `Shake` (screen kick), `Flash` (alpha overlay),
  `Sparks` (particle bursts), `MuzzleFlash`, `BulletTrail`, `BulletClash`,
  `Coins`, `KnockBack`, `CriticalShot`, `TownDrift`; `ShotEffects` owns most of
  them for gameplay.
- `src/game/core/tween.ts` — `Easing` (`linear`, `easeOutCubic`) and `Tweens`
  for keyed numeric tweens `{ durationMs, delayMs, easing, onUpdate }`.
- Each effect implements `Component` and is ticked by its owner from `update(dt)`
  (see `gameplay-loop`).
- New reusable effects go in `src/game/components/` with the same `Component` shape.

## Cheap effects that read well

- **Squash/stretch** on paddle hit: set `scale.y = 0.8`, ease back to 1 over ~120 ms.
- **Screen shake**: keep a `shake` timer + magnitude; each frame
  `world.position.set((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag)` and
  `mag *= Math.exp(-dt / 60)`; reset to `(0, 0)` when small. Apply to a dedicated
  gameplay container, not `ui`, so HUD stays still.
- **Hitstop**: set `freezeMs = 50`; in `update(dt)` decrement it and skip simulation
  while `freezeMs > 0`. Visual effects can keep running.
- **Flash / score pop**: tween `alpha` or `scale` of a label, then `visible = false`.
- **Particles**: 5–12 short-lived sprites/Graphics; see `pooling-and-perf` for reuse.

## Tween helper (no library)

```ts
// t: elapsed, duration: ms → 0..1 eased
const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
```

Store a list of `{ elapsed, duration, update(eased) , done }` items and tick them in
`update(dt)`; drop finished ones. A ~20-line helper is enough — do not add a tween
dependency.

## Rules

- All tunables (durations, magnitudes, colors) belong in `src/game/config.ts` or one
  `TUNING` object — tunables convention in AGENT.md.
- Effects must not alter simulation state: shake offsets `container.position`, does not
  move the physics coordinates. Keep physics and visuals separate.
- Timing and allocation rules (dt scaling, dt clamp, no per-frame allocation) live in
  `gameplay-loop` and `pooling-and-perf`.

## Related skills

`gameplay-loop`, `pixi-v8-cookbook`, `pooling-and-perf`, `verify-change`.
