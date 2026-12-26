/** Settings shared by the dev/prod Vite configs and the dev launcher. */
export const PORT = 8080;
export const BASE = './';

/**
 * Chunk split that keeps the tiny entry from statically depending on the engine.
 * Isolates Vite's preload helper (shared by the entry and by pixi.js, which has
 * internal dynamic imports) and pixi itself.
 */
export function manualChunks(id) {
    if (id.includes('preload-helper')) return 'preload-helper';
    if (id.includes('node_modules/pixi.js')) return 'pixi';
}
