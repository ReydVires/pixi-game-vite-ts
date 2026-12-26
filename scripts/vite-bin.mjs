import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

/** Resolve the Vite CLI entry point without assuming a flat node_modules layout. */
export function viteBin() {
    return join(dirname(require.resolve('vite/package.json')), 'bin/vite.js');
}
