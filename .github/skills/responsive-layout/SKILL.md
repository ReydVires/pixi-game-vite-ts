---
name: responsive-layout
description: Lay out gameplay and HUD for any viewport in this PixiJS template — world vs ui layers, visibleBounds/uiBounds, letterbox margins, verticalSlack, BREAKPOINTS, onResize/onBreakpointChange, and checking mobile/tablet/desktop with the G guideline overlay. Use when positioning UI, handling resize/orientation/mobile safe areas, or debugging layout.
---

# Responsive layout

## Coordinate model

- Design resolution is fixed: `GAME_WIDTH` 768 × `GAME_HEIGHT` 1024 (portrait), from
  `src/game/config.ts`. Both `world` and `ui` share one uniform `containScale`, so the
  whole design box stays visible and undistorted on any screen.
- The visible area **extends past the design box** into letterbox margins on wide/tall
  viewports. Do not assume content is clipped to 768×1024.

## Which layer for what

| Layer | Use for | Anchor to |
|---|---|---|
| `world` | Backdrop, gameplay field, sprites | `responsive.visibleBounds` for full-bleed; design coords for the playfield |
| `ui` | HUD, labels, menus, overlays | `responsive.uiBounds` (alias of the full visible rect) so chrome spreads into margins |

- Backdrops: `createColorBackground(color, responsive)` or
  `createTextureBackground(texture, responsive)` — both redraw on resize themselves.
- `verticalSlack(viewport.visible, GAME_HEIGHT)` (from `src/game/core/responsive/layout.ts`)
  is half the extra height outside the design box. Offset top-anchored chrome by `-slack`
  and bottom-anchored chrome by `+slack` so edge distances stay constant while the layout
  spreads out.

## Reacting to viewport changes

```ts
this.stopResize = responsive.onResize((viewport) => this.layout(viewport));
this.stopBreakpoint = responsive.onBreakpointChange((bp) => {
    // 'mobile' | 'tablet' | 'desktop' — tweak font sizes / columns
});
// both return Unsubscribe
```

- Available metrics: `viewport.width/height` (CSS px), `scale`, `visible`, `visibleBounds`,
  `orientation`, `breakpoint`. `responsive.viewport` **throws before `attach()`** — only
  read it inside screens.
- Breakpoints come from `BREAKPOINTS` in `config.ts` (measured on the shortest side).

## Debugging

- `yarn dev-nolog` → http://localhost:8080; press **`G`** to toggle the `DesignGuideline`
  overlay (design box, letterbox shading, live size/orientation/breakpoint badge).
- Test at least: phone portrait (e.g. 390×844), short phone landscape, tablet, desktop.
- In the console: `game.responsive.breakpoint`, `game.responsive.viewport`.

## Related skills

`gameplay-loop`, `input-and-pause`, `verify-change`.
