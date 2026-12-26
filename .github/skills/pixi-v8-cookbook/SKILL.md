---
name: pixi-v8-cookbook
description: PixiJS v8 recipes for this template — Graphics path building (fill/stroke reset rules), text styles, sprites, containers and transforms, destroy semantics, and template display helpers. Use when drawing shapes, working with Graphics/Text/Sprite/Container APIs, or hitting shapes that do not render or stroke twice.
---

# PixiJS v8 cookbook (template flavor)

Import everything from `'pixi.js'` (v8 API; `Graphics` is the new path-based renderer).

## Template display helpers (`src/game/core/display/`)

- `createLabel(text, style?)` — arcade text: Titan One, white fill, black round-join stroke.
  Pass `{ stroke: null }` to drop the outline, `{ fontSize: 64 }`, `{ fill: 0xff0000 }` etc.
- `createImage(texture, { x, y, anchor, alpha })` — anchored sprite, default centered.
- Full-bleed backdrops (`createColorBackground` / `createTextureBackground`) — see
  `responsive-layout`.
- `ProgressBar` — `view`, `setProgress(0..1)`, `settle()`, `update(dt)` (used by preloader).

## Graphics (v8 gotchas)

```ts
const g = new Graphics();
g.rect(0, 0, 200, 20).fill(0xffffff);           // rect → fill
g.circle(100, 50, 12).fill(0xff0000);           // circle → fill

// Frame + inner line need two paths:
g.rect(x, y, w, h).stroke({ width: 4, color: 0xffffff });
g.moveTo(x, y).lineTo(x + w, y).stroke({ width: 4, color: 0xffffff });
```

- A `.fill()` / `.stroke()` call applies to the **current path and resets it**. Build the
  path for each shape, then fill/stroke it; do not stack shapes then expect one stroke.
- Redraw by `g.clear()` then rebuild the path (`clear()` keeps the object — set
  `g.context`/rebuild only when needed; don't recreate `Graphics` per frame).
- `roundRect`, `poly`, `ellipse`, `arc`, `moveTo/lineTo/bezierCurveTo` are available.

## Containers & transforms

- `position.set(x, y)`, `scale.set(sx, sy)`, `rotation` in **radians**, `alpha` 0..1,
  `visible`, `addChild`/`removeChild`.
- Later children draw on top; layer choice is in `responsive-layout`.
- Anchor only exists on `Sprite`/`Text` — for `Graphics`, position the path itself.
- Rotation/scale/position animate every frame without allocation; avoid `new` in `update`.

## Text

- Updating `.text` re-renders — fine for scores/rounds; don't recreate labels per frame.
- Give labels an anchor (`.anchor.set(0.5)`); positioning rules are in `responsive-layout`.

## Destroy & lifecycle

- `ScreenManager` destroys `world`/`ui` and their children on transition; anything you add
  under them is cleaned automatically.
- Anything added elsewhere or outside those containers must be destroyed yourself.
- `graphics.once('destroyed', unsubscribe)` is the template's pattern for resize cleanup
  (see `Background.ts`).

## Related skills

`gameplay-loop`, `game-feel`, `assets-and-fonts`, `pooling-and-perf`.
