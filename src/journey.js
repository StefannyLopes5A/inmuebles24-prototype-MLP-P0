import {homes, listingPrice} from './data.js';
import {normalizeCriteria, matchesCriteria, criteriaFromText} from './searchCriteria.js';
import {PROPERTY_TYPES, OPERATIONS} from './homeSearchModel.js';
import {commuteFits, normalizeCommute} from './commute.js';
import {allowsVisitScheduling, isHouse} from './listingServices.js';
import {addressFromPlaces, areasFromPlaces, MAX_PLACES, placeCovers, resolvePlace} from './locationSearch.js';

const ALL_AREAS = 'Ambas zonas';
const knownAreas = new Set(homes.map(home => home.area));
const knownProperties = new Map(homes.map(home => [home.id, home]));
const preferences = new Set(['none', 'open', 'separate', 'extra']);
const canonicalPreference = pref => pref === 'separate' ? 'extra' : preferences.has(pref) ? pref : 'none';
/** How the results grid is ordered; recommended is the default and stays out of the URL. */
export const SORTS = Object.freeze(['recommended', 'price']);
export const canonicalSort = value => SORTS.includes(value) ? value : 'recommended';
export const DEFAULT_SEARCH = Object.freeze({
  mode:'buy', area:'Narvarte Poniente', areas:Object.freeze(['Narvarte Poniente']),
  address:'', budget:7_500_000, beds:2, note:'', fromIdea:false,
});

const plainText = (value, limit) => typeof value === 'string'
  ? value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u000c\u000e-\u001f\u007f]/g, ' ').replace(/^[^\S\n]+|[^\S\n]+$/gu, '').replace(/\n{3,}/g, '\n\n').slice(0, limit) : '';
const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const validNumber = (value, fallback, max) => {
  const parsed = typeof value === 'number' || typeof value === 'string' && value.trim()
    ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= max ? Math.round(parsed) : fallback;
};
const optionalCount = (value, max) => {
  const parsed = typeof value === 'number' || typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= max ? Math.round(parsed) : 0;
};
const optionalSpan = value => {
  const parsed = typeof value === 'number' || typeof value === 'string' && String(value).trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= 100_000 ? Math.round(parsed) : 0;
};
function sizeFields(source) {
  let minSize = optionalSpan(source.minSize), maxSize = optionalSpan(source.maxSize);
  let minLot = optionalSpan(source.minLot), maxLot = optionalSpan(source.maxLot);
  if (minSize && maxSize && minSize > maxSize) [minSize, maxSize] = [maxSize, minSize];
  if (minLot && maxLot && minLot > maxLot) [minLot, maxLot] = [maxLot, minLot];
  return {
    ...(minSize ? {minSize} : {}), ...(maxSize ? {maxSize} : {}),
    ...(minLot ? {minLot} : {}), ...(maxLot ? {maxLot} : {}),
  };
}
/** Built area only when the listing publishes m² that is not a lot. */
export function builtArea(home) {
  const match = String(home?.features || '').match(/(\d+)\s*m²(?!\s*lote)/);
  return match ? Number(match[1]) : null;
}
/** Total area only when the listing publishes “m² lote”. Missing is not zero. */
export function lotArea(home) {
  const match = String(home?.features || '').match(/(\d+)\s*m²\s*lote/);
  return match ? Number(match[1]) : null;
}
export function parkingSpots(home) {
  const match = String(home?.features || '').match(/(\d+)\s*estac/);
  return match ? Number(match[1]) : 0;
}
function measureFits(value, min, max) {
  if (!min && !max) return true;
  if (!Number.isFinite(value)) return false;
  return (!min || value >= min) && (!max || value <= max);
}

