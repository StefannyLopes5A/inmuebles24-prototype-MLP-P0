/**
 * Returning visitors see "Nuevo" on listings published since they were last here. The first visit is remembered in
 * this browser only; `?visitor=returning` or `?visitor=new` forces either state for review.
 */
const KEY = 'i24-last-visit';

function detect() {
  try {
    const forced = new URLSearchParams(location.search).get('visitor');
    if (forced === 'returning') return true;
    if (forced === 'new') return false;
    const seen = localStorage.getItem(KEY) !== null;
    localStorage.setItem(KEY, String(Date.now()));
    return seen;
  } catch { return false; }
}

const returning = detect();

export function isReturningVisitor() {
  return returning;
}
