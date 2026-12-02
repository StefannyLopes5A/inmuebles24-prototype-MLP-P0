/** Listings the visitor opened in this session: the card reads "Visualizado". Session-only, like the rest of the prototype state. */
const KEY = 'i24-viewed-listings';

function read() {
  try { return new Set(JSON.parse(sessionStorage.getItem(KEY)) || []); } catch { return new Set(); }
}

export function wasViewed(id) {
  return read().has(id);
}

export function markViewed(id) {
  const ids = read();
  if (ids.has(id)) return;
  ids.add(id);
  try { sessionStorage.setItem(KEY, JSON.stringify([...ids].slice(-200))); } catch { /* The tag just does not persist. */ }
}
