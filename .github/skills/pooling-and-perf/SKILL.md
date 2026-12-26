---
name: pooling-and-perf
description: Keep the PixiJS template game smooth — avoid per-frame allocations, pool particles and short-lived sprites, clean dt spikes after tab switches, reuse Graphics, and diagnose low FPS. Use when adding particles/effects, when FPS drops, or when asked about performance, pooling, or memory leaks.
---

# Pooling & performance

## Don't allocate display objects per frame

Particles, trails, score pops, flashes: create them once into a pool at `init()` and
reuse. Never `new Graphics()` / `new Text()` inside `update()`.

```ts
interface Pooled { view: Graphics; life: number; vx: number; vy: number; }

private spawn(): Pooled | null {
    const p = this.pool.find((it) => it.life <= 0);
    if (!p) return null;          // pool exhausted — skip, don't grow
    p.life = 300;                 // ms
    p.view.visible = true;
    p.view.position.set(this.ball.x, this.ball.y);
    return p;
}
```

- Pre-size the pool (e.g. 16 particles); if none is free, skip the effect — cheap and bounded.
- Tick/update pooled items in the screen's `update(dt)`; set `visible = false` when dead.
- `removeChild` keeps an object reusable; `destroy()` frees GPU resources. The
  `ScreenManager` destroys `world`/`ui` children on transition, so pooled objects under
  them are cleaned up automatically — do not destroy pooled objects mid-game.
- A `Graphics` with a static shape can be baked into a texture (`app.renderer.generateTexture`)
  and cloned as sprites when you need many copies.

## Frame-time hygiene

- Clamp huge `dt` after tab switches: `const step = Math.min(dt, 50);` so physics cannot
  tunnel through walls.
- Avoid string churn: only assign `label.text` when the value actually changed.
- Avoid `Math.random()`/redundant math in hot loops only when it actually shows up;
  simplicity wins at Pong scale.

## Diagnosing

- Chrome DevTools → Performance, record 5 s, look for long frames / GC sawtooth.
- Console: PixiJS warnings (texture leaks, destroyed-object access) appear here.
- Perf probe: watch `game.app.ticker.FPS` in the console if a drop is suspected (other dev
  probes live in `verify-change`).

## Related skills

`game-feel`, `pixi-v8-cookbook`, `verify-change`.
