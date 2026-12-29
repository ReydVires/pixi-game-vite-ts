import type { AudioManager, LoopRecipe, SoundRecipe } from '../core/audio/AudioManager';
import { drone, noise, tone, wind } from '../core/audio/synth';

/**
 * Every sound the game makes, by name. Screens call `audio.play(SFX.gunshot)`
 * and never a recipe, so a sound can be re-voiced, or swapped for a recorded
 * file with `audio.load()`, without touching them.
 */
export const SFX = {
    gunshot: 'gunshot',
    rifleShot: 'rifleShot',
    shotgunShot: 'shotgunShot',
    goldenShot: 'goldenShot',
    hellfireShot: 'hellfireShot',
    hit: 'hit',
    headshot: 'headshot',
    clang: 'clang',
    coins: 'coins',
    blaze: 'blaze',
    bodyFall: 'bodyFall',
    unlock: 'unlock',
    rustle: 'rustle',
    crow: 'crow',
    bell: 'bell',
    slam: 'slam',
    gunDrop: 'gunDrop',
    badge: 'badge',
    ready: 'ready',
    rifleReady: 'rifleReady',
    shotgunReady: 'shotgunReady',
    click: 'click',
    heartbeat: 'heartbeat',
} as const;

export type SfxName = (typeof SFX)[keyof typeof SFX];