/** An explicit empty areas array means all catalog areas; omitted areas uses the legacy area field. */
export function normalizeSearch(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const mode = OPERATIONS.some(([key]) => key === source.mode) ? source.mode : 'buy';
  let selected;
  if (Array.isArray(source.areas)) {
    selected = [...new Set(source.areas.filter(area => knownAreas.has(area)))];
    // Malformed links must not silently broaden a targeted search to every area.
    if (source.areas.length && !selected.length) selected = [...DEFAULT_SEARCH.areas];
  } else if (source.area === ALL_AREAS) selected = [];
  else selected = [knownAreas.has(source.area) ? source.area : DEFAULT_SEARCH.area];
  const places = Array.isArray(source.places) ? source.places.map(place => resolvePlace(place?.kind, place?.id)).filter(Boolean).filter((place, index, all) => all.findIndex(item => item.key === place.key) === index).slice(0, MAX_PLACES) : undefined;
  if (places) selected = areasFromPlaces(places);
  return {
    mode, area:selected[0] || ALL_AREAS, areas:selected,
    address:places ? addressFromPlaces(places) : plainText(source.address, 160),
    ...(places?.length ? {places} : {}),
    budget:validNumber(source.budget, mode === 'buy' ? DEFAULT_SEARCH.budget : 28_000, 1_000_000_000),
    beds:validNumber(source.beds, DEFAULT_SEARCH.beds, 10),
    baths:validNumber(source.baths, 1, 10),
    ...(optionalCount(source.parking, 10) ? {parking:optionalCount(source.parking, 10)} : {}),
    ...sizeFields(source),
    ...(normalizeCommute(source.commute) ? {commute:normalizeCommute(source.commute)} : {}),
    note:plainText(source.note, 600), fromIdea:source.fromIdea === true,
    criteria:Array.isArray(source.criteria) ? normalizeCriteria(source.criteria) : criteriaFromText(plainText(source.note, 600)),
    ...(PROPERTY_TYPES.some(([key]) => key === source.propertyType) ? {propertyType:source.propertyType} : {}),
    // `only` keeps the listings whose advertiser takes online visit bookings; the default is every listing.
    ...(source.visit === 'only' ? {visit:'only'} : {}),
    ...(Number(source.minBudget) > 0 && Number(source.minBudget) <= Number(source.budget) ? {minBudget:Math.round(Number(source.minBudget))} : {}),
    ...(plainText(source.ideaLabel, 160) ? {ideaLabel:plainText(source.ideaLabel, 160)} : {}),
  };
}

export const selectedAreas = search => normalizeSearch(search).areas;

/** A search alert follows the hard filters, not the free text or the order of the grid. */
export function alertKey(search) {
  const current = normalizeSearch(search);
  const placeKey = (current.places || []).map(place => place.key).sort();
  return JSON.stringify([current.mode, current.propertyType || 'apartment', [...current.areas].sort(), current.address, placeKey, current.beds, current.baths, current.parking || 0, current.minSize || 0, current.maxSize || 0, current.minLot || 0, current.maxLot || 0, current.minBudget || 0, current.budget, current.commute ? [current.commute.poi.key, current.commute.mode, current.commute.minutes] : null, current.visit || 'any']);
}

const developments = homes.filter(home => home.development);

/** The primary market is its own operation: developments show only in Desarrollos, never in a buy or rent search. */
const inOperation = (home, mode) => mode === 'development' ? home.development === true : home.mode === mode && !home.development;

/** House and condominium searches match listings titled as houses first; the grid is then completed with the closest others, as for any search. */
function typeFits(home, type) {
  if (!type || type === 'any') return true;
  if (type === 'apartment') return true;
  if (type === 'house' || type === 'condominium') return isHouse(home);
  return false;
}
const houseSearch = type => type === 'house' || type === 'condominium';

