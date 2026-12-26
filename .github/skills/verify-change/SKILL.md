---
name: verify-change
description: Verify a change to this PixiJS template game — run tsc --noEmit and the production build, read the yarn size report, smoke-test the Preloader→Gameplay flow in the dev server, check console errors and leaked subscriptions, and optionally record video evidence. Use before claiming a task is done, or when asked to verify/build/test the game.
---

# Verify a change

## Definition of done (run in this order)

1. `yarn tsc --noEmit` — must pass. `strict` + `noUnusedLocals`/`noUnusedParameters` make
   dead imports/params errors.
2. `yarn build-nolog` — must pass. **The build does not type-check**, so step 1 is not
   optional.
3. `yarn size` — read the report (game footprint vs engine, zipped estimate). Advisory
   only; note the number in your summary.
4. Manual smoke test: `yarn dev-nolog` → http://localhost:8080 (or `yarn dev` to open the
   browser; reuse an already-running server).

## Manual smoke checklist

- Splash → `Preloader` → `Gameplay` flow renders (no blank canvas, no fallback font).
- The changed feature works: play a round, pause/resume, win/lose, restart.
- Resize + rotate: layout holds (debug with the `G` guideline — see `responsive-layout`).
- Console: no errors or Pixi warnings.
- Screen transitions leak nothing: no duplicate keyboard handlers after switching screens
  and back.
- Dev console probes (`window.game`, dev builds only): `game.screens.active`,
  `game.screens.start('Gameplay')`, `game.responsive.breakpoint`.

## Reporting

- State exactly which commands passed/failed, the `yarn size` game-footprint number, and
  what the manual check covered. Do not claim done on a failing type-check or build.
- For visual proof use the `record-video` skill (Playwright screencast) instead of
  screenshots where practical.

## Related skills

`responsive-layout`, `input-and-pause`, `build-and-deploy`.
