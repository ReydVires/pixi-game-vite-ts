import { Color, type ColorSource } from 'pixi.js';

/** Logical game resolution. Portrait by default. */
export const GAME_WIDTH = 768;
export const GAME_HEIGHT = 1024;

/** Center of the design resolution — handy for laying out UI. */
export const SCREEN_CENTER = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 };

/**
 * Viewport thresholds (in CSS pixels), measured against the *shortest* side
 * so the breakpoint doesn't flip when the device rotates.
 *
 * shortest < tablet  -> "mobile"
 * shortest < desktop -> "tablet"
 * otherwise          -> "desktop"
 */
export const BREAKPOINTS = { tablet: 600, desktop: 900 } as const;

/** Color shown before the first screen draws anything. */
export const CLEAR_COLOR: ColorSource = new Color('#1e1e1e');

/** Palette used by the screens. */
export const COLORS = {
    clear: 0x1e1e1e,
    white: 0xffffff,
    black: 0x000000,
    /**
     * Playfield ground, drawn by `PlayfieldGround` as a top-to-bottom gradient:
     * lit grass at the top of the field through to shaded grass at the bottom.
     */
    grassTop: 0x5fae52,
    grassMid: 0x35833f,
    grassDeep: 0x1d5433,
    /** Warm highlight the ground catches — the sun pool, and the rim of standing water. */
    grassSun: 0xc8e87a,
    /** Shadow tone for drifts and for ground sunk around a pond. */
    grassShade: 0x123f24,
    /** Standing water in the margins of the field. */
    water: 0x2e7f86,
    /** Lily pads resting on that water. */
    lily: 0x69b354,
    /** Hole mound / rim. */
    mound: 0x6b4a2f,
    /** Dark hole interior. */
    pit: 0x140d05,
    /**
     * Primary button: pond water, lifted off `water` so a white label stays
     * crisp over it. Green was the wrong instinct here — the field *is* green,
     * so a button in the ground's own hue would vanish into it, and the pink it
     * replaced belonged to no part of the habitat.
     */
    button: 0x2f9aa6,
    /** Secondary button: reeds and bank shade, for the quieter choice in a panel. */
    buttonAlt: 0x2b4a52,
    /** Capy blush, the timer ring and score sparkles — not buttons. */
    accent: 0xff7aa2,
    /** Stars and bonus points. */
    star: 0xffd166,
    /** Hazards and penalties. */
    hazard: 0xff5a5f,
    /** Night sky the finale's fireworks play against. */
    sky: 0x0a0f24,
} as const;

/** Unique keys used with `ScreenManager.register` and `ScreenManager.start`. */
export const SCREENS = {
    Preloader: 'Preloader',
    MainMenu: 'MainMenu',
    Play: 'Play',
    LevelSelect: 'LevelSelect',
    Celebration: 'Celebration',
    Letter: 'Letter',
} as const;

/** Bundled text face. The preloader loads it before any label is created. */
export const FONT_FAMILY = 'Titan One';

/**
 * The game's name, drawn as text wherever a logo would sit.
 *
 * There is no logo file: the preloader, the menu and the HTML splash all set
 * this string in the display face. The splash cannot import it, so that one
 * copy in `index.html` is kept in step by hand.
 */
export const TITLE = 'My vs. Capy';

/**
 * Registry of static assets. Keep every alias/path here so it is easy to swap.
 *
 * Empty on purpose: the wetland, both by day and by night, the playfield ground
 * and the wordmark are all drawn in code rather than shipped as pictures, so
 * the game has no pictures to fetch. It stays declared because it is the
 * extension point — list a file here and the preloader will fetch it, which is
 * what makes `assets.texture()` safe wherever a screen reaches for it.
 */
export const ASSETS = {} as const;

/**
 * Registry of bundled web fonts. Drop a `.woff2` into `public/assets/fonts/`
 * and list it here, then `await assets.loadFont(...)` before creating text.
 */
export const FONTS = {
    display: {
        alias: 'font-display',
        src: 'assets/fonts/titan-one.woff2',
        family: FONT_FAMILY,
    },
} as const;

/**
 * Audio defaults.
 *
 * Sounds are synthesised rather than loaded (see `core/audio/synth.ts` and
 * `audio/sfx.ts`), so there is nothing to ship and no preloading to do. To add
 * recorded sounds instead, register them with `audio.load({ alias, src })` and
 * put the files in `public/assets/audio/`.
 */
