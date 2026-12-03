import { useState, useRef, useEffect, useLayoutEffect } from 'preact/hooks';
import { removeTab, moveTab, allTabs, archiveTab, renameTab } from '../store/tabs';
import { collections, archiveCollection, touchCollection } from '../store/collections';
import { tabSort } from '../store/sort';
import { getFaviconUrl, getDomain } from '../lib/favicon';
import { displayTitle } from '../lib/tab-records';
import { chooseMenuPlacement, shouldCloseMenuOnScroll } from '../lib/menu-placement';
import { destructiveActionGuard } from '../lib/action-guard';
import { createRenameSession } from '../lib/rename-session';

export function TabCard({ tab, tabDrag }) {
  // Derived, never read from the record. Tabs saved before #92 have a
  // google.com/s2 URL stored on them, and honouring it would keep leaking their
  // hostname for the life of the collection. Deriving also makes the stored
  // field redundant, so nothing has to migrate.
  const favicon = getFaviconUrl(tab.url);
  const [showMenu, setShowMenu] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const titleInputRef = useRef(null);
  const renameSession = useRef(null);
  if (!renameSession.current) renameSession.current = createRenameSession();
  const menuRef = useRef(null);
  const moveMenuRef = useRef(null);
  const moveButtonRef = useRef(null);

  useEffect(() => {
    if (!showMenu) return;
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    const close = () => setShowMenu(false);
    // Capture so we also catch scrolling of the .main-content scroller (scroll doesn't
    // bubble), but ignore the menu's own scrolling (#142).
    const handleScroll = (e) => {
      if (shouldCloseMenuOnScroll(moveMenuRef.current, e.target)) close();
    };
    // Capture phase, so this runs before the search bar's Escape handler (also
    // on document) and stops it: closing the menu must not clear the search.
    const handleKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
      moveButtonRef.current?.focus();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [showMenu]);

  // Place the menu once its real height is known, before it paints (#142): open
  // whichever side fits the whole list, then move focus into it.
  useLayoutEffect(() => {
    const el = moveMenuRef.current;
    if (!showMenu || !anchor || !el) return;
    const placement = chooseMenuPlacement({
      buttonTop: anchor.top,
      buttonBottom: anchor.bottom,
      viewportHeight: window.innerHeight,
      contentHeight: el.scrollHeight,
    });
    el.style.top = placement.top != null ? `${placement.top}px` : 'auto';
    el.style.bottom = placement.bottom != null ? `${placement.bottom}px` : 'auto';
    el.style.maxHeight = `${placement.maxHeight}px`;
    el.style.visibility = 'visible';
    el.querySelector('.tab-move-menu-item')?.focus({ preventScroll: true });
  }, [showMenu, anchor]);

  // Anchor the menu to the button's on-screen rect with position: fixed so it escapes
  // the .main-content overflow clip. Its side is chosen after it renders, once its
  // height is known (see the layout effect above).
  const toggleMenu = (e) => {
    e.stopPropagation();
    if (showMenu) {
      setShowMenu(false);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setAnchor({ top: rect.top, bottom: rect.bottom, right: window.innerWidth - rect.right });
    setShowMenu(true);
  };

  const handleClick = () => {
    if (editingTitle) return;
    chrome.tabs.create({ url: tab.url });
  };

  // Rename (#143): the pencil sits by the title, away from Archive and Remove.
  // Enter or blur saves; Escape cancels; an empty field restores the page title.
  const startRename = (e) => {
    e.stopPropagation();
    setDraftTitle(displayTitle(tab));
    renameSession.current.begin();
    setEditingTitle(true);
  };
  // Removing the focused input fires blur, so Enter and Escape both end in a
  // blur; the session lets only the first decision count.
  const saveRename = async (e) => {
    const value = e?.target?.value ?? draftTitle;
    if (!renameSession.current.commit()) return;
    setEditingTitle(false);
    await renameTab(tab.id, value);
  };
  const handleTitleKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveRename(e); }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      renameSession.current.cancel();
      setEditingTitle(false);
    }
  };

  useLayoutEffect(() => {
    if (editingTitle) titleInputRef.current?.select();
  }, [editingTitle]);

  const handleRemove = async (e) => {
    e.stopPropagation();
    if (!destructiveActionGuard.attempt()) return;
    await removeTab(tab.id);
  };

  const handleMove = async (targetCollectionId) => {
    const targetTabs = allTabs.value.filter((t) => t.collectionId === targetCollectionId);
    const maxOrder = targetTabs.reduce((max, t) => Math.max(max, t.order), -1);
    await moveTab(tab.id, targetCollectionId, maxOrder + 1);
    await touchCollection(targetCollectionId);
    setShowMenu(false);
  };

  const isInArchive = archiveCollection.value && tab.collectionId === archiveCollection.value.id;
  const otherCollections = collections.value
    .filter((c) => c.id !== tab.collectionId && !c.isArchive)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const handleArchive = async (e) => {
    e.stopPropagation();
    if (!destructiveActionGuard.attempt()) return;
    await archiveTab(tab.id);
  };

  return (
    <div
      class="tab-card"
      onClick={handleClick}
      draggable={tabSort.value === 'manual' && !editingTitle}
      onDragStart={(e) => tabDrag.onDragStart(e, tab)}
      onDragOver={(e) => tabDrag.onDragOver(e, tab.id)}
      onDragLeave={(e) => tabDrag.onDragLeave(e)}
      onDrop={(e) => tabDrag.onDrop(e, tab)}
      onDragEnd={tabDrag.onDragEnd}
    >
      <img
        class="tab-favicon"
        src={favicon}
        alt=""
        onError={(e) => {
          e.target.style.display = 'none';
        }}
      />
      <div class="tab-info">
        {editingTitle ? (
          <input
            ref={titleInputRef}
            class="tab-title-input"
            value={draftTitle}
            placeholder={tab.title}
            aria-label="Tab title"
            onInput={(e) => setDraftTitle(e.target.value)}
            onKeyDown={handleTitleKey}
            onBlur={saveRename}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          />
        ) : (
          <div class="tab-title-row">
            <div
              class="tab-title"
              title={tab.customTitle ? `${tab.customTitle} (page title: ${tab.title})` : tab.title}
            >
              {displayTitle(tab)}
            </div>
            <button
              class="tab-rename-btn"
              onClick={startRename}
              title="Rename tab"
              aria-label="Rename tab"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
              </svg>
            </button>
          </div>
        )}
        <div class="tab-domain" title={tab.url}>{getDomain(tab.url)}</div>
      </div>
      <div class={`tab-actions ${showMenu ? 'menu-open' : ''}`} ref={menuRef}>
        {otherCollections.length > 0 && (
          <button
            ref={moveButtonRef}
            class="tab-action-btn"
            onClick={toggleMenu}
            title="Move to collection"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        )}
        {!isInArchive && (
          <button class="tab-action-btn" onClick={handleArchive} title="Archive tab">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="3" width="20" height="5" rx="1" />
              <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
              <path d="M10 12h4" />
            </svg>
          </button>
        )}
        <button class="tab-action-btn" onClick={handleRemove} title="Remove tab">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        {showMenu && anchor && (
          <div
            ref={moveMenuRef}
            class="tab-move-menu"
            // Hidden until the layout effect has measured and placed it.
            style={{ top: '0px', right: `${anchor.right}px`, visibility: 'hidden' }}
            // The menu sits inside the card; a click on its heading or padding
            // must not fall through and open the tab (#142).
            onClick={(e) => e.stopPropagation()}
          >
            <div class="tab-move-menu-title">Move to</div>
            {otherCollections.map((col) => (
              <button
                key={col.id}
                class="tab-move-menu-item"
                onClick={(e) => {
                  e.stopPropagation();
                  handleMove(col.id);
                }}
              >
                {col.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