export function matchingHomes(search) {
  const current = normalizeSearch(search);
  const address = fold(current.address);
  const placed = Array.isArray(current.places);
  const inPlaces = home => !placed || !current.places.length || current.places.some(place => placeCovers(home, place));
  return homes.filter(home => inOperation(home, current.mode)
    && (placed || !current.areas.length || current.areas.includes(home.area))
    && inPlaces(home)
    && typeFits(home, current.propertyType)
    && (Number.isFinite(listingPrice(home)) && listingPrice(home) <= current.budget && listingPrice(home) >= (current.minBudget || 0)
    && (home.development || (home.beds >= current.beds
    && home.baths >= current.baths
    && parkingSpots(home) >= (current.parking || 0)
    && measureFits(builtArea(home), current.minSize, current.maxSize)
    && measureFits(lotArea(home), current.minLot, current.maxLot))))
    && (current.visit !== 'only' || allowsVisitScheduling(home))
    && commuteFits(home, current.commute)
    && matchesCriteria(home, current.criteria)
    && (placed || !address || fold(`${home.street} ${home.area} ${home.location || ''}`).includes(address)));
}

export const PROTOTYPE_MIN_RESULTS = 40;

/** Keep the concept browsable: exact matches first, then nearby catalog suggestions. */
export function prototypeResults(search) {
  const current = normalizeSearch(search);
  const found = matchingHomes(current);
  // A catalog street is a precise place: the grid keeps only that street (all of it if the other filters leave none).
  if (current.address) {
    const onStreet = homes.filter(home => home.mode === (current.mode === 'rent' ? 'rent' : 'buy') && fold(home.street).includes(fold(current.address)));
    if (onStreet.length) return found.length ? found : onStreet;
  }
  // Desarrollos leads with the primary-market listings (default cards); buy listings fill the grid after them.
  const exact = current.mode === 'development' ? [...developments, ...found.filter(home => !home.development)] : found;
  if (exact.length >= PROTOTYPE_MIN_RESULTS) return exact;
  const selected = new Set(exact.map(home => home.id));
  const mode = current.mode === 'rent' ? 'rent' : 'buy';
  const address = fold(current.address);
  const distance = home => {
    const price = listingPrice(home);
    const priceDistance = Math.max(0, price - current.budget, (current.minBudget || 0) - price) / Math.max(1, current.budget);
    const placed = Array.isArray(current.places);
    const outside = placed
      ? current.places.length && !current.places.some(place => placeCovers(home, place)) ? 60 : 0
      : (current.areas.length && !current.areas.includes(home.area) ? 60 : 0) + (address && !fold(`${home.street} ${home.area} ${home.location || ''}`).includes(address) ? 80 : 0);
    return outside
      + (houseSearch(current.propertyType) && !isHouse(home) ? 40 : 0)
      + Math.max(0, current.beds - (home.beds ?? 0)) * 8
      + Math.max(0, current.baths - (home.baths ?? 0)) * 6
      + Math.max(0, (current.parking || 0) - parkingSpots(home)) * 6
      + (measureFits(builtArea(home), current.minSize, current.maxSize) ? 0 : 10)
      + (measureFits(lotArea(home), current.minLot, current.maxLot) ? 0 : 10)
      + current.criteria.filter(id => !matchesCriteria(home, [id])).length * 12
      + Math.min(priceDistance, 10) * 20;
  };
  const suggestions = homes.filter(home => home.mode === mode && !home.development && !selected.has(home.id) && (current.visit !== 'only' || allowsVisitScheduling(home)))
    .sort((a,b) => distance(a) - distance(b) || listingPrice(a) - listingPrice(b) || a.id.localeCompare(b.id))
    .slice(0, PROTOTYPE_MIN_RESULTS - exact.length);
  return [...exact, ...suggestions];
}

/** Keep tour cards near the top of a results grid without placing them next to each other. */
export function spreadTourListings(items, columns) {
  const width = Math.max(1, columns | 0);
  const tours = items.filter(home => home.video);
  if (!tours.length) return items;
  const slots = [];
  const claim = index => {
    let slot = Math.max(0, index);
    while (slots.some(other => Math.abs(other - slot) < 2)) slot += 1;
    slots.push(slot);
  };
  claim(0);
  if (tours.length > 1) claim(width === 1 ? 2 : width + 1);
  for (let index = 2; index < tours.length; index += 1) {
    const column = width === 1 ? 0 : index % width;
    claim((index + 1) * width + column);
  }
  const ordered = items.filter(home => !home.video);
  tours.forEach((home, index) => ordered.splice(Math.min(slots[index], ordered.length), 0, home));
  return ordered;
}