export const AUDIO_SETTINGS = {
    /** Master level, 0..1. */
    masterVolume: 0.8,
    /** Level of the effects bus, relative to master. */
    sfxVolume: 1,
    /** Start muted? Read from storage first if the player has chosen before. */
    muted: false,
    /** Where the player's own volume/mute choice is remembered. */
    storageKey: 'whack-a-capy:audio',
} as const;

/**
 * The personal half of the finale — edit the words, not the code.
 *
 * `gift` is optional in practice: drop a picture at `public/assets/gift.png`
 * and it is used as-is. Until then the celebration draws its own present box,
 * so a missing file can never break the ending.
 */
export const CELEBRATION = {
    /** Small line above the title. */
    name: 'Iranee Anandar, my ak',
    title: 'Happy Birthday!',
    message: 'My favorite person, here is your special message.',
    gift: 'assets/gift.png',

    /**
     * The letter behind the "Read the letter" button.
     *
     * One string per entry, `''` for a blank gap. A long entry wraps onto as
     * many lines as it needs and the screen scrolls, so a note can run as long
     * as it likes. Numbered entries are split one per entry so each sits on its
     * own line; anything longer is left to wrap.
     */
    letterTitle: 'Dear Iranee Anandar,',
    letter: [
        'Here is 29 things I like about you, and the activity love to play with:',
        '',
        '1. I like when you\'re clingy',
        '2. I like your vibes when at Timezone',
        '3. I like how excited you\'re at play drum, and dance together',
        '4. I like you reminder to ask pray before bed',
        '5. I like when you ok to night ride with Saep :p',
        '6. I like the way you listen my comment about any-talk',
        '7. I like when you spamming capy',
        '8. I like the reaction "yeay" of you',
        '9. I like how you treat back on me',
        '10. I like how you plan the activity with me',
        '11. I like you with casual outfit at mall ( -jacket )',
        '12. I like when you curious to find about coffee place',
        '13. I like your message more when come from handwritten',
        '14. I like that you feel really being you with me',
        '15. I like that when you carry a bag charm',
        '16. I like when you talk excited about life update',
        '17. I like how "surprisingly" patience you\'re',
        '18. I like you want make us work and see the struggle',
        '19. I like the way you look at me for sip of coffee',
        '20. I like the silly face after I capture you on FaceTime :p',
        '21. I like how expressive you are when we do karaoke',
        '22. I like when you do first bite gelato',
        '23. I like when you handover me the tumbler for drink',
        '24. I like the silent moment of you without any conflict',
        '25. I like when we discover new exploration place together',
        '26. I like the consistent of your two mode',
        '27. I like you spoke out all at first and front to be discuss',
        '28. I like the trust you\'re, despite of feel torn',
        '29. I like you, just the way you\'re',
    ],
} as const;

/**
 * What the combo ladder shouts at each step up, keyed by multiplier.
 *
 * The shout replaces nothing: a milestone keeps its sparks and its score, and
 * gets this on top. There is no entry for x1, because the ladder starts there.
 * A ladder longer than the table still gets its kick, just no word.
 *
 * Content, like `CELEBRATION`: edit the words, not the code.
 */
export const COMBO_WORDS: Record<number, string> = {
    2: 'NICE!',
    3: 'GREAT!',
    4: 'AWESOME!',
    6: 'UNSTOPPABLE!',
    9: 'CAPY MASTER!',
    12: 'CAPY LEGEND!',
    14: 'KEEP UP!',
    20: 'UNBEATABLE!',
};

/**
 * What a landed tap shouts, keyed by outcome.
 *
 * A hit is already answered with sparks, a flash and a score; the word is the
 * sound effect the screen cannot play. `downed` is every finish, `wound` is a
 * tough or runner that survived, and `hazard` is what tapping a bomb gets you.
 * Each list is dealt in shuffled rounds, so variety is built in.
 *
 * Content, like `COMBO_WORDS`: edit the words, not the code.
 */
export const HIT_WORDS = {
    downed: ['WHACK!', 'POW!', 'BHAP!', 'BONK!', 'SMACK!', 'KAPOW!', 'WHAM!'],
    wound: ['THUNK!', 'CLUNK!', 'DOINK!', 'TOK!'],
    hazard: ['OUCH!', 'AWW!', 'UPSS!', 'KABOOM!', 'BOOM!'],
} as const;

export type HitWordKind = keyof typeof HIT_WORDS;
