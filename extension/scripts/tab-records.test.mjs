// One-off test (no framework in this repo). Run: node scripts/tab-records.test.mjs
//
// Pure tab-record rules behind #141 (addedAt + "recently added" sort) and #143
// (custom titles). The stores call these so a tab's history and its displayed
// title can't drift between the card, the sort and search.

import {
  newTabRecord,
  placeTab,
  sortTabs,
  displayTitle,
  withCustomTitle,
  tabMatchesQuery,
} from '../src/lib/tab-records.js';
import { parseTobyExport } from '../src/lib/toby-import.js';

let failures = 0;
const assert = (cond, msg) => {
  if (cond) console.log('ok:', msg);
  else { console.error('FAIL:', msg); failures++; }
};

// --- addedAt (#141) ---------------------------------------------------------

const fresh = newTabRecord({ id: 't1', collectionId: 'c1', title: 'A', url: 'https://a.test', order: 0 }, 1000);
assert(fresh.createdAt === 1000 && fresh.addedAt === 1000, 'a newly saved tab is added now');

const tobyImported = newTabRecord({ id: 't2', collectionId: 'c1', title: 'B', url: 'https://b.test', order: 1, createdAt: 50 }, 2000);
assert(tobyImported.createdAt === 50, 'an imported tab keeps its original save date');
assert(tobyImported.addedAt === 2000, 'an imported tab counts as added at import time');

const restored = newTabRecord({ id: 't3', collectionId: 'c1', title: 'C', url: 'https://c.test', order: 2, createdAt: 50, addedAt: 70 }, 3000);
assert(restored.addedAt === 70, 'restoring an own export keeps the stored addedAt');

const base = { id: 't4', collectionId: 'c1', title: 'D', url: 'https://d.test', order: 3, createdAt: 10, addedAt: 20 };
const moved = placeTab(base, 'c2', 0, 5000);
assert(moved.collectionId === 'c2' && moved.order === 0, 'placing into another collection moves it');
assert(moved.addedAt === 5000, 'moving to another collection records when it arrived');
assert(base.addedAt === 20, 'placeTab does not mutate its input');

const reordered = placeTab(base, 'c1', 9, 5000);
assert(reordered.order === 9 && reordered.addedAt === 20, 'reordering inside the same collection keeps addedAt');

// --- sorting ----------------------------------------------------------------

const list = [
  { id: 'old-moved', title: 'b', order: 2, createdAt: 100, addedAt: 900 },
  { id: 'legacy', title: 'a', order: 0, createdAt: 500 },
  { id: 'newest', title: 'c', order: 1, createdAt: 50, addedAt: 1000 },
];
const byAdded = sortTabs(list, 'added').map((t) => t.id);
assert(JSON.stringify(byAdded) === JSON.stringify(['newest', 'old-moved', 'legacy']),
  'added sort: newest arrival first, legacy tabs fall back to createdAt');
assert(JSON.stringify(sortTabs(list, 'manual').map((t) => t.id)) === JSON.stringify(['legacy', 'newest', 'old-moved']),
  'manual sort still follows order');
assert(JSON.stringify(sortTabs(list, 'created').map((t) => t.id)) === JSON.stringify(['legacy', 'old-moved', 'newest']),
  'created sort still follows the original save date');
assert(list[0].id === 'old-moved', 'sortTabs does not reorder the input array');

// --- custom titles (#143) ---------------------------------------------------

const page = { id: 'p', title: 'Home', url: 'https://example.test/x' };
assert(displayTitle(page) === 'Home', 'without a custom title the page title shows');

const renamed = withCustomTitle(page, '  Pricing page  ');
assert(renamed.customTitle === 'Pricing page', 'a custom title is stored trimmed');
assert(renamed.title === 'Home', "renaming keeps the page's own title");
assert(displayTitle(renamed) === 'Pricing page', 'the custom title is what shows');

const cleared = withCustomTitle(renamed, '   ');
assert(!('customTitle' in cleared), 'clearing the field removes the custom title');
assert(displayTitle(cleared) === 'Home', 'clearing restores the page title');

const sameAsPage = withCustomTitle(renamed, ' Home ');
assert(!('customTitle' in sameAsPage), "typing the page's own title back clears the custom title");

assert(tabMatchesQuery(renamed, 'pricing'), 'search matches the custom title');
assert(tabMatchesQuery(renamed, 'home'), 'search still matches the page title');
assert(tabMatchesQuery(renamed, 'example.test'), 'search still matches the url');
assert(!tabMatchesQuery(renamed, 'nothing'), 'search rejects a non-match');

const named = [
  { id: 'z', title: 'Zeta', customTitle: 'Alpha' },
  { id: 'm', title: 'Mu' },
];
assert(sortTabs(named, 'name')[0].id === 'z', 'name sort uses the displayed title');

// --- own-format restore carries the new fields -------------------------------

const ownExport = {
  collections: [{ id: 'c1', name: 'Saved' }],
  tabs: [{ id: 't', collectionId: 'c1', title: 'T', url: 'https://t.test', createdAt: 1, addedAt: 2, customTitle: 'Mine' }],
};
const [restoredList] = parseTobyExport(ownExport);
assert(restoredList.tabs[0].addedAt === 2, 'own-format restore keeps addedAt');
assert(restoredList.tabs[0].customTitle === 'Mine', 'own-format restore keeps the custom title');

const toby = parseTobyExport({ lists: [{ title: 'L', cards: [{ title: 'T', url: 'https://t.test' }] }] });
assert(toby[0].tabs[0].addedAt === undefined, 'Toby import carries no addedAt, so it gets the import time');

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');
