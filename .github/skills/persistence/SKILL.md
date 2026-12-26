---
name: persistence
description: Persist and share durable game state in this PixiJS template — module store for high scores/settings, versioned localStorage key with schema validation, why Screen params are per-transition only, and where state should live relative to Game.ts. Use when adding high score, best score, settings, save/load, or state shared across screens.
---

# Persistence & durable state

## Where state lives

- **Per-transition only:** `screens.start(SCREENS.X, params)` → the screen's
  `init(context, params)`. Params do not persist once the screen is gone.
- **Across screens (runtime):** a small module store in `src/game/` (e.g.
  `src/game/store.ts`) exporting a plain object / functions. `ScreenContext` has no store
  field today; a module singleton is the least invasive option. Otherwise add a store in
  `Game.ts` and pass it through `ScreenContext` (a `core` change — keep the API stable).
- **Across sessions:** localStorage, written by that store.

## localStorage pattern

```ts
const KEY = 'pixi-pong:v1';

interface SaveData { bestScore: number; muted: boolean; }
const DEFAULTS: SaveData = { bestScore: 0, muted: false };

export function loadSave(): SaveData {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return { ...DEFAULTS };
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        return {
            bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : DEFAULTS.bestScore,
            muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULTS.muted,
        };
    } catch {
        return { ...DEFAULTS };
    }
}

export function save(data: SaveData): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
        // quota/private mode — ignore, state stays in memory
    }
}
```

- Version the key (`:v1`) and bump it when the shape changes; validate every field on read
  and fall back to defaults — never trust stored JSON.
- Read once, keep in memory, write on change (score reached, settings toggled);
  localStorage is synchronous — do not write every frame.
- Never store secrets or large blobs. Dev reset: `localStorage.clear()` in the console.
- Size: a few hundred bytes — negligible.

## Related skills

`gameplay-loop`, `audio`, `verify-change`.
