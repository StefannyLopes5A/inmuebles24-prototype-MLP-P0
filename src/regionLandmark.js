import {placesAround, poisNear} from './pois.js';
import {neighborhoodCentroid} from './mapLocations.js';

/**
 * The name that stands for a colonia on its card: its park first, then its metro station, then the colonia itself.
 * Names come from the catalog's real points of interest (`pois.json`).
 */
export function regionLandmark(area, language = 'es-MX') {
  const center = neighborhoodCentroid({area});
  const found = center ? placesAround(center, ['parque', 'metro'], {area, limit: 1}) : null;
  const park = found?.parque?.items?.[0]?.name;
  if (park) return park;
  const station = found?.metro?.items?.[0]?.name;
  if (station) return `${language === 'pt-BR' ? 'Metrô' : 'Metro'} ${station}`;
  return area;
}

export const REGION_POI_CATEGORIES = ['metro', 'parque', 'escola', 'hospital', 'supermercado'];

/** Two catalog points per category nearest the colonia centre, for the region map. Names come from `pois.json`. */
export function regionPois(area, perCategory = 2) {
  const center = neighborhoodCentroid({area});
  if (!center) return [];
  const out = [];
  for (const categoria of REGION_POI_CATEGORIES) {
    const seen = new Set();
    for (const feature of poisNear(center, [categoria], {radius: 2500})) {
      const {id, name} = feature.properties;
      if (!name || seen.has(name)) continue;
      seen.add(name);
      out.push({id, name, categoria, coordinates: feature.geometry.coordinates});
      if (seen.size >= perCategory) break;
    }
  }
  return out;
}

/** Stable reference total of listings per colonia (simulated; not from the catalog). */
export function regionReferenceCount(area) {
  let value = 2166136261;
  for (const char of String(area)) value = Math.imul(value ^ char.codePointAt(0), 16777619);
  return 120 + ((value >>> 0) % 420);
}
