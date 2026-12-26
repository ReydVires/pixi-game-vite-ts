---
name: build-and-deploy
description: Produce and ship the production build of this PixiJS template game — yarn build/build-nolog output, dist contents, relative base './' for subpath hosts, manualChunks for pixi, previewing the built output locally, pre-deploy checklist, and deploying to static hosts like Firebase Hosting, GitHub Pages, Netlify or Vercel. Use when building for release, deploying, configuring hosting, or checking the production bundle.
---

# Build & deploy

## Commands

| Command | What it does |
|---|---|
| `yarn build` / `yarn build-nolog` | Both run `vite build --config vite/config.prod.mjs` (identical today); output in `dist/` (git-ignored) |
| `yarn vite preview --config vite/config.prod.mjs` | Serve the existing `dist/` locally (default port 4173) |

**The build does not type-check** — the gate is the `verify-change` Definition of Done.

## What the build produces (`vite/config.prod.mjs`)

- `base: './'` — relative URLs, so `dist/` works from any subpath (GitHub Pages project
  sites, Firebase subpaths). Only switch to `'/'` if hosting at a domain root.
- `manualChunks`: isolates `pixi` (~600 KB) and the Vite `preload-helper` chunk, so the
  tiny entry does not statically pull the engine — `src/main.ts` lazy-imports
  `./game/Game` and `#splash` paints before the engine loads. Keep both when touching
  the build config.
- `minify: 'terser'` (2 passes, mangles, drops comments), `logLevel: 'warning'`.
- Dev-only code is stripped from prod: `window.game` and the `G` DesignGuideline overlay
  disappear (`import.meta.env.DEV`).

## Preview the real build before shipping

```bash
yarn build-nolog
yarn vite preview --config vite/config.prod.mjs     # http://localhost:4173
```

Run the `verify-change` steps first, then check the preview. Do not deploy based on the
dev server alone — preview exercises the bundled/minified chunking and relative asset
paths.

## Pre-deploy checklist

Beyond the `verify-change` smoke checklist, on the preview build:

- Assets and fonts return 200 in Network — relative `base: './'` paths resolve.
- `window.game` is `undefined` and pressing `G` does nothing (dev-only code stripped).
- Hard refresh (Ctrl/Cmd+Shift+R) works — there is no router, so no rewrite rules needed.
- `dist/` contains `index.html`, `assets/*` (hashed), `style.css`, favicon, fonts, etc. —
  deploy the **whole folder**.

## Hosting

- Any static host works — no server code: Firebase Hosting, GitHub Pages, Netlify, Vercel,
  Cloudflare Pages. Publish directory = `dist`, no build command override needed
  (`yarn build-nolog`).
- **Firebase:** a `.firebase/` local cache dir may exist, but there is **no committed
  `firebase.json`**. Either run `firebase init hosting` (public dir `dist`, single-page
  app: No) or add:

  ```json
  { "hosting": { "public": "dist", "ignore": ["firebase.json", "**/.*", "**/node_modules/**"] } }
  ```

  Then `firebase deploy --only hosting`.
- **GitHub Pages:** `base: './'` already works for project pages; publish `dist` (branch or
  Actions artifact). Do not commit `dist/` — it is git-ignored.
- **CI (optional):** `corepack enable` → `yarn` → run the `verify-change` DoD → upload
  `dist`.

## Caching & gotchas

- Vite hashes asset filenames (`pixi-Bi8LCtv8.js`) → cache `assets/*` aggressively
  (immutable); serve `index.html` with no/short cache so deploys are picked up.
- Built on macOS: `.DS_Store` files can end up in `dist/` — exclude them from upload
  (`**/.*` in host ignore lists or a clean step).
- Do not commit `dist/` or `.firebase/`.

## Related skills

`verify-change`, `assets-and-fonts`.
