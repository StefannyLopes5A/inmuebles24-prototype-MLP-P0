export function readListingNote(id) {
  try {
    const map = JSON.parse(localStorage.getItem('c2a-listing-notes') || '{}');
    return typeof map[id] === 'string' ? map[id] : '';
  } catch { return ''; }
}

export function writeListingNote(id, text) {
  try {
    const map = JSON.parse(localStorage.getItem('c2a-listing-notes') || '{}');
    const clean = text.trim();
    if (clean) map[id] = clean;
    else delete map[id];
    localStorage.setItem('c2a-listing-notes', JSON.stringify(map));
  } catch { /* ignore storage errors */ }
}
