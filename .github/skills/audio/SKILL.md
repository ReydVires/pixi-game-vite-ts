---
name: audio
description: Add sound effects and music to this PixiJS template game (no audio exists yet) — WebAudio oscillator/noise blips vs sound files in public/assets, unlocking AudioContext on first gesture, mute toggle, volume tunables, and teardown. Use when asked for sound, sfx, music, mute, or audio problems on mobile.
---

# Audio

The template ships **no audio code and no audio files**. Choose deliberately:

- **WebAudio synth** (default recommendation): oscillator/noise blips for hit/wall/score —
  ~30 lines, no asset files.
- **Sound files**: drop in `public/assets/`, register in `ASSETS` (`assets-and-fonts`), load
  in the preloader. Costs zip bytes — keep them short and few.

## Unlock on first gesture

Browsers block audio until a user gesture. Create or resume the `AudioContext` inside the
first `pointerdown` / `keydown` handler (reuse `PointerInput.once` or
`keyboard.onKeyDown`):

```ts
private unlock(): void {
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
}
```

## Suggested shape

- `src/game/audio/Audio.ts` — small service: `unlock()`, `blip({ freq, dur, type })`,
  `mute` flag, `dispose()`. Create once in `Game.ts` (like `AssetLoader`) and pass/inject;
  or a module singleton if only gameplay needs it.
- Tunables in `src/game/config.ts`: `AUDIO = { master: 0.5, hit: 0.4, score: 0.6 } as const`.
- `blip`: `OscillatorNode` → `GainNode` (short linear/exponential decay) → destination;
  `osc.start(); osc.stop(now + dur)` stops and GCs itself. For noise use a tiny
  `AudioBuffer` of random samples.
- Mute: `audio.master.gain.value = muted ? 0 : volume`; persist the flag (`persistence`),
  toggle via keyboard (see `input-and-pause`) and a HUD indicator.

## Cleanup

- `dispose()`: stop any looping sources, disconnect nodes, `ctx.close()` — call from
  `Game.destroy()` or the owning screen's `destroy()`.
- Never create a second `AudioContext` per screen; never leave pending timers after
  `destroy()`.

## Related skills

`input-and-pause`, `persistence`.
