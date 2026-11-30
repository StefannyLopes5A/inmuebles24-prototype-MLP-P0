import {seed} from './listingAdvertiser.js';

/**
 * Simulated listing services. Nothing here comes from the catalog snapshot: each flag is a stable
 * function of `home.id`, so a listing keeps the same services in every rail, page and session.
 */

/** Share of a catalog page (first results page) that should offer online visit scheduling. */
export const VISIT_SHARE = 0.4;
const VISIT_ELIGIBLE_PERCENT = 50;
const SPONSORED_PERCENT = 30;
const PREMIER_PERCENT = 12;

const bucket = (kind, home) => seed(`${kind}|${home?.id}`) % 100;

/** Online visit scheduling is offered by the advertiser. Developments keep their own contact. */
export function allowsVisitScheduling(home) {
  if (!home || home.development) return false;
  return bucket('visit', home) < VISIT_ELIGIBLE_PERCENT;
}

/**
 * Paid placement of a card: `premier` (sponsored with the crown), `sponsored`, or `null`.
 * Premier is always a subset of sponsored, so a listing is never premier alone.
 */
export function listingPlacement(home) {
  if (!home || home.development) return null;
  const value = bucket('placement', home);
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
 * Makes the first page of `items` hold `share` of listings with visit scheduling, when the results have enough.
 * Order is otherwise kept: schedulable listings from later pages swap into evenly spaced slots of the first page,
 * replacing a listing without scheduling that has the same tour-video status, so the tour spread survives.
 * Never removes scheduling from a page that already exceeds the share.
 */
export function mixVisitListings(items, pageSize, share = VISIT_SHARE) {
  const size = Math.min(Math.max(1, pageSize | 0), items.length);
  const target = Math.round(size * share);
  const result = items.slice();
  const onPage = result.slice(0, size);
  const missing = target - onPage.filter(allowsVisitScheduling).length;
  if (missing <= 0) return items;
  const pool = result.slice(size).filter(allowsVisitScheduling);
  if (!pool.length) return items;
  const slots = onPage.map((home, index) => allowsVisitScheduling(home) ? -1 : index).filter(index => index >= 0);
  const wanted = Math.min(missing, pool.length, slots.length);
  const picked = Array.from({length:wanted}, (_, step) => slots[Math.floor((step + 0.5) * slots.length / wanted)]);
  for (const slot of picked) {
    const current = result[slot];
    let match = pool.findIndex(home => Boolean(home.video) === Boolean(current.video));
    if (match < 0) match = 0;
    const [incoming] = pool.splice(match, 1);
    const from = result.indexOf(incoming);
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
