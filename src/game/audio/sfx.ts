import type { AudioManager, SoundRecipe } from '../core/audio/AudioManager';
import { noise, tone } from '../core/audio/synth';

/**
 * Every sound the game makes, by name. Screens call `audio.play(SFX.gunshot)`
 * and never a recipe, so a sound can be re-voiced, or swapped for a recorded
 * file with `audio.load()`, without touching them.
 */
export const SFX = {
    gunshot: 'gunshot',
    hit: 'hit',
    unlock: 'unlock',
    rustle: 'rustle',
    crow: 'crow',
    bell: 'bell',
    slam: 'slam',
    gunDrop: 'gunDrop',
    badge: 'badge',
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

    /** The bullet landing: a dull thud with a short ricochet ring. Sits under the gunshot. */
    [SFX.hit]: (ctx, out, { volume, rate }) => {
        tone(ctx, out, { wave: 'sine', freq: 240, freqTo: 60, ms: 130, gain: 0.3 * volume, rate, delay: 25 });
        tone(ctx, out, { wave: 'triangle', freq: 2300, freqTo: 1100, ms: 260, gain: 0.07 * volume, rate, delay: 40 });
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
};

/** Hand the whole bank to the audio manager, once, at startup. */
export function registerSfx(audio: AudioManager): void {
    audio.registerAll(SFX_RECIPES);
}
