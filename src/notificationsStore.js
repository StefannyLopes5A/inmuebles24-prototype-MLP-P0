import {useSyncExternalStore} from 'react';

/** Simulated notifications: three fixed examples. Read and answered states live only in this browser session. */
const STORE = 'i24-notifications';

export const FEED = [
  {id:'feedback', kind:'feedback', photo:0, date:['10 diciembre', '10 dezembro']},
  {id:'match', kind:'match', photo:1, date:['Ayer', 'Ontem'], count:3},
  {id:'arrivals', kind:'arrivals', photo:2, date:['Hoy', 'Hoje'], count:5},
];

export const notificationTitles = say => ({
  feedback: say('¿Tuviste algún contacto por el aviso?', 'Você teve algum contato pelo anúncio?'),
  match: say('3 inmuebles nuevos coinciden con tu búsqueda guardada', '3 imóveis novos combinam com a sua busca salva'),
  arrivals: say('5 inmuebles nuevos en Ciudad de México', '5 imóveis novos na Cidade do México'),
});

function read() {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORE));
    return {read: Array.isArray(value?.read) ? value.read : [], feedback: value?.feedback && typeof value.feedback === 'object' ? value.feedback : null};
  } catch {return {read: [], feedback: null};}
}

let state = read();
const listeners = new Set();

export function updateNotifications(patch) {
  state = {...state, ...patch};
  try {sessionStorage.setItem(STORE, JSON.stringify(state));} catch { /* session only */ }
  listeners.forEach(listener => listener());
}

export const markNotificationRead = id => {if (!state.read.includes(id)) updateNotifications({read: [...state.read, id]});};
export const isNotificationUnread = (current, id) => id === 'feedback' ? current.feedback?.replied == null : !current.read.includes(id);

export function useNotificationState() {
  return useSyncExternalStore(listener => {listeners.add(listener); return () => listeners.delete(listener);}, () => state, () => state);
}
