---
name: assets-and-fonts
description: Add or load textures, images and web fonts in this PixiJS template — register in config.ts ASSETS/FONTS, preload in PreloaderScreen with progress, sync access via assets.texture(), and the font-before-text rule. Use when adding sprites, images, fonts, preloading, or fixing text that renders in a fallback font.
---

# Assets & fonts

## Flow (never hard-code paths)

1. Put the file under `public/` (e.g. `public/assets/sprite.png`).
2. Register it in `src/game/config.ts`:

```ts
export const ASSETS = {
    sprite: { alias: 'sprite', src: 'assets/sprite.png' },
} as const;
```

3. `PreloaderScreen` loads every `ASSETS` entry before Gameplay starts, so there is nothing to add there.

4. Sync access later in any screen:

```ts
import { Sprite } from 'pixi.js';
const sprite = new Sprite(assets.texture(ASSETS.sprite));
sprite.anchor.set(0.5);
sprite.position.set(100, 100);
world.addChild(sprite);
```

`assets.load()` caches by alias and returns the same `Texture` on repeat calls.

## Fonts

- `FONT_FAMILY` (Press Start 2P) and `FONTS.display` are already registered; the preloader
  calls `await assets.loadFont(FONTS.display)`.
- **Text created before the font loads falls back silently.** Do not create `Text` /
  `createLabel` in `PreloaderScreen` before `loadFont` resolves; a new screen is safe
  because the preloader only transitions after loading.
- Keep `fontSize` a multiple of `FONT_GRID` (8), or the pixel glyphs blur.
- To change the face: drop a `.woff2` in `public/assets/fonts/`, add a `FONTS` entry with
  `{ alias, src, family }`, update `FONT_FAMILY`, keep the licence file alongside.

## Asset weight

Everything under `public/` ships in the build. Prefer `Graphics` drawing and SVG over
bitmaps and reuse one texture; the bundled `press-start-2p.woff2` is ~12 KB.

## Related skills

`pixi-v8-cookbook`, `verify-change`, `build-and-deploy`.
