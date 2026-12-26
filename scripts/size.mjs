#!/usr/bin/env node
/**
 * Bundle size report for `yarn size`.
 *
 * Runs the production build, then reports raw and gzipped size of every file in
 * dist/ (gzip -9 as the zip estimate). Files in the Pixi engine chunks are
 * totalled separately because they are a fixed cost; everything else is the
 * game's own footprint, watched against the 13 KB nice-to-have target.
 *
 * Dotfiles (.DS_Store etc.) are skipped so they never count toward the zip.
 * The target is advisory only — the script never exits non-zero for being over.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const OWN_TARGET = 13 * 1024;

/** Engine chunks (fixed cost) — excluded from the game's own footprint. */
const ENGINE = /^(pixi|preload-helper)-.*\.js$/;
/** Shipped code — the only files counted as `code`. */
const CODE = /\.(js|html|css)$/i;

function walk(dir) {
    const files = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) files.push(...walk(full));
        else files.push(full);
    }
    return files;
}

const kb = (bytes) => `${(bytes / 1024).toFixed(2)} KB`;

const viteBin = join(ROOT, 'node_modules/vite/bin/vite.js');
const build = spawnSync(process.execPath, [viteBin, 'build', '--config', 'vite/config.prod.mjs'], {
    cwd: ROOT,
    stdio: 'inherit',
});
if (build.status !== 0) process.exit(build.status ?? 1);

const rows = walk(DIST)
    .map((file) => {
        const name = relative(DIST, file).split(sep).join('/');
        const base = name.split('/').pop() ?? name;
        const kind = ENGINE.test(base) ? 'engine' : CODE.test(base) ? 'code' : 'media';
        const raw = readFileSync(file);
        return {
            name,
            kind,
            raw: raw.length,
            // zip stores already-compressed files uncompressed when that is smaller
            gz: Math.min(raw.length, gzipSync(raw, { level: 9 }).length),
        };
    })
    .sort((a, b) => b.gz - a.gz);

const tot = { code: 0, media: 0, engine: 0 };
for (const row of rows) tot[row.kind] += row.gz;
const own = tot.code + tot.media;
const total = own + tot.engine;

console.log('\nBundle size (gzip -9 estimate of the zip):\n');
for (const row of rows) {
    console.log(`  ${kb(row.raw).padStart(10)}  ${kb(row.gz).padStart(10)}  ${row.kind.padEnd(6)}  ${row.name}`);
}

console.log('\n  Totals:');
console.log(`  ${kb(own).padStart(10)}  game footprint (code ${kb(tot.code)} + media ${kb(tot.media)})`);
console.log(`  ${kb(tot.engine).padStart(10)}  engine (pixi + preload-helper, fixed cost)`);
console.log(`  ${kb(total).padStart(10)}  full dist zip estimate`);

const status = own <= OWN_TARGET ? 'OK' : 'OVER';
const delta = own - OWN_TARGET;
console.log(
    `\n  Game footprint vs ${kb(OWN_TARGET)} nice-to-have target: ${status}` +
        (delta > 0 ? ` (+${kb(delta)})` : ` (${kb(-delta)} under)`) +
        '\n',
);