/** Only an explicit call can extend the area selection; all other constraints remain intact. */
export function addArea(search, area) {
  const current = normalizeSearch(search);
  if (!knownAreas.has(area) || !current.areas.length || current.areas.includes(area)) return current;
  return normalizeSearch({...current, areas:[...current.areas, area]});
}

export function expansionOptions(search) {
  const current = normalizeSearch(search);
  if (!current.areas.length) return [];
  const existing = new Set(matchingHomes(current).map(home => home.id));
  const counts = new Map();
  for (const home of matchingHomes({...current, areas:[]})) {
    if (!current.areas.includes(home.area) && !existing.has(home.id)) {
      counts.set(home.area, (counts.get(home.area) || 0) + 1);
    }
  }
  return [...counts].map(([area, additional]) => ({area, additional, total:existing.size + additional}))
    .sort((a, b) => b.additional - a.additional || a.area.localeCompare(b.area, 'es-MX'));
}

function asUrl(locationLike) {
  if (typeof locationLike === 'string' || locationLike instanceof URL) {
    try { return new URL(String(locationLike), 'https://prototype.invalid'); } catch { return new URL('https://prototype.invalid'); }
  }
  const pathname = typeof locationLike?.pathname === 'string' ? locationLike.pathname : '/';
  const query = typeof locationLike?.search === 'string' ? locationLike.search : '';
  return new URL(`${pathname.startsWith('/') ? pathname : '/'}${query.startsWith('?') ? query : ''}`, 'https://prototype.invalid');
}

export function readJourney(locationLike = {}) {
  const url = asUrl(locationLike);
  const params = url.searchParams;
  const page = params.get('view') === 'favorites' ? 'favorites'
    : params.get('view') === 'saved' ? 'saved'
    : params.get('view') === 'messages' ? 'messages'
    : params.get('view') === 'notifications' ? 'notifications'
    : params.get('view') === 'history' ? 'history'
    : params.get('view') === 'hidden' ? 'hidden'
    : params.get('view') === 'listing' ? 'listing'
    : params.get('view') === 'results' || /^\/(results|resultados)\/?$/.test(url.pathname) ? 'results'
    : 'home';
  const rawAreas = params.has('areas') ? params.get('areas').split('|').filter(Boolean) : undefined;
  const search = normalizeSearch({
    mode:params.get('mode'), area:params.get('area') || DEFAULT_SEARCH.area,
    ...(rawAreas ? {areas:rawAreas} : {}),
    budget:params.get('budget'), beds:params.get('beds'), baths:params.get('baths'), parking:params.get('parking'),
    minSize:params.get('minSize'), maxSize:params.get('maxSize'), minLot:params.get('minLot'), maxLot:params.get('maxLot'),
    address:params.get('address'),
    ...(params.getAll('place').length ? {places:params.getAll('place').map(value => {const cut = value.indexOf('~'); return cut > 0 ? {kind:value.slice(0, cut), id:value.slice(cut + 1)} : null;}).filter(Boolean)} : {}),
    ...(params.get('commute') ? {commute:{poi:(value => {const cut = value.indexOf('~'); return cut > 0 ? {kind:value.slice(0, cut), id:value.slice(cut + 1)} : null;})(params.get('commute')), mode:params.get('commuteMode'), minutes:params.get('commuteMin')}} : {}),
    propertyType:params.get('type'), minBudget:params.get('minBudget'), visit:params.get('visit'),
    criteria:params.has('criterion') ? params.getAll('criterion') : undefined,
    note:params.get('note'), fromIdea:params.get('idea') === '1', ideaLabel:params.get('ideaLabel'),
  });
  const pref = canonicalPreference(params.get('pref'));
  const requestedId = params.get('property');
  const propertyId = knownProperties.has(requestedId)
    && (page !== 'results' || prototypeResults(search).some(home => home.id === requestedId)) ? requestedId : null;
  const sort = (page === 'results' || page === 'listing') ? canonicalSort(params.get('sort')) : 'recommended';
  // The full-screen map belongs to the results page only.
  const map = page === 'results' && params.get('map') === 'full' ? 'full' : 'list';
  const landing = page === 'listing' && !propertyId ? 'results' : page;
  return {page:landing, search, pref, propertyId, ...(sort !== 'recommended' ? {sort} : {}), ...(map === 'full' ? {map} : {})};
}

