/** A results page is two blocks of four rows of the current grid, with the neighborhood rail between them. */
export const RESULTS_BLOCK_ROWS = 4;
export const RESULTS_PAGE_ROWS = RESULTS_BLOCK_ROWS * 2;

/** Page numbers visible at once, matching the Figma strip (12900:16548). */
export const PAGER_WINDOW = 5;

export function resultsBlockSize(columns) {
  return Math.max(1, columns) * RESULTS_BLOCK_ROWS;
}

export function resultsPageSize(columns) {
  return Math.max(1, columns) * RESULTS_PAGE_ROWS;
}

/**
 * Page numbers to show. At most `limit`, with `current` centered when the
 * search has more pages than fit in the strip.
 */
export function pagerWindow(current, total, limit = PAGER_WINDOW) {
  const pages = Math.max(0, Math.floor(total));
  const size = Math.min(Math.max(0, limit), pages);
  if (!size) return [];
  const safe = Math.min(Math.max(1, current), pages);
  const start = Math.max(1, Math.min(safe - Math.floor((size - 1) / 2), pages - size + 1));
  return Array.from({length:size}, (_, index) => start + index);
}

/** Fewest pages the strip shows, so the prototype always lets you explore pagination. */
export const MIN_RESULT_PAGES = 3;

/**
 * Pads `items` to `minPages` pages. The catalog is small, so the extra cards come first from `extras` (other homes of
 * the same operation), then repeat from the start; the strip stays simulated and the real count in the heading is untouched.
 * A repeat sits at least one full pool away, so a single page never shows the same home twice.
 */
export function padResultPages(items, extras, pageSize, minPages = MIN_RESULT_PAGES) {
  const wanted = Math.max(1, pageSize | 0) * minPages;
  if (!items.length || items.length >= wanted) return items;
  const seen = new Set(items.map(home => home.id));
  const pool = [...items, ...extras.filter(home => !seen.has(home.id) && seen.add(home.id))];
  return Array.from({length:wanted}, (_, index) => items[index] || pool[index % pool.length]);
}
