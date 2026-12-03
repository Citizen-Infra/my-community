// One-off test (no framework in this repo). Run: node scripts/background-save-record.test.mjs
//
// Toolbar and Alt+S saves write tab records from the service worker, outside
// the tabs store. They must carry the same `addedAt` as store saves (#141), or
// "recently added" sorting would treat every toolbar save as a legacy tab.

import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/background.js', import.meta.url), 'utf8');

// A permissive stand-in for `chrome`: any property chain is callable, so the
// worker's top-level listener registrations run without a full mock.
const anything = new Proxy(function () {}, {
  get: (_target, prop) => (prop === 'then' ? undefined : anything),
  apply: () => anything,
});

const context = vm.createContext({
  chrome: anything,
  crypto: { randomUUID: () => 'uuid-1' },
  console,
  setTimeout, clearTimeout, URL,
  Date,
});
vm.runInContext(source, context);

let failures = 0;
const assert = (cond, msg) => {
  if (cond) console.log('ok:', msg);
  else { console.error('FAIL:', msg); failures++; }
};

let written;
const fakeDb = {
  transaction() {
    const tx = {
      objectStore: () => ({ put: (record) => { written = record; } }),
    };
    setTimeout(() => tx.oncomplete?.(), 0);
    return tx;
  },
};

assert(typeof context.saveTab === 'function', 'the worker defines saveTab');
const before = Date.now();
await context.saveTab(fakeDb, 'c1', 'Title', 'https://x.test', '', 0);
assert(written && typeof written.addedAt === 'number', 'a toolbar save records addedAt');
assert(written && written.addedAt >= before && written.addedAt === written.createdAt,
  'a toolbar save is added at the moment it is saved');

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
