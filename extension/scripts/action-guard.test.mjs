// One-off test (no framework in this repo). Run: node scripts/action-guard.test.mjs
//
// #141: archiving removes the card at once, so the next card slides under the
// pointer. A double-click, a bouncing switch or a mouse driver's auto-repeat
// then archived (or removed) card after card. One press must act on one card.

import { createActionGuard } from '../src/lib/action-guard.js';

let failures = 0;
const assert = (cond, msg) => {
  if (cond) console.log('ok:', msg);
  else { console.error('FAIL:', msg); failures++; }
};

let t = 0;
const guard = createActionGuard({ quietMs: 400, now: () => t });

assert(guard.attempt() === true, 'the first press acts');

t = 120;
assert(guard.attempt() === false, 'a second activation 120ms later (double-click) is ignored');

// Auto-repeat: a steady stream every 100ms must never get through, because each
// ignored attempt restarts the quiet period.
let leaked = 0;
for (let i = 0; i < 20; i++) { t += 100; if (guard.attempt()) leaked++; }
assert(leaked === 0, 'a held button repeating every 100ms archives nothing more');

t += 450;
assert(guard.attempt() === true, 'after a pause the next deliberate press acts');

t += 401;
assert(guard.attempt() === true, 'two deliberate presses 401ms apart both act');

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
