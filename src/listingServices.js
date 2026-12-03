import {seed} from './listingAdvertiser.js';
import {homes} from './data.js';
import {listingText} from './listingText.js';
import {PROPERTY_TYPES} from './homeSearchModel.js';

/**
 * Simulated listing services. Nothing here comes from the catalog snapshot: each flag is a stable
 * function of `home.id`, so a listing keeps the same services in every rail, page and session.
 */

/** Share of a catalog page (first results page) that should offer online visit scheduling. */
export const VISIT_SHARE = 0.4;
/** Share of each operation's catalog that is "Súper destacado". */
const SUPER_SHARE = 0.6;
/** Share of each operation's catalog with online visit scheduling (the marketplace): a subset of the Súper destacados. */
const VISIT_SHARE_OF_CATALOG = 0.44;
/** Share of the listings that are not Superdestacado that are Destacado; the rest are Simples (no tag). */
const FEATURED_SHARE_OF_REST = 0.5;
/** Share of Superdestacado and Destacado listings that carry the Premiere crown. */
const PREMIER_PERCENT = 15;

const bucket = (kind, home) => seed(`${kind}|${home?.id}`) % 100000;
const byBucket = kind => (a, b) => bucket(kind, a) - bucket(kind, b) || a.id.localeCompare(b.id);

/**
 * Which listings are Súper destacado (60% of each operation) and which of those take online visit bookings (44% of the
 * operation, so about three of every four Súper destacados). Both are ranks over a stable hash of the id, not coin
 * flips, so the counts are exact: every marketplace share (20, 40, 60%) fits on a full page, and the share rules mix
 * Súper destacados with and without scheduling, which "marketplace on top" does not.
 */
const { superIds, featuredIds, visitIds } = (() => {
  const supers = new Set(), featured = new Set(), visits = new Set();
  for (const mode of ['buy', 'rent']) {
    const group = homes.filter(home => !home.development && home.mode === mode);
    const top = group.slice().sort(byBucket('super')).slice(0, Math.round(group.length * SUPER_SHARE));
    top.forEach(home => supers.add(home.id));
    const rest = group.filter(home => !supers.has(home.id)).sort(byBucket('featured'));
    rest.slice(0, Math.round(rest.length * FEATURED_SHARE_OF_REST)).forEach(home => featured.add(home.id));
    top.slice().sort(byBucket('visit')).slice(0, Math.round(group.length * VISIT_SHARE_OF_CATALOG)).forEach(home => visits.add(home.id));
  }
  return { superIds: supers, featuredIds: featured, visitIds: visits };
})();

/** Online visit scheduling: available only on Súper destacado listings, and not on all of them. Developments keep their own contact. */
export function allowsVisitScheduling(home) {
  if (!home || home.development) return false;
  return visitIds.has(home.id);
}

/**
 * Placement of a listing, from the best tier down:
 *   1. Superdestacado premiere   2. Superdestacado   3. Destacado premiere   4. Destacado   5. Simples (no tag)
 * Premiere (the crown) sits on a Superdestacado or a Destacado, never on a Simples.
 * Developments have no placement tier of their own and rank as Destacado.
 */
export function listingTier(home) {
  const dev = !home || home.development;
  const superListing = !dev && superIds.has(home.id);
  const featured = dev || (!superListing && featuredIds.has(home.id));
  const premier = !dev && (superListing || featured) && bucket('premier', home) % 100 < PREMIER_PERCENT;
  const rank = superListing ? (premier ? 1 : 2) : featured ? (premier ? 3 : 4) : 5;
  return {rank, super:superListing, featured, premier, simple:rank === 5};
}

/** The placement tag over the photo ("Superdestacado", "Destacado", with the crown for Premiere). Simples listings have none. */
export function tierTag(home, say) {
  const tier = listingTier(home);
  if (tier.simple) return null;
  return {
    id:'tier',
    kind:['', 'premier-super', 'super', 'premier-featured', 'featured'][tier.rank],
    label:tier.super ? say('Superdestaque', 'Superdestacado') : say('Destaque', 'Destacado'),
    crown:tier.premier,
  };
}

