import {marketFacts, searchFit} from './moraAnalysis.js';
import {advertiserFor} from './listingAdvertiser.js';
import {allowsVisitScheduling, tierTag} from './listingServices.js';

export const LISTING_TAG_LIMIT = 2;
const NEW_LISTING_DAYS = 14;

export function agencyTopService(rating) {
  return rating >= 4.7;
}

export function agencyServiceTooltip(say) {
  return say(
    'Esta imobiliária tem um serviço com nota 4,7 ou mais.',
    'Esta inmobiliaria tiene un servicio con calificación de 4,7 o más.',
  );
}

/** Every filter the visitor set is met and the advertiser is one of the top-rated agencies: it works as "recommended". */
function isPerfectMatch(home, search, pref, language) {
  if (!search || !agencyTopService(advertiserFor(home).rating)) return false;
  const fit = searchFit(home, search, pref, {language});
  if (!fit?.criteria?.length) return false;
  const decided = fit.criteria.filter(item => item.status !== 'unknown');
  return decided.length > 0 && decided.every(item => item.status === 'met');
}

/**
 * Tags over the photo, at most `max` (two). The placement tier (Superdestacado, Destacado, with the crown for
 * Premiere) is always kept; Simples listings have none. The other slot goes to the first of: Match perfecto,
 * the active sort's signal, Visualizado, Visita online, Nuevo (returning visitors only). In the visit carousel
 * (`visitFirst`) Visita online outranks all of them, so each card there shows it plus its tier.
 * No tag describes the property: characteristics stay in the facts.
 */
export function listingCardTags(home, {search, pref = 'none', language = 'es-MX', contacted = false, max = LISTING_TAG_LIMIT, signal = null, returning = false, viewed = false, visitFirst = false} = {}) {
  const say = (br, es) => (language === 'pt-BR' ? br : es);
  const limit = Math.max(0, contacted ? max - 1 : max);
  const placement = tierTag(home, say);
  const candidates = [];

  if (isPerfectMatch(home, search, pref, language)) candidates.push({id:'match', priority:100, label:say('Match perfeito', 'Match perfecto')});
  if (signal) candidates.push({id:'signal', priority:95, label:signal});
  if (viewed) candidates.push({id:'viewed', priority:92, label:say('Visualizado', 'Visualizado')});
  if (allowsVisitScheduling(home)) candidates.push({id:'visit', priority:visitFirst ? 1000 : 90, label:say('Visita online', 'Visita en línea')});
  if (returning && marketFacts(home).days <= NEW_LISTING_DAYS) candidates.push({id:'new', priority:72, label:say('Novo', 'Nuevo')});

  const others = candidates.sort((a, b) => b.priority - a.priority).slice(0, Math.max(0, limit - (placement ? 1 : 0)));
  return placement && limit > 0 ? [...others, placement] : others;
}
