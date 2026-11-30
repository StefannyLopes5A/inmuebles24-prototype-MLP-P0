import {seed} from './listingAdvertiser.js';
import {homes} from './data.js';

/**
 * Simulated listing services. Nothing here comes from the catalog snapshot: each flag is a stable
 * function of `home.id`, so a listing keeps the same services in every rail, page and session.
 */

/** Share of a catalog page (first results page) that should offer online visit scheduling. */
export const VISIT_SHARE = 0.4;
/** Share of each operation's catalog that takes online visit bookings. Enough left over for a 20% marketplace page. */
const VISIT_ELIGIBLE_SHARE = 0.44;
const SPONSORED_PERCENT = 30;
const PREMIER_PERCENT = 12;

const bucket = (kind, home) => seed(`${kind}|${home?.id}`) % 100000;

/**
 * Which listings take online visit bookings: the first 44% of each operation, ranked by a stable hash of the id. The
 * rank (not a per-listing coin flip) keeps the counts exact, so every marketplace share can be shown on a full page.
 */
const visitIds = (() => {
  const ids = new Set();
  for (const mode of ['buy', 'rent']) {
    const group = homes.filter(home => !home.development && home.mode === mode).sort((a, b) => bucket('visit', a) - bucket('visit', b) || a.id.localeCompare(b.id));
    group.slice(0, Math.round(group.length * VISIT_ELIGIBLE_SHARE)).forEach(home => ids.add(home.id));
  }
  return ids;
})();
/** Online visit scheduling is offered by the advertiser. Developments keep their own contact. */
export function allowsVisitScheduling(home) {
  if (!home || home.development) return false;
  return visitIds.has(home.id);
}

/**
 * Paid placement of a card: `premier` (sponsored with the crown), `sponsored`, or `null`.
 * Premier is always a subset of sponsored, so a listing is never premier alone.
 */
export function listingPlacement(home) {
  if (!home || home.development) return null;
  const value = bucket('placement', home) % 100;
  if (value < PREMIER_PERCENT) return 'premier';
  if (value < SPONSORED_PERCENT) return 'sponsored';
  return null;
}

/** Property type shown on the card when the listing is neither sponsored nor premier. */
export function propertyTypeLabel(home, say) {
  if (home?.development) return say('Empreendimento', 'Desarrollo');
  return say('Apartamento', 'Departamento');
}

/** Label above the price: placement when paid, otherwise the property type. */
export function cardKicker(home, say) {
  const placement = listingPlacement(home);
  if (placement) return {kind:placement, label:say('Patrocinado', 'Patrocinado'), crown:placement === 'premier'};
  return {kind:'type', label:propertyTypeLabel(home, say), crown:false};
}

/**
 * Makes the first page of `items` hold `share` of listings with visit scheduling (the marketplace share), when the
 * results have enough of each kind. Order is otherwise kept: a listing from a later page swaps into an evenly spaced
 * slot of the first page, taking the place of one of the other kind with the same tour-video status, so the tour
 * spread survives. Works both ways, so 20%, 40% and 60% each hold on a catalog where half the listings qualify.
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
  // Slots to replace are listings of the kind that must give way. A swap pairs listings with the same tour-video
  // status, so the tour spread survives; non-tour pairs go first, tour pairs only if more are still needed.
  const giveWay = home => allowsVisitScheduling(home) !== adding;
  let left = need;
  for (const video of [false, true]) {
    if (left <= 0) break;
    const pool = result.slice(size).filter(home => allowsVisitScheduling(home) === adding && Boolean(home.video) === video);
    const slots = onPage.map((home, index) => giveWay(home) && Boolean(home.video) === video ? index : -1).filter(index => index >= 0);
    const wanted = Math.min(left, pool.length, slots.length);
    for (let step = 0; step < wanted; step += 1) {
      const slot = slots[Math.floor((step + 0.5) * slots.length / wanted)];
      const incoming = pool[step];
      const from = result.indexOf(incoming);
      const current = result[slot];
      result[slot] = incoming;
      result[from] = current;
    }
    left -= wanted;
  }
  if (left === need) return items;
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
