---
name: game-rules-tests
description: Keep game rules pure and testable in this PixiJS template — separate logic modules (collision, bounce angles, scoring, serve/AI) from Pixi display code, deterministic rng injection, and adding vitest only when logic grows. Use when implementing collision/scoring rules, when logic is hard to verify by playing, or when asked for unit tests.
---

# Game rules & tests

## Structure

- Pure rules in `src/game/logic/*.ts`: collision, bounce/reflection, scoring, serve
  direction, AI paddle target. No `pixi.js` imports, no display objects — plain
  numbers/objects in, plain results out.
- Screens own display objects and call the pure functions:

```ts
// logic/ball.ts
export function stepBall(ball: BallState, dt: number, field: Rect): BallState { ... }
```

- Why: rules are ~seconds-fast to check, independent of canvas, and small (no classes
  needed) — which also keeps the bundle small.

## Determinism

- Accept `rng: () => number = Math.random` as a parameter for serve angles / AI jitter.
  Tests pass a fixed sequence; production keeps `Math.random`.
- `dt` stays in milliseconds and comes from the caller — never read `performance.now()`
  inside logic (see `gameplay-loop`).

## Testing

- There is **no test runner** installed. Logic this small is often fine verified by playing
  (`verify-change`).
- Add vitest only when rules grow past ~100 lines or become hard to verify by hand:

```bash
yarn add -D vitest
# package.json: "test": "vitest run"
```

- Put tests next to the module (`src/game/logic/ball.test.ts`); exclude tests from the
  bundle by keeping them out of import paths (Vite only bundles imported files).
- Test the edge cases that actually break: corner hits, paddle edge catch, ball passing
  the goal line at speed, serve direction always toward the loser, score cap/win.

## Related skills

`gameplay-loop`, `verify-change`.
