---
name: translations
description: Add, change or review on-screen text in this game, which must exist in both English and Indonesian — where a string goes (texts.ts Texts or Localized in config.ts), refreshing labels when the language switches, line lengths in the pixel font, plurals, Indonesian tone and terms, adding a language. Use when a change shows any new or reworded text (labels, buttons, dialogs, hints, weapon names, statistics), or when text stays in the wrong language, is missing a translation or runs off the screen.
---

# Translations

Every text the player can read ships in **English (`en`) and Indonesian (`id`) in the same
change**. Do not leave English in the `id` slot as a placeholder: the type-check accepts it, so
nobody will notice it is missing.

## Steps

1. **Pick the place.**
   | Text | Goes in |
   | --- | --- |
   | A sentence, title or button of a screen or dialog | `Texts` + both blocks of `TEXTS` in `src/game/texts.ts` |
   | The name or hint of a `config.ts` entry (weapon, fake-out, stage) | a `Localized` field there: `{ en: '…', id: '…' }` |
   | Symbols, bare numbers, language codes | no translation needed |
2. **Write whole sentences.** A text with a value in it is a function, ``(ms) => `You: ${ms} ms` ``.
   Never join translated pieces in a screen: word order differs between languages.
3. **Show it so it can change language** (next section).
4. **Check that it fits** in both languages (below).
5. **Look at it in both languages**, then finish with `verify-change`.

```ts
// texts.ts — interface Texts, then both languages
readonly bestReaction: (ms: number) => string;
/* en */ bestReaction: (ms) => `Best: ${ms} ms`,
/* id */ bestReaction: (ms) => `Tercepat: ${ms} ms`,
```

## Refresh on a language switch

The player can switch with `EN ID` or `L` between rounds, while text is already on screen.

- The duel's headline, detail, prompt and banner: `this.say((texts, language) => ({ … }))`.
  Read the texts **inside** the callback; a string built outside it stays in the old language.
- Anything else (a dialog, a HUD label): give it a method that sets **all** its text from
  `TEXTS[language]`, as `WeaponPicker.show()` and `CriticalShot.setText()` do, and call it from
  `setLanguage()` in `GameplayScreen`, which also runs once at start-up.
- Never compare or store a translated string to make a decision; use the state or an id.

## Fit

Nothing wraps, and every glyph is exactly `fontSize` wide. So a line fits when
`characters × fontSize` is no wider than its space; the outline adds another quarter of a glyph.
The screen is 768 wide; a panel is narrower. Limits for the existing labels are at the top of `texts.ts`.

- Count the longest line in **each** language with the largest realistic value. Indonesian is
  often the longer one.
- Too long? Reword it, or break the line with `\n` where there is room below. Do not shrink the
  font for one language.
- In a row with a label on the left and a number on the right, count both plus a gap.

This lists the longest line of every entry in `texts.ts` (Node 22.18 or newer):

```bash
node -e "import('./src/game/texts.ts').then(({ TEXTS }) => console.table(Object.fromEntries(
  Object.keys(TEXTS.en).map((key) => [key, Object.fromEntries(Object.entries(TEXTS).map(([lang, texts]) => {
    const text = typeof texts[key] === 'function' ? texts[key](8888, 8888, 8888) : texts[key];
    return [lang, Math.max(...text.split('\n').map((line) => line.length))];
  }))]))))"
```

It fills in `8888` for every value, so count by hand where a name goes in or numbers stay smaller.

## Indonesian wording

- Informal and short: the player is **kamu**, never *Anda*. Buttons and prompts are bare verbs
  (`Ketuk`, `Tahan`).
- No plural ending: `1 tembakan`, `3 tembakan`. Only English needs `count === 1 ? … : …`.
- Reuse the words already in the game:

  | English | Indonesian | English | Indonesian |
  | --- | --- | --- | --- |
  | win | menang | shot | tembakan |
  | best (record) | rekor | signal | aba-aba |
  | perfect | sempurna | fake, trick | tipuan |
  | clash | bentrok | opponent | lawan |
  | critical | kritis | lawman | sheriff |
  | foul | curang | gave up | menyerah |

- `LEVEL`, `REVOLVER`, `SHOTGUN` and `HEADSHOT!` stay as they are on purpose.
- Fake-out words must look like that language's signal; the rule is in `AGENT.md`, "Languages".
- Translate the meaning, not the words. If you are unsure of a phrase, say so in your summary so
  a speaker can check it.

## Adding a language

Add its code to `LANGUAGES` in `config.ts`, then fill in everything `yarn tsc --noEmit` reports.
Press Start 2P as bundled covers Western European letters only; other scripts need another font
(see `assets-and-fonts`). Widen `LANGUAGE_VIEW.tap` for the longer switch.

## Before you finish

- [ ] No readable text in quotes outside `texts.ts` and `Localized` fields.
- [ ] Every new text has a real Indonesian translation, and fits in both languages.
- [ ] With the new text on screen, `L` changes all of it (if the switch works there), and it
      is also right after reloading in the other language.
- [ ] `yarn tsc --noEmit` passes.

## Related skills

`ui-menus-hud`, `assets-and-fonts`, `persistence`, `verify-change`.
