// Where to open a position: fixed menu anchored to a button (#142).
// Open the side that fits the whole list; prefer below. When neither side
// fits, open toward the larger side and let the menu scroll.
export function chooseMenuPlacement({ buttonTop, buttonBottom, viewportHeight, contentHeight, margin = 6 }) {
  const below = viewportHeight - buttonBottom - margin * 2;
  const above = buttonTop - margin * 2;

  let side;
  if (contentHeight <= below) side = 'down';
  else if (contentHeight <= above) side = 'up';
  else side = above > below ? 'up' : 'down';

  return side === 'down'
    ? { top: buttonBottom + margin, maxHeight: below }
    : { bottom: viewportHeight - buttonTop + margin, maxHeight: above };
}

// The menu closes when the list behind it scrolls (it would float away from
// its button), but never because of its own scrolling.
export function shouldCloseMenuOnScroll(menuEl, target) {
  return !(menuEl && target && menuEl.contains(target));
}
