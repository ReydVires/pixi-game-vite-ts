import { LOOPS, SFX } from '../audio/sfx';
import { SUSPENSE } from '../config';
import type { AudioManager } from '../core/audio/AudioManager';
import type { Component } from '../core/entities/Component';
import { lerp } from '../rules/random';

/**
 * The sound under a duel: wind between rounds, then a swelling drone and a
 * quickening heartbeat while waiting, then sudden silence on the signal.
 *
 * It is never told when the signal is due, so it can't give it away: every wait
 * sounds the same up to the moment it ends.
 */
export class Suspense implements Component {
    /** How long the build-up has run, or `null` when there is none. */
    private waited: number | null = null;
    private nextBeat = 0;

    constructor(private readonly audio: AudioManager) {}

    /** Between rounds: only the wind. */
    calm(): void {
        this.waited = null;
        this.audio.setLoop(LOOPS.wind, SUSPENSE.wind.level, SUSPENSE.wind.fadeMs);
        this.audio.setLoop(LOOPS.dread, 0, SUSPENSE.cutMs);
    }

    /** The wait begins. */
    build(): void {
        this.waited = 0;
        this.nextBeat = SUSPENSE.heartbeat.firstMs;
        this.audio.setLoop(LOOPS.wind, SUSPENSE.wind.level, SUSPENSE.wind.fadeMs);
        this.audio.setLoop(LOOPS.dread, SUSPENSE.dread.level, SUSPENSE.dread.fadeMs);
    }

    /** Dead silence. */
    cut(): void {
        this.waited = null;
        this.audio.setLoop(LOOPS.wind, 0, SUSPENSE.cutMs);
        this.audio.setLoop(LOOPS.dread, 0, SUSPENSE.cutMs);
    }

    update(dt: number): void {
        if (this.waited === null) return;
        this.waited += dt;
        if (this.waited < this.nextBeat) return;

        const { gapMs, rampMs, volume } = SUSPENSE.heartbeat;
        this.audio.play(SFX.heartbeat, { volume });
        this.nextBeat = this.waited + lerp(gapMs[0], gapMs[1], Math.min(this.waited / rampMs, 1));
    }

    destroy(): void {
        this.cut();
    }
}
