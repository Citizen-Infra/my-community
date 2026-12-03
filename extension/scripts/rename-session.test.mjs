// One-off test (no framework in this repo). Run: node scripts/rename-session.test.mjs
//
// #143 review finding: closing the rename field removes a focused input, the
// browser fires blur, and blur saved — so Escape renamed the tab instead of
// cancelling, and Enter saved twice. A session decides once per edit.

import { createRenameSession } from '../src/lib/rename-session.js';

let failures = 0;
const assert = (cond, msg) => {
  if (cond) console.log('ok:', msg);
  else { console.error('FAIL:', msg); failures++; }
};

const s = createRenameSession();

s.begin();
s.cancel();                       // Escape
assert(s.commit() === false, 'blur after Escape does not save');

s.begin();
assert(s.commit() === true, 'Enter saves');
assert(s.commit() === false, 'the blur that follows Enter does not save again');

s.begin();
assert(s.commit() === true, 'a plain blur saves');

assert(s.commit() === false, 'nothing saves when no edit is open');

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
