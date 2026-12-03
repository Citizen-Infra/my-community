// One press acts on one card (#141). Archive and Remove make the next card
// slide under the pointer, so a repeated activation would hit it. Any
// activation within `quietMs` of the previous one, accepted or ignored, is
// ignored, so a double-click or an auto-repeating button can't sweep the list.
export function createActionGuard({ quietMs = 400, now = () => Date.now() } = {}) {
  let last = -Infinity;
  return {
    attempt() {
      const t = now();
      const allowed = t - last >= quietMs;
      last = t;
      return allowed;
    },
  };
}

// Shared by every tab card: each card is its own component, so the guard has
// to live above them.
export const destructiveActionGuard = createActionGuard();