/** The recipes behind those names, all synthesised: there is no audio to download. */
export const SFX_RECIPES: Record<SfxName, SoundRecipe> = {
    /** A revolver in an empty street: crack, boom, then the shot coming back off the buildings. */
    [SFX.gunshot]: (ctx, out, { volume, rate }) => {
        // The crack: bright and over at once. This is what makes it a gun.
        noise(ctx, out, { ms: 70, cutoff: 9000, cutoffTo: 1800, gain: 0.55 * volume, rate });
        tone(ctx, out, { wave: 'square', freq: 900, freqTo: 90, ms: 45, attack: 0.001, gain: 0.16 * volume, rate });

        // The boom: powder and chest thump under it.
        noise(ctx, out, { ms: 650, cutoff: 2200, cutoffTo: 220, gain: 0.5 * volume, rate });
        tone(ctx, out, { wave: 'sine', freq: 170, freqTo: 38, ms: 420, attack: 0.002, gain: 0.55 * volume, rate });

        // The echoes, each duller and quieter than the last.
        noise(ctx, out, { ms: 600, cutoff: 1500, cutoffTo: 300, gain: 0.3 * volume, rate, delay: 150 });
        noise(ctx, out, { ms: 800, cutoff: 1000, cutoffTo: 200, gain: 0.2 * volume, rate, delay: 330 });
    },

    /** A rifle: a whip-thin crack with hardly any boom, then the bullet whining off down the valley. */
    [SFX.rifleShot]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 45, cutoff: 14000, cutoffTo: 5000, gain: 0.75 * volume, rate });
        tone(ctx, out, { wave: 'square', freq: 2400, freqTo: 260, ms: 60, attack: 0.001, gain: 0.22 * volume, rate });
        tone(ctx, out, { wave: 'sine', freq: 230, freqTo: 80, ms: 130, attack: 0.002, gain: 0.35 * volume, rate });

        tone(ctx, out, { wave: 'triangle', freq: 3400, freqTo: 850, ms: 620, attack: 0.03, gain: 0.09 * volume, rate, delay: 40 });

        // Sharp slaps far apart: the shot carries a long way.
        for (const [delay, level] of [[260, 0.3], [560, 0.17], [900, 0.09]]) {
            noise(ctx, out, { ms: 260, cutoff: 4200, cutoffTo: 900, gain: level * volume, rate, delay });
        }
    },

    /** A shotgun: both barrels, one wide, deep blast that rolls on, then buckshot pattering down. */
    [SFX.shotgunShot]: (ctx, out, { volume, rate }) => {
        for (const [delay, level] of [[0, 1], [28, 0.7]]) {
            noise(ctx, out, { ms: 240, cutoff: 3200, cutoffTo: 500, gain: 0.85 * level * volume, rate, delay });
            tone(ctx, out, { wave: 'sine', freq: 115, freqTo: 28, ms: 650, attack: 0.003, gain: 0.6 * level * volume, rate, delay });
        }
        // Mid growl, so it is still the biggest gun on a phone speaker.
        tone(ctx, out, { wave: 'sawtooth', freq: 300, freqTo: 55, ms: 260, attack: 0.002, gain: 0.34 * volume, rate });
        noise(ctx, out, { ms: 950, cutoff: 900, cutoffTo: 90, gain: 0.7 * volume, rate, delay: 90 });

        for (const [delay, freq] of [[230, 2500], [275, 3100], [335, 2200], [380, 2800], [460, 2400], [560, 2900]]) {
            tone(ctx, out, { wave: 'triangle', freq, freqTo: freq * 0.7, ms: 28, attack: 0.001, gain: 0.12 * volume, rate, delay });
        }
    },

    /** The golden gun: a heavy revolver that leaves a bright chord ringing in the air. */
    [SFX.goldenShot]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 80, cutoff: 10000, cutoffTo: 2200, gain: 0.5 * volume, rate });
        noise(ctx, out, { ms: 420, cutoff: 1800, cutoffTo: 200, gain: 0.4 * volume, rate });
        tone(ctx, out, { wave: 'sine', freq: 190, freqTo: 42, ms: 360, attack: 0.002, gain: 0.5 * volume, rate });

        const chord = [[1319, 0.15, 1000], [1661, 0.12, 900], [1976, 0.11, 800], [2637, 0.08, 650]];
        chord.forEach(([freq, gain, ms], i) => {
            tone(ctx, out, { wave: 'triangle', freq, ms, attack: 0.002, gain: gain * volume, rate, delay: 20 + i * 14 });
        });
    },

    /** Hellfire: a cannon of a revolver with a growl that slides down into the ground. */
    [SFX.hellfireShot]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 90, cutoff: 7000, cutoffTo: 1200, gain: 0.6 * volume, rate });
        noise(ctx, out, { ms: 700, cutoff: 1600, cutoffTo: 140, gain: 0.55 * volume, rate });
        tone(ctx, out, { wave: 'sine', freq: 140, freqTo: 30, ms: 600, attack: 0.002, gain: 0.55 * volume, rate });
        // A tritone, so it sounds wrong next to the golden gun's chord. High enough for a phone speaker.
        for (const freq of [440, 622]) {
            tone(ctx, out, { wave: 'sawtooth', freq, freqTo: freq / 5, ms: 520, attack: 0.004, gain: 0.13 * volume, rate, delay: 25 });
        }
    },

    /** The bullet landing: a dull thud with a short ricochet ring. Sits under the gunshot. */
    [SFX.hit]: (ctx, out, { volume, rate }) => {
        tone(ctx, out, { wave: 'sine', freq: 240, freqTo: 60, ms: 130, gain: 0.3 * volume, rate, delay: 25 });
        tone(ctx, out, { wave: 'triangle', freq: 2300, freqTo: 1100, ms: 260, gain: 0.07 * volume, rate, delay: 40 });
    },

    /** A perfect shot: a hard metallic ring over a sinking boom, filling the black screen. */
    [SFX.headshot]: (ctx, out, { volume, rate }) => {
        tone(ctx, out, { wave: 'square', freq: 1760, ms: 90, attack: 0.001, gain: 0.1 * volume, rate, delay: 120 });
        tone(ctx, out, { wave: 'triangle', freq: 2637, ms: 620, attack: 0.001, gain: 0.14 * volume, rate, delay: 120 });
        tone(ctx, out, { wave: 'sine', freq: 110, freqTo: 32, ms: 800, attack: 0.01, gain: 0.4 * volume, rate, delay: 120 });
    },

    /** Two bullets meeting: a sharp crack, then clashing metal partials that ring on. */
    [SFX.clang]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 60, cutoff: 10000, cutoffTo: 2500, gain: 0.4 * volume, rate });
        const partials = [[1180, 0.2, 900], [1867, 0.15, 700], [2790, 0.12, 520], [4130, 0.07, 300]];
        for (const [freq, gain, ms] of partials) {
            tone(ctx, out, { wave: 'triangle', freq, ms, attack: 0.001, gain: gain * volume, rate });
        }
        tone(ctx, out, { wave: 'sine', freq: 150, freqTo: 45, ms: 300, attack: 0.002, gain: 0.35 * volume, rate });
    },

    /** Coins spilling on hard ground: bright clinks that thin out. */
    [SFX.coins]: (ctx, out, { volume, rate }) => {
        [2093, 2637, 2349, 3136, 2794, 2093, 3520, 2637].forEach((freq, i) => {
            const delay = 60 + i * 55 + i * i * 9;
            tone(ctx, out, { wave: 'triangle', freq, ms: 130, attack: 0.001, gain: 0.24 * (1 - i * 0.08) * volume, rate, delay });
        });
    },

    /** Going up in flames: a whoosh that swells, then crackles out. */
    [SFX.blaze]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 420, cutoff: 500, cutoffTo: 2600, gain: 0.35 * volume, rate });
        noise(ctx, out, { ms: 800, cutoff: 1800, cutoffTo: 300, gain: 0.3 * volume, rate, delay: 180 });
        for (const [delay, level] of [[260, 1], [340, 0.6], [470, 0.9], [560, 0.5], [720, 0.7], [880, 0.4]]) {
            noise(ctx, out, { ms: 22, cutoff: 6000, cutoffTo: 2400, gain: 0.3 * level * volume, rate, delay });
        }
    },

    /** A body landing on its back in the dirt, with a softer bounce. */
    [SFX.bodyFall]: (ctx, out, { volume, rate }) => {
        for (const [delay, level] of [[0, 1], [200, 0.35]]) {
            tone(ctx, out, { wave: 'sine', freq: 120, freqTo: 45, ms: 170, attack: 0.002, gain: 0.5 * level * volume, rate, delay });
            noise(ctx, out, { ms: 200, cutoff: 900, cutoffTo: 150, gain: 0.45 * level * volume, rate, delay });
        }
    },

    /** A weapon earned: a quick rising arpeggio, held back until the gunshot has died down. */
    [SFX.unlock]: (ctx, out, { volume, rate }) => {
        [392, 523, 659, 784].forEach((freq, i) => {
            const ms = i === 3 ? 420 : 110;
            tone(ctx, out, { wave: 'square', freq, ms, gain: 0.12 * volume, rate, delay: 450 + i * 95 });
        });
    },

    /** A feint: cloth and leather as the hand jumps to the holster. */
    [SFX.rustle]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 90, cutoff: 1400, cutoffTo: 500, gain: 0.3 * volume, rate });
        noise(ctx, out, { ms: 60, cutoff: 2600, cutoffTo: 900, gain: 0.16 * volume, rate, delay: 60 });
    },

    /** Two rasping caws, each falling in pitch. */
    [SFX.crow]: (ctx, out, { volume, rate }) => {
        for (const delay of [0, 270]) {
            tone(ctx, out, { wave: 'sawtooth', freq: 780, freqTo: 480, ms: 210, attack: 0.02, gain: 0.13 * volume, rate, delay });
            tone(ctx, out, { wave: 'square', freq: 830, freqTo: 510, ms: 190, attack: 0.02, gain: 0.06 * volume, rate, delay });
            noise(ctx, out, { ms: 180, cutoff: 3200, cutoffTo: 1200, gain: 0.12 * volume, rate, delay });
        }
    },

    /** One toll of the church bell: a few clashing partials with a long tail. */
    [SFX.bell]: (ctx, out, { volume, rate }) => {
        const partials = [[220, 0.2, 1500], [440, 0.16, 1200], [523, 0.12, 900], [1108, 0.06, 500]];
        for (const [freq, gain, ms] of partials) {
            tone(ctx, out, { wave: 'sine', freq, ms, attack: 0.002, gain: gain * volume, rate });
        }
    },

    /** A door slamming, with one rattle on the rebound. */
    [SFX.slam]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 160, cutoff: 1800, cutoffTo: 200, gain: 0.5 * volume, rate });
        tone(ctx, out, { wave: 'sine', freq: 130, freqTo: 55, ms: 180, attack: 0.002, gain: 0.4 * volume, rate });
        noise(ctx, out, { ms: 80, cutoff: 1200, cutoffTo: 300, gain: 0.18 * volume, rate, delay: 150 });
    },

    /** A revolver dropped in the dirt: a clank and a smaller bounce. */
    [SFX.gunDrop]: (ctx, out, { volume, rate }) => {
        for (const [delay, level] of [[0, 1], [130, 0.45]]) {
            tone(ctx, out, { wave: 'triangle', freq: 1250, freqTo: 700, ms: 90, attack: 0.001, gain: 0.2 * level * volume, rate, delay });
            noise(ctx, out, { ms: 70, cutoff: 1500, cutoffTo: 400, gain: 0.3 * level * volume, rate, delay });
        }
    },

    /** The glint of a star: two high, clean notes. */
    [SFX.badge]: (ctx, out, { volume, rate }) => {
        tone(ctx, out, { wave: 'triangle', freq: 1319, ms: 160, gain: 0.16 * volume, rate });
        tone(ctx, out, { wave: 'triangle', freq: 1976, ms: 420, gain: 0.16 * volume, rate, delay: 70 });
    },

    /** Getting ready: the cylinder ticks round, slowing down, then the hammer is pulled back. */
    [SFX.ready]: (ctx, out, { volume, rate }) => {
        for (let i = 0; i < 6; i++) {
            const delay = i * 45 + i * i * 5;
            noise(ctx, out, { ms: 18, cutoff: 5000, cutoffTo: 2000, gain: 0.32 * volume, rate, delay });
            tone(ctx, out, { wave: 'triangle', freq: 1500, freqTo: 1100, ms: 22, attack: 0.001, gain: 0.2 * volume, rate, delay });
        }
        for (const [delay, freq, level] of [[520, 900, 0.8], [600, 620, 1]]) {
            noise(ctx, out, { ms: 45, cutoff: 3800, cutoffTo: 900, gain: 0.5 * level * volume, rate, delay });
            tone(ctx, out, { wave: 'square', freq, freqTo: freq * 0.6, ms: 45, attack: 0.001, gain: 0.16 * level * volume, rate, delay });
        }
    },

    /** The rifle's lever thrown down and back up. */
    [SFX.rifleReady]: (ctx, out, { volume, rate }) => {
        for (const [delay, freq] of [[60, 1300], [150, 950], [420, 1500], [500, 800]]) {
            noise(ctx, out, { ms: 40, cutoff: 5200, cutoffTo: 1400, gain: 0.42 * volume, rate, delay });
            tone(ctx, out, { wave: 'triangle', freq, freqTo: freq * 0.6, ms: 45, attack: 0.001, gain: 0.26 * volume, rate, delay });
        }
    },

    /** The shotgun racked: chk-chk, each a scrape into a heavy stop. */
    [SFX.shotgunReady]: (ctx, out, { volume, rate }) => {
        for (const [delay, freq] of [[80, 420], [380, 300]]) {
            noise(ctx, out, { ms: 130, cutoff: 1500, cutoffTo: 3200, gain: 0.32 * volume, rate, delay });
            noise(ctx, out, { ms: 80, cutoff: 3000, cutoffTo: 500, gain: 0.6 * volume, rate, delay: delay + 95 });
            tone(ctx, out, { wave: 'square', freq, freqTo: freq * 0.5, ms: 70, attack: 0.001, gain: 0.2 * volume, rate, delay: delay + 95 });
        }
    },

    /** The signal: one hard, bright click, at once. Nothing else may sound like it. */
    [SFX.click]: (ctx, out, { volume, rate }) => {
        noise(ctx, out, { ms: 35, cutoff: 11000, cutoffTo: 3500, gain: 0.8 * volume, rate });
        tone(ctx, out, { wave: 'square', freq: 3000, freqTo: 1900, ms: 40, attack: 0.001, gain: 0.34 * volume, rate });
        tone(ctx, out, { wave: 'triangle', freq: 4200, ms: 110, attack: 0.001, gain: 0.12 * volume, rate });
    },

    /** One heartbeat, lub-dub. The upper thump is there for phone speakers, which can't play the low one. */
    [SFX.heartbeat]: (ctx, out, { volume, rate }) => {
        for (const [delay, level] of [[0, 1], [170, 0.7]]) {
            tone(ctx, out, { wave: 'sine', freq: 95, freqTo: 45, ms: 170, attack: 0.004, gain: 0.5 * level * volume, rate, delay });
            tone(ctx, out, { wave: 'triangle', freq: 420, freqTo: 180, ms: 110, attack: 0.003, gain: 0.26 * level * volume, rate, delay });
            noise(ctx, out, { ms: 80, cutoff: 900, cutoffTo: 250, gain: 0.3 * level * volume, rate, delay });
        }
    },
};

/** Sounds that go on until told otherwise. Fade them with `audio.setLoop(LOOPS.wind, level, ms)`. */
export const LOOPS = {
    wind: 'wind',
    dread: 'dread',
} as const;

export type LoopName = (typeof LOOPS)[keyof typeof LOOPS];

export const LOOP_RECIPES: Record<LoopName, LoopRecipe> = {
    /** The empty street. */
    [LOOPS.wind]: (ctx, out) => wind(ctx, out, { freq: 520, bend: 220, gain: 0.35 }),
    /** Two low notes a semitone apart, throbbing against each other. */
    [LOOPS.dread]: (ctx, out) => drone(ctx, out, { freqs: [110, 116.5], cutoff: 480, gain: 0.12 }),
};

/** Hand the whole bank to the audio manager, once, at startup. */
export function registerSfx(audio: AudioManager): void {
    audio.registerAll(SFX_RECIPES);
    for (const [name, recipe] of Object.entries(LOOP_RECIPES)) audio.registerLoop(name, recipe);
}