/** Line above the price: the property type, taken from the announcement title (never the tier or the operation). */
/** The catalog has no property-type field: a house is a listing whose title says so (and does not say apartment). */
export function isHouse(home) {
  const title = home?.title || '';
  return /\b(casa|residencia)\b/i.test(title) && !/\b(departamento|depto|dpto)\b/i.test(title);
}

/** A type chosen in the filters (house, condominium, office...) names the listing; "apartment" and "any" leave it to its own title. */
export const chosenType = type => type && type !== 'apartment' && type !== 'any' ? PROPERTY_TYPES.find(([key]) => key === type) || null : null;
export const isHouseType = type => type === 'house' || type === 'condominium';

export function propertyTypeLabel(home, say, type) {
  const chosen = chosenType(type);
  if (chosen) return say(chosen[1], chosen[2]);
  if (isHouse(home)) return say('Casa', 'Casa');
  const ids = new Set(listingText(home).attributes.map(item => item.id));
  if (ids.has('penthouse')) return 'Penthouse';
  if (ids.has('loft')) return 'Loft';
  return say('Apartamento', 'Departamento');
}

/** The results order within a tier is kept: a stable sort by placement tier, best first. */
export function sortByTier(items) {
  return items.map((home, index) => ({home, index, rank:listingTier(home).rank}))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(item => item.home);
}

/** Listings with and without scheduling in proportion, evenly spread, so neither kind clumps at the start of the group. */
function interleaveVisit(group) {
  const withVisit = group.filter(allowsVisitScheduling);
  const without = group.filter(home => !allowsVisitScheduling(home));
  if (!withVisit.length || !without.length) return group;
  const out = [];
  let a = 0, b = 0;
  while (a < withVisit.length || b < without.length) {
    const takeVisit = a < withVisit.length && (b >= without.length || (a + 0.5) / withVisit.length <= (b + 0.5) / without.length);
    out.push(takeVisit ? withVisit[a++] : without[b++]);
  }
  return out;
}

/**
 * Each page ordered by tier, so a Destacado never sits above a Súper destacado on the same page. Inside a tier the
 * listings with and without scheduling are interleaved, so the first rows show both kinds of Súper destacado.
 */
export function orderPagesByTier(items, pageSize) {
  const size = Math.max(1, pageSize | 0);
  const pages = [];
  for (let start = 0; start < items.length; start += size) {
    const page = sortByTier(items.slice(start, start + size));
    const groups = new Map();
    for (const home of page) {
      const rank = listingTier(home).rank;
      groups.set(rank, [...(groups.get(rank) || []), home]);
    }
    pages.push([...groups.values()].flatMap(interleaveVisit));
  }
  return pages.flat();
}

/**
 * Makes the first page of `items` hold `share` of listings with visit scheduling (the marketplace share), when the
 * results have enough of each kind. Works both ways, so 20%, 40% and 60% each hold. `items` arrive ordered by tier:
 * the listings that give way are the lowest-tier ones on the page and the ones that come in are the highest-tier
 * ones from the pages after it, so the hierarchy loses as little as possible. Call `orderPagesByTier` afterwards.
 */
export function mixVisitListings(items, pageSize, share = VISIT_SHARE) {
  const size = Math.min(Math.max(1, pageSize | 0), items.length);
  const target = Math.round(size * share);
  const result = items.slice();
  const onPage = result.slice(0, size);
  const count = onPage.filter(allowsVisitScheduling).length;
  const adding = count < target;
  const need = Math.abs(target - count);
  if (!need) return items;
  const giveWay = home => allowsVisitScheduling(home) !== adding;
  const slots = onPage.map((home, index) => giveWay(home) ? index : -1).filter(index => index >= 0).reverse();
  const pool = result.slice(size).filter(home => allowsVisitScheduling(home) === adding);
  const wanted = Math.min(need, pool.length, slots.length);
  if (!wanted) return items;
  for (let step = 0; step < wanted; step += 1) {
    const slot = slots[step];
    const incoming = pool[step];
    const from = result.indexOf(incoming);
    const current = result[slot];
    result[slot] = incoming;
    result[from] = current;
  }
  return result;
}

