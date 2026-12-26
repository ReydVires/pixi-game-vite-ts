---
name: audio
description: Add sound effects and music to this PixiJS template game — the AudioManager service and synthesised sound bank, WebAudio oscillator/noise blips vs sound files in public/assets, unlocking AudioContext on first gesture, mute toggle, volume tunables, and teardown. Use when asked for sound, sfx, music, mute, or audio problems on mobile.
---

# Audio

`context.audio` (`core/audio/AudioManager.ts`) already handles unlocking, volume, mute and
teardown. Add a sound by naming it in `SFX` and writing its recipe in `src/game/audio/sfx.ts`,
then `audio.play(SFX.name)`. There are no audio files. Choose deliberately:

- **WebAudio synth** (default recommendation): oscillator/noise blips for hit/wall/score —
  ~30 lines, no asset files.
- **Sound files**: drop in `public/assets/`, register in `ASSETS` (`assets-and-fonts`), load
  in the preloader. Costs zip bytes — keep them short and few.

## Rules

- Never create a second `AudioContext`; use `context.audio`.
- Sounds played before the first tap or keypress are dropped, by browser policy.
- Levels: `AUDIO_SETTINGS` in `config.ts`. Mute: `audio.toggleMuted()`, remembered across reloads.

## Related skills

`input-and-pause`, `persistence`.
