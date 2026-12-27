---
name: input-and-pause
description: Wire keyboard and pointer/touch controls for a screen in this PixiJS template — keyboard.isDown polling, onKeyDown actions, PointerInput subscriptions, pause state and overlay, preventDefault, and unsubscribing in destroy(). Use when adding controls, touch support, input handling, pause/resume, or ESC/space/arrow keys.
---

# Input & pause

## Pointer / touch

`context.input` is a `PointerInput` bound to the screen's `world` container (not `ui`); its
hit area already covers the whole visible area and follows resizes.

```ts
const stopMove = input.onMove((e) => {
    const p = responsive.toWorld(e);   // global → design/world coordinates
    // drive paddle x from p.x
});
const stopTap = input.once(() => startRound());
```

`on()`, `once()`, `onMove()` all return an `Unsubscribe`. For touch paddle control,
`onMove` fires for pointer drags; combine it with `on()` (pointerdown) so a tap
positions the paddle immediately.

- **Gotcha:** because `PointerInput` listens on `world`, tap-anywhere `input.on()` handlers
  can fire underneath a visible `ui` button overlay — check overlay state before acting
  (see `ui-menus-hud`).

## Keyboard

- Poll for held keys: `keyboard.isDown('ArrowLeft')` inside `update(dt)`.
- Discrete actions: `const stop = keyboard.onKeyDown('Escape', () => this.togglePause())`.
- `KeyboardInput` listeners are on `window`; the screen manager calls `keyboard.destroy()`
  on transition, but store and call your own unsubscribes in `destroy()` anyway.
- **Gotcha:** `KeyCode` is a narrow union (`Escape`, arrows, `Space`, `KeyW/A/S/D`, `KeyG`
  for the dev guideline, `KeyM` for mute). To use `Enter`, `KeyP`, … extend the `KeyCode`
  union in `src/game/core/input/KeyboardInput.ts` first — the type is checked.
- `KeyboardInput` does not `preventDefault()`; call `event.preventDefault()` in the
  handler for arrows/space so the page does not scroll.

## Pause

Model pause as a phase flag, not by stopping the ticker — keep rendering the last frame
and UI:

```ts
private paused = false;

togglePause(): void {
    if (this.phase !== 'playing' && !this.paused) return;
    this.paused = !this.paused;
    this.pauseOverlay.visible = this.paused;
}

update(dt: number): void {
    if (this.paused) return;   // skip simulation, still renders
    // ...
}
```

- Overlay lives in the `ui` layer (`createLabel('Paused')`, anchor 0.5, `SCREEN_CENTER`).
- Resume on `Escape` again or a pointer tap.
- Optional: pause on `window` `blur` / `visibilitychange` — remember to remove the
  listener in `destroy()`.

## Cleanup

```ts
destroy(): void {
    this.stopMove();          // every Unsubscribe created in init()
    this.pauseOverlay = null; // display objects are destroyed by ScreenManager
}
```

## Related skills

`gameplay-loop`, `responsive-layout`, `verify-change`.
