// One decision per inline edit (#143). Closing the field removes a focused
// input, which fires blur; without this, that blur saved after Escape and
// saved a second time after Enter. Held in a ref, so stale closures agree.
export function createRenameSession() {
  let open = false;
  return {
    begin() { open = true; },
    cancel() { open = false; },
    // True exactly once per edit: the first save wins, later ones are ignored.
    commit() {
      const allowed = open;
      open = false;
      return allowed;
    },
  };
}