/** Shareable URLs contain criteria and  never contact identity, receipts or saved listing ids. */
export function journeyUrl({page = 'home', search = DEFAULT_SEARCH, pref = 'none', propertyId = null, sort = 'recommended', map = 'list'} = {}) {
  const current = normalizeSearch(search);
  const view = page === 'saved' ? 'saved'
    : page === 'messages' ? 'messages'
    : page === 'notifications' ? 'notifications'
    : page === 'history' ? 'history'
    : page === 'hidden' ? 'hidden'
    : page === 'favorites' ? 'favorites'
    : page === 'listing' && knownProperties.has(propertyId) ? 'listing'
    : page === 'results' || page === 'listing' ? 'results'
    : 'home';
  const params = new URLSearchParams({view, mode:current.mode,
    areas:current.areas.join('|'), budget:String(current.budget), beds:String(current.beds)});
  if (current.baths > 1) params.set('baths', String(current.baths));
  if (current.parking) params.set('parking', String(current.parking));
  if (current.minSize) params.set('minSize', String(current.minSize));
  if (current.maxSize) params.set('maxSize', String(current.maxSize));
  if (current.minLot) params.set('minLot', String(current.minLot));
  if (current.maxLot) params.set('maxLot', String(current.maxLot));
  if (current.propertyType) params.set('type', current.propertyType);
  if (current.minBudget) params.set('minBudget', String(current.minBudget));
  if (current.visit) params.set('visit', current.visit);
  if (current.address) params.set('address', current.address);
  for (const place of current.places || []) params.append('place', place.key);
  if (current.commute) {params.set('commute', current.commute.poi.key); params.set('commuteMode', current.commute.mode); params.set('commuteMin', String(current.commute.minutes));}
  if (current.note) params.set('note', current.note);
  for (const criterion of current.criteria || []) params.append('criterion', criterion);
  // An explicit empty selection prevents a removed detail from returning on refresh.
  if (current.note && !current.criteria.length) params.set('criterion', '');
  if (current.fromIdea) params.set('idea', '1');
  if (current.ideaLabel) params.set('ideaLabel', current.ideaLabel);
  const canonicalPref = canonicalPreference(pref);
  if (canonicalPref !== 'none') params.set('pref', canonicalPref);
  if (knownProperties.has(propertyId) && (page !== 'results' || prototypeResults(current).some(home => home.id === propertyId))) params.set('property', propertyId);
  if ((view === 'results' || view === 'listing') && canonicalSort(sort) !== 'recommended') params.set('sort', canonicalSort(sort));
  if (view === 'results' && page === 'results' && map === 'full') params.set('map', 'full');
  return `/?${params}`;
}

/** Retired animation links keep their search, but open the only supported V2 route. */
export function migratePrototypeUrl(href) {
  const url = new URL(href);
  if (!/^\/proto\/(home-motion|search-transition)(?:\/|$)/.test(url.pathname)) return null;
  url.pathname = '/';
  for (const key of ['v','bar','reference']) url.searchParams.delete(key);
  return url.pathname+url.search+url.hash;
}

export function factualReason(home, search, language = 'es-MX') {
  const portuguese = language === 'pt-BR';
  if (!home || !matchingHomes(search).some(match => match.id === home.id)) {
    return portuguese ? 'Fora dos filtros atuais.' : 'Fuera de los filtros actuales.';
  }
  return `${home.beds} ${portuguese ? home.beds === 1 ? 'quarto' : 'quartos' : home.beds === 1 ? 'recámara' : 'recámaras'} · ${home.area} · ${portuguese ? 'Dentro do orçamento' : 'Dentro del presupuesto'}`;
}
