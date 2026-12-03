// One-off test (no framework in this repo). Run: node scripts/stamp-manifest-version.test.mjs
//
// The version lives only in package.json and is stamped into the built
// manifest. The stamp used to write to a hard-coded dist/, so a build with
// --outDir elsewhere (how CLAUDE.md says to build a release before mirroring
// it into the live install) shipped the 0.0.0 placeholder: 2026-12-03.

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';

let failures = 0;
const assert = (cond, msg) => {
  if (cond) console.log('ok:', msg);
  else { console.error('FAIL:', msg); failures++; }
};

const extensionRoot = new URL('..', import.meta.url);
const pkg = JSON.parse(await readFile(new URL('package.json', extensionRoot), 'utf8'));
const outDir = await mkdtemp(join(tmpdir(), 'mc-stamp-'));

try {
  await build({
    configFile: new URL('vite.config.js', extensionRoot).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
    logLevel: 'silent',
    build: { outDir, emptyOutDir: true },
  });
  const manifest = JSON.parse(await readFile(join(outDir, 'manifest.json'), 'utf8'));
  assert(manifest.version === pkg.version,
    `a build into another folder is stamped ${pkg.version} (got ${manifest.version})`);
} finally {
  await rm(outDir, { recursive: true, force: true });
}

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
