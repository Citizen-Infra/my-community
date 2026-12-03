// Pure rules for saved-tab records, shared by the tabs store, search and the
// tab card. No IndexedDB or signals here, so scripts/tab-records.test.mjs can
// run them under plain node.

// A new record. `addedAt` is when the tab entered its collection: now, unless
// the caller restores a stored value (own-format export). `createdAt` keeps the
// original save date when an import supplies one.
export function newTabRecord(fields, now) {
  const { addedAt, createdAt, ...rest } = fields;
  return {
    ...rest,
    createdAt: createdAt ?? now,
    addedAt: addedAt ?? now,
  };
}

// Place a tab at `order` in `collectionId`. Entering a different collection
// (move, archive, drag between lists) stamps `addedAt`; a reorder inside the
// same collection leaves it alone.
export function placeTab(tab, collectionId, order, now) {
  const updated = { ...tab, collectionId, order };
  if (tab.collectionId !== collectionId) updated.addedAt = now;
  return updated;
}

// Tabs saved before addedAt existed fall back to their save date: exact for
// tabs that never moved, the earliest possible arrival for those that did.
export function addedTime(tab) {
  return tab.addedAt ?? tab.createdAt ?? 0;
}

export function displayTitle(tab) {
  return tab.customTitle || tab.title || '';
}

export function sortTabs(tabs, mode) {
  const copy = [...tabs];
  if (mode === 'name') return copy.sort((a, b) => displayTitle(a).localeCompare(displayTitle(b)));
  if (mode === 'created') return copy.sort((a, b) => b.createdAt - a.createdAt);
  if (mode === 'added') return copy.sort((a, b) => addedTime(b) - addedTime(a));
  return copy.sort((a, b) => a.order - b.order); // manual
}

// Set or clear the user's title. An empty value, or the page's own title typed
// back, means "use the page's title", so the field is removed.
export function withCustomTitle(tab, value) {
  const trimmed = (value || '').trim();
  const { customTitle, ...rest } = tab;
  return trimmed && trimmed !== tab.title ? { ...rest, customTitle: trimmed } : rest;
}

export function tabMatchesQuery(tab, query) {
  const q = query.toLowerCase();
  return [tab.title, tab.customTitle, tab.url].some((v) => v && v.toLowerCase().includes(q));
}