/** Visit slots offered on the listing: the next seven days from tomorrow (the advertiser confirms within 24 hours). */
/** Every 15 minutes from 08:00 to 18:00 (08:00, 08:15, …). */
export const VISIT_TIMES = Array.from({length:41}, (_, index) => `${String(8 + Math.floor(index / 4)).padStart(2, '0')}:${String((index % 4) * 15).padStart(2, '0')}`);
/** Times shown before "more times": two rows of four. */
export const VISIT_TIMES_VISIBLE = 8;
export const VISIT_DAYS = 7;

export function visitDays(now = new Date(), count = VISIT_DAYS) {
  return Array.from({length:count}, (_, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index + 1);
    const pad = value => String(value).padStart(2, '0');
    return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
  });
}

const localDate = iso => { const [year, month, day] = iso.split('-').map(Number); return new Date(year, month - 1, day); };

/** Visits are not offered on Saturday or Sunday; those days show greyed out and cannot be picked. */
export function visitDayAvailable(iso) {
  const weekday = localDate(iso).getDay();
  return weekday !== 0 && weekday !== 6;
}

/** Short weekday ("Mar"), zero-free day number ("1") and short month ("Dic") for the day chips. */
export function visitDayParts(iso, language = 'es-MX') {
  const date = localDate(iso);
  const part = options => new Intl.DateTimeFormat(language, options).format(date).replace('.', '');
  const cap = text => text.charAt(0).toUpperCase() + text.slice(1);
  return {weekday:cap(part({weekday:'short'})), day:String(date.getDate()), month:cap(part({month:'short'}))};
}

/** `2027-01-12` as a local date, never shifted by the time zone. */
export function visitDayLabel(iso, language = 'es-MX') {
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(language, {weekday:'short', day:'numeric', month:'short'}).format(new Date(year, month - 1, day));
}

/** The text the simulated receipt carries for a chosen slot. There is no free-text message when scheduling. */
export function visitMessage({home, date, time, language = 'es-MX'}) {
  const day = visitDayLabel(date, language);
  return language === 'pt-BR'
    ? `Olá, quero agendar uma visita a ${home.street}, ${home.area} (anúncio ${home.listingId}) em ${day} às ${time}.`
    : `Hola, quiero agendar una visita a ${home.street}, ${home.area} (anuncio ${home.listingId}) el ${day} a las ${time}.`;
}

/**
 * The results with the rest of the operation's catalog after them, for the marketplace mix: moving a page toward 20%
 * needs listings without scheduling from beyond the results. Never adds a listing already there, and with the
 * visit-only filter adds only listings that allow scheduling.
 */
export function withMarketExtras(items, {mode = 'buy', visit = 'any'} = {}) {
  const shown = new Set(items.map(home => home.id));
  const extras = homes.filter(home => !home.development && !shown.has(home.id) && home.mode === (mode === 'rent' ? 'rent' : 'buy') && (visit !== 'only' || allowsVisitScheduling(home)));
  return [...items, ...extras];
}

/** Rows of the results grid that "marketplace on top" fills. */
export const TOP_MARKET_ROWS = 2;

/**
 * "Marketplace on top": the first two rows of the grid are all listings with visit scheduling and the rows after them
 * are common listings. Marketplace listings left over go to the very end, so none of them is lost from the results.
 */
export function marketplaceOnTop(items, columns, rows = TOP_MARKET_ROWS) {
  const slots = Math.max(1, columns | 0) * rows;
  const market = items.filter(allowsVisitScheduling);
  const common = items.filter(home => !allowsVisitScheduling(home));
  return [...market.slice(0, slots), ...common, ...market.slice(slots)];
}
