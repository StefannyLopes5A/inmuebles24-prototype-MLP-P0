import {useSyncExternalStore} from 'react';

/** Listings a simulated notification flagged as new. Lives for the session; cards show the "Nuevo" tag for these ids. */
let ids = [];
const listeners = new Set();

export function setNewArrivals(next) {
  ids = Array.isArray(next) ? next.slice() : [];
  listeners.forEach(listener => listener());
}

export const isNewArrival = id => ids.includes(id);

export function useIsNewArrival(id) {
  return useSyncExternalStore(
    listener => {listeners.add(listener); return () => listeners.delete(listener);},
    () => ids.includes(id),
    () => false,
  );
}
