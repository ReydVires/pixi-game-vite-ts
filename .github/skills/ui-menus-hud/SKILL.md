---
name: ui-menus-hud
description: Build menus, HUD, overlays and buttons in this PixiJS template — ui-layer layering, Graphics panels, dimmers, interactive containers (eventMode/hitArea/cursor), keyboard activation, touch targets, pause/game-over/title overlays, and updating score/lives labels. Use when adding menus, buttons, HUD, pause or game-over screens, or when pointer events do not reach UI.
---

# Menus, HUD & overlays

## Layer first

- Layer split, design space and letterbox rules live in `responsive-layout`. In short:
  HUD/menus/overlays go in `ui`, gameplay/backdrop in `world` (screen shake on `world`
  must not move the HUD).
- **A whole screen for big states**, an overlay for pause:
  - Title / Game Over → own file (`MenuScreen.ts`, `GameOverScreen.ts`) implementing
    `Screen<{ score: number }>`, registered in `src/game/screens/index.ts`, navigated via
    `screens.start(SCREENS.GameOver, { score })` — see `persistence` for params vs durable
    state.
  - Pause → a `visible` toggle on a `ui` overlay inside `GameplayScreen` (see
    `input-and-pause`).

## Building blocks

- Every text a player reads needs English and Indonesian: see `translations`.
- Labels: `createLabel(...)` (style options in `pixi-v8-cookbook`); update in place with
  `label.text = String(score)`.
- Panels: `new Graphics().roundRect(x, y, w, h, 24).fill(COLORS.panel)` — add needed colors
  to `COLORS` in `config.ts`.
- Dimmer behind an overlay: `Graphics` covering `responsive.visibleBounds` filled with
  `{ color: 0x000000, alpha: 0.6 }`, redrawn in `responsive.onResize`.

## Interactive buttons

```ts
function makeButton(label: string, onTap: () => void): Container {
    const button = new Container();
    const bg = new Graphics().roundRect(-180, -44, 360, 88, 24).fill(COLORS.button);
    const text = createLabel(label, { fontSize: 36 });
    text.anchor.set(0.5);
    button.addChild(bg, text);
    button.eventMode = 'static';
    button.cursor = 'pointer';
    button.hitArea = new Rectangle(-180, -44, 360, 88);
    button.on('pointerdown', onTap);
    button.on('pointerover', () => (button.alpha = 0.85));
    button.on('pointerout', () => (button.alpha = 1));
    return button;
}
```

- `eventMode = 'static'` is required — plain containers receive nothing otherwise.
- Give containers an explicit `hitArea` (in local coordinates) — predictable bounds,
  independent of the Graphics shape.
- Touch targets: at least ~88×88 design units (≈ 44 CSS px at phone scale ~0.5); leave
  gaps between buttons.
- Keyboard activation (Enter/Space): `keyboard.onKeyDown('Enter', …)` — extend `KeyCode`
  first, see `input-and-pause`.
- Guard against double taps / re-entry: ignore taps while an overlay is animating or a
  `screens.start()` is in flight, and gate tap-anywhere handlers on overlay visibility.
- **Gotcha:** screen tap-anywhere handlers (`input.on()`) fire underneath `ui` overlays —
  see the PointerInput gotcha in `input-and-pause`.

## Layout

Centering uses `SCREEN_CENTER`; edge chrome uses `responsive.uiBounds` — layout rules live
in `responsive-layout`. Check overlay states at phone portrait and desktop with `G`.

## Cleanup

Display objects under `ui` are cleaned up automatically; unsubscribe the handlers you
created (see `pixi-v8-cookbook`).

## Related skills

`gameplay-loop`, `input-and-pause`, `responsive-layout`, `pixi-v8-cookbook`.
