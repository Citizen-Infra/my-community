// One-off test (no framework in this repo). Run: node scripts/menu-placement.test.mjs
//
// #142: the "Move to" menu chose its side from a fixed 220px threshold and
// closed on its own scroll events, so a long list near the bottom of the
// screen opened cut short and vanished when scrolled.

import { chooseMenuPlacement, shouldCloseMenuOnScroll } from '../src/lib/menu-placement.js';

let failures = 0;
const assert = (cond, msg) => {
  if (cond) console.log('ok:', msg);
  else { console.error('FAIL:', msg); failures++; }
};

const vh = 900;
const m = 6;

// Room below for the whole list: open down, as before.
let p = chooseMenuPlacement({ buttonTop: 100, buttonBottom: 120, viewportHeight: vh, contentHeight: 300, margin: m });
assert(p.top === 126 && p.bottom === undefined, 'opens down when the whole list fits below');
assert(p.maxHeight === vh - 120 - 2 * m, 'down: capped to the space below');

// The reported case: 250px below, 450px list, plenty above. Must open up.
p = chooseMenuPlacement({ buttonTop: 630, buttonBottom: 650, viewportHeight: vh, contentHeight: 450, margin: m });
assert(p.bottom === vh - 630 + m && p.top === undefined, 'opens up when only the space above fits the whole list');
assert(p.maxHeight === 630 - 2 * m, 'up: capped to the space above');

// More than 220px below but the list still doesn't fit: the old rule opened down.
p = chooseMenuPlacement({ buttonTop: 500, buttonBottom: 520, viewportHeight: vh, contentHeight: 450, margin: m });
assert(p.bottom !== undefined, 'a list taller than the space below opens up even with 220px+ below');

// Neither side fits: open toward the larger side and scroll.
p = chooseMenuPlacement({ buttonTop: 300, buttonBottom: 320, viewportHeight: 600, contentHeight: 1000, margin: m });
assert(p.bottom !== undefined && p.maxHeight === 300 - 2 * m, 'neither fits: uses the larger side (above here)');
p = chooseMenuPlacement({ buttonTop: 200, buttonBottom: 220, viewportHeight: 600, contentHeight: 1000, margin: m });
assert(p.top !== undefined && p.maxHeight === 600 - 220 - 2 * m, 'neither fits: uses the larger side (below here)');

// Scroll filter.
const menu = { contains: (node) => node === menu || node === item };
const item = {};
assert(!shouldCloseMenuOnScroll(menu, menu), "scrolling the menu itself doesn't close it");
assert(!shouldCloseMenuOnScroll(menu, item), "scrolling something inside the menu doesn't close it");
assert(shouldCloseMenuOnScroll(menu, {}), 'scrolling the list behind it closes the menu');
assert(shouldCloseMenuOnScroll(null, {}), 'with no menu element, any scroll closes');

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
