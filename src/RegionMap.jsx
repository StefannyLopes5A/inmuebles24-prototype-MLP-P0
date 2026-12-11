import React, {useEffect, useRef} from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {Protocol} from 'pmtiles';
import {buildMapStyle} from './mapStyle';
import {boundsCenter, featureBounds, placeFeature} from './coloniaPolygons.js';
import {neighborhoodCentroid} from './mapLocations.js';
import {POI_CATEGORY, poiIconUrl, poiLabel} from './poiCategories.js';

let protocolReady = false;
function ensureProtocol() {
  if (protocolReady) return;
  maplibregl.setWorkerUrl(mapWorkerUrl);
  maplibregl.addProtocol('pmtiles', new Protocol().tile);
  protocolReady = true;
}

// A stable default: a fresh [] on every render would rebuild the map (and drop its pins) each time the parent re-renders.
const NO_POIS = [];

/** A still map of one colonia: its outline over the city, drawn like the results map's focus (soft grey fill, thin dark line). */
/** `pins` (stable array of {id, coordinates, label}) draws price pins over the map, like the results map; `activePin` marks one of them, `onPinClick(id)` fires when one is clicked. Used by the home teaser. */
export default function RegionMap({area, language, interactive = false, pois = NO_POIS, padding = 28, pins = null, activePin = null, onPinClick = null}) {
  const host = useRef(null), mapRef = useRef(null), areaRef = useRef(null), pinEls = useRef(new Map());
  const pinClick = useRef(onPinClick);
  pinClick.current = onPinClick;
  useEffect(() => {
    ensureProtocol();
    const feature = placeFeature(area);
    const bounds = featureBounds(feature);
    const center = boundsCenter(bounds) || neighborhoodCentroid({area}) || [-99.1332, 19.4326];
    areaRef.current = center;
    const map = new maplibregl.Map({
      container: host.current, style: buildMapStyle({lang: language}), center, zoom: 13.4, minZoom: 10, maxZoom: 17,
      interactive, cooperativeGestures: false, attributionControl: false, dragRotate: false, pitchWithRotate: false, renderWorldCopies: false,
    });
    mapRef.current = map;
    // The pins wait for the first fully drawn frame (tiles included), so they never show before the map; a timeout covers slow tiles.
    const hostEl = host.current;
    delete hostEl.dataset.ready;
    const ready = () => { hostEl.dataset.ready = 'true'; };
    map.once('idle', ready);
    const readyTimer = setTimeout(ready, 4000);
    map.on('load', () => {
      map.resize();
      if (feature) {
        map.addSource('region', {type: 'geojson', data: feature});
        map.addLayer({id: 'region-fill', type: 'fill', source: 'region', paint: {'fill-color': '#111', 'fill-opacity': 0.07}});
        map.addLayer({id: 'region-line', type: 'line', source: 'region', paint: {'line-color': '#111', 'line-width': 1.6, 'line-opacity': 0.85}});
        if (bounds) map.fitBounds(bounds, {padding, duration: 0, maxZoom: 15.5});
      }
    });
    const markers = [];
    if (interactive) {
      // Ctrl + wheel zooms; a plain wheel keeps scrolling the page.
      map.scrollZoom.disable();
      const wheel = event => { if (event.ctrlKey || event.metaKey) { event.preventDefault(); map.scrollZoom.enable(); } else map.scrollZoom.disable(); };
      host.current.addEventListener('wheel', wheel, {passive: false});
      for (const [index, poi] of pois.entries()) {
        const category = POI_CATEGORY[poi.categoria];
        const el = document.createElement('div');
        el.className = 'region-poi';
        el.style.setProperty('--poi', category.color);
        el.style.setProperty('--i', index);
        el.style.setProperty('--ink-filter', category.ink === '#FFFFFF' ? 'invert(1)' : 'none');
        el.tabIndex = 0;
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', `${poiLabel(poi.categoria, language)}: ${poi.name}`);
        el.innerHTML = `<span class="region-poi-pin"><img src="${poiIconUrl(poi.categoria)}" alt="" width="16" height="16"/></span><span class="region-poi-name"></span>`;
        el.querySelector('.region-poi-name').textContent = poi.name;
        markers.push(new maplibregl.Marker({element: el}).setLngLat(poi.coordinates).addTo(map));
      }
      return () => { clearTimeout(readyTimer); hostEl.removeEventListener('wheel', wheel); markers.forEach(marker => marker.remove()); map.remove(); };
    }
    return () => { clearTimeout(readyTimer); map.remove(); };
  }, [area, language, interactive, pois, padding]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pins?.length) return undefined;
    const markers = pins.map((pin, index) => {
      const el = document.createElement('div');
      el.className = 'region-price-pin';
      el.dataset.pin = pin.id;
      el.style.setProperty('--i', index);
      el.innerHTML = '<span></span>';
      el.firstChild.textContent = pin.label;
      el.addEventListener('click', () => pinClick.current?.(pin.id));
      pinEls.current.set(pin.id, el);
      return new maplibregl.Marker({element: el}).setLngLat(pin.coordinates).addTo(map);
    });
    return () => { markers.forEach(marker => marker.remove()); pinEls.current.clear(); };
  }, [pins, area, language, interactive, padding]);
  useEffect(() => {
    pinEls.current.forEach((el, id) => el.classList.toggle('is-active', id === activePin));
  }, [activePin, pins]);
  // Zoom around the area itself, so the outline stays where it is (to the right of the price box) instead of drifting toward the map's centre.
  const zoom = delta => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({zoom: Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), map.getZoom() + delta)), around: areaRef.current || undefined, duration: 350});
  };
  return <>
    <div ref={host} className="region-map" aria-hidden={interactive ? undefined : 'true'}/>
    {interactive && <div className="region-zoom">
      <button type="button" aria-label={language === 'pt-BR' ? 'Aproximar' : 'Acercar'} onClick={() => zoom(1)}>+</button>
      <button type="button" aria-label={language === 'pt-BR' ? 'Afastar' : 'Alejar'} onClick={() => zoom(-1)}>−</button>
    </div>}
  </>;
}
