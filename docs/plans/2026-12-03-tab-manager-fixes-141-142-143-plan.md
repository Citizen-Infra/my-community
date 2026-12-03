# Tab manager fixes: #141, #142, #143 (implementation plan)

Executor plan for one branch that fixes the move menu (#142), stops one press from archiving or removing several tabs (#141), records when a tab entered its list with a sort for it (#141), and lets users rename tabs (#143). Read all three issues before starting; this plan adds order, gates and stop points, not new scope.

- Repo: `Citizen-Infra/my-community`, default branch `master`.
- Plan written against `origin/master` at `904e8ae`. Extension code last changed at `f35adce`.
- Branch: `tab-manager-fixes-141-142-143`. One PR, body `Fixes #141, fixes #142, fixes #143`.

## What this plan does not approve

Writing code on the branch, running tests and opening the PR are approved. These need Artem's explicit go-ahead first:

- the visible design in step 5 (sort option label, rename control placement);
- merging the PR;
- bumping the version, tagging, or any Chrome Web Store upload;
- touching the live `extension/dist/` (step 8).

## Decisions already made (do not reopen)

- Archived and removed cards keep **vanishing at once**. No placeholder row, **no undo notice**.
- The guard covers **Archive and Remove**: one press acts on at most one card, however long the button is held.
- `addedAt` is set whenever a tab enters a collection: save, move, archive, import. **Imports use the import time**; the source date stays in `createdAt`. Tabs without `addedAt` fall back to `createdAt`. A reorder inside the same collection does not change it.
- The move menu keeps listing collections **most recently used first** (`otherCollections` sorted by `updatedAt` desc). Do not change the order.
- Renaming keeps the page's title: `customTitle` is stored separately, shown when set, cleared by saving an empty field.

## Step 0: drift check (repeat before every push, before marking the PR ready, and before merge)

```
git fetch origin
git log --oneline 904e8ae..origin/master -- extension/src extension/public extension/scripts
```

Read every commit listed. Also list open PRs on the repo and check whether any change `extension/src/components/TabCard.jsx`, `extension/src/store/tabs.js`, `extension/src/store/sort.js`, `extension/src/store/search.js`, `extension/src/components/MainContent.jsx` or `extension/src/lib/export.js`. If anything conflicts with this plan, **stop and ask**. Note the last commit checked in the PR description.

## Gates (run after every step)

```
cd extension
for f in scripts/*.test.mjs; do node "$f" || break; done
npm run build
cd ../web
npm test
npm run build
```

All must pass. The web companion imports shared code from `extension/src/`, and its build rejects Chrome-only modules, so a store change can break it. There is no CI on PRs (#109), so these are the only gates. On Windows, run `npm run build` from PowerShell; Git Bash can run out of process slots on long sessions. Build into the default `extension/dist/` **only in a clone that is not the live install** (see step 8); otherwise build with `--outDir` pointing somewhere else.

## Step 1: move menu (#142), all in `extension/src/components/TabCard.jsx`

1. Scroll listener in the `showMenu` effect: return early when the scroll target is inside the menu. Other scrolls and resize still close it.
2. Placement: extract the direction choice into a pure function (e.g. `extension/src/lib/menu-placement.js`: inputs button rect, viewport height, menu content height; output side and max height). Open the side that fits the whole list; only when neither fits, open toward the larger side and scroll. Measure the menu's `scrollHeight` after render, before paint.
3. Add `onClick={(e) => e.stopPropagation()}` on `div.tab-move-menu`.
4. Escape closes the menu and returns focus to its button; opening moves focus to the first collection.
5. Tests: `extension/scripts/menu-placement.test.mjs` (placement cases, including the "neither fits" case) and the scroll filter.

## Step 2: action guard (#141)

1. Add a list-level guard module (e.g. `extension/src/lib/action-guard.js`): once Archive or Remove fires, ignore further Archive/Remove activations until a `pointerup` has been seen and a short window (start at 400 ms) has passed. Not per card: each card is a fresh component.
2. Use it in `handleArchive` and `handleRemove` in `TabCard.jsx`.
3. Tests: `extension/scripts/action-guard.test.mjs`: a second activation before pointer release is rejected; one inside the window is rejected; one after release and window is accepted.

## Step 3: `addedAt` and its sort (#141), data side

1. `extension/src/store/tabs.js`: set `addedAt = Date.now()` in `addTab` and `addTabs` (also for imports); in `moveTab` when `collectionId` changes; in `reorderTabs` for tabs whose `collectionId` changes. `archiveTab` goes through `moveTab`.
2. New tab sort mode `added` in `activeTabs`: `addedAt ?? createdAt`, newest first. `tabSort` lives in `extension/src/store/sort.js` (one global setting in `localStorage`); keep unknown stored values falling back to `manual`.
3. Check `extension/src/lib/export.js` and `components/ImportModal.jsx` keep `addedAt` on export and re-import.
4. Tests: `addedAt` set on save, move, archive, import; unchanged on same-collection reorder; sort with the `createdAt` fallback.

## Step 4: rename, data side (#143)

1. `renameTab(tabId, customTitle)` in `extension/src/store/tabs.js`: trim; empty removes the field; write IndexedDB and update `allTabs`.
2. One display helper (`customTitle || title`) used by `TabCard.jsx` (text and tooltip), the `name` sort in `activeTabs`, and search in `extension/src/store/search.js` (match `title`, `customTitle`, `url`).
3. Export/import keeps `customTitle`.
4. Tests: fallback to original, clearing restores it, search matches both, name sort uses the displayed title.

No IndexedDB version bump is needed for `addedAt` or `customTitle` (optional fields on `tab-hoarder` v1). **If you find you need one, stop and ask.**

## Step 5: visible design, through `impeccable` (repo has `PRODUCT.md` and `DESIGN.md`)

1. Run `impeccable shape` for two things together: the label and position of the new sort option in the existing sort control (`components/MainContent.jsx`), and how the user starts renaming a tab. The rename control must not add a target next to Archive or Remove (that is how #141 happened), and the card click must still open the tab.
2. **Stop and show Artem the options.** Build only the one he picks.
3. Then `impeccable craft`, then `impeccable polish`. Inline editing mirrors collection rename (`components/CollectionItem.jsx`): Enter or blur saves, Escape cancels; the field stops click propagation and the card is not draggable while editing.
4. No helper text under controls.

## Step 6: PR

Push the branch, open the PR as a draft with what each step changed, the gate output, and the last drift-check commit. Mark ready after step 0 passes again. **Stop before merge.**

## Step 7: version and release (only with Artem's approval)

The two Avails fixes on `master` (`f968a55`, `f35adce`) are unreleased. If Artem approves a release, bump to `0.3.27` in `extension/package.json`, update the changelog in `README.md`, tag `v0.3.27`, and follow the repo's release steps. No store upload without approval.

## Step 8: update the live unpacked install (only with Artem's approval, after merge)

`extension/dist/` in the clone Artem's browser loads is live runtime state. Follow `CLAUDE.md` "Live unpacked extension": build from merged `master` somewhere else, run the gates, check the built `manifest.json` `key` is identical to the live one (a different key changes the extension id and hides all saved tabs), mirror the build into the existing `extension/dist/` without deleting the folder, and verify the file set and hashes match. Artem reloads the extension himself.

## Stop and ask if

- step 0 finds a conflicting change or open PR;
- a gate fails and the cause isn't clear within the step;
- any change would touch the manifest `key`, permissions, OAuth, or the IndexedDB version;
- a decision above seems wrong once you're in the code;
- the work grows past these three issues.
