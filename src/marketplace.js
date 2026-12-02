import {useSyncExternalStore} from 'react';

/**
 * Prototype control for the marketplace (listings with online visit scheduling) in the results. The presenter guide
 * sets it: a share of the first results page (20, 40 or 60%) or the first two rows. The percentage variations also show a carousel of them between the result rows. It is a local
 * demo switch, kept for the session; it is not a filter and never reaches the URL.
 */
export const MARKET_SHARES = [0.2, 0.4, 0.6];
/** mixed: a share of the first page, plus the scheduling carousel; top: the first two rows; carousel: they leave the rows and only show in a carousel. */
export const LAYOUTS = ['mixed', 'top', 'carousel'];
export const DEFAULT_MARKET = {share:0.4, layout:'mixed', pulse:0};
const KEY = 'inmuebles24-v2-marketplace';

function read() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    const share = MARKET_SHARES.includes(stored?.share) ? stored.share : DEFAULT_MARKET.share;
    return {share, layout:LAYOUTS.includes(stored?.layout) ? stored.layout : 'mixed', pulse:0};
  } catch { return {...DEFAULT_MARKET}; }
}

let state = read();
const listeners = new Set();

export const marketState = () => state;

/** `pulse` marks a change made on purpose (the guide): the results highlight the marketplace cards for a moment. */
export function setMarketplace(patch, {pulse = false} = {}) {
  const next = {...state, ...patch, pulse:pulse ? Date.now() : state.pulse};
  if (!MARKET_SHARES.includes(next.share)) next.share = DEFAULT_MARKET.share;
  if (!LAYOUTS.includes(next.layout)) next.layout = 'mixed';
  state = next;
  try { sessionStorage.setItem(KEY, JSON.stringify({share:next.share, layout:next.layout})); } catch { /* Held in memory. */ }
  listeners.forEach(listener => listener());
}

const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };

export function useMarketplace() {
  return useSyncExternalStore(subscribe, marketState, marketState);
}
