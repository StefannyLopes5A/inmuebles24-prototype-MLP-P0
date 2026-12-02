import React, {useEffect, useRef} from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {Protocol} from 'pmtiles';
import {buildMapStyle} from './mapStyle';
import {boundsCenter, featureBounds, placeFeature} from './coloniaPolygons.js';
import {neighborhoodCentroid} from './mapLocations.js';
import {POI_CATEGORY, poiIconUrl} from './poiCategories.js';

let protocolReady = false;
function ensureProtocol() {
  if (protocolReady) return;
  maplibregl.setWorkerUrl(mapWorkerUrl);
  maplibregl.addProtocol('pmtiles', new Protocol().tile);
  protocolReady = true;
}

/** A still map of one colonia (`side="right"` keeps the outline in the right half of a wide map, clear of a panel on the left): its outline over the city, drawn like the results map's focus (soft grey fill, thin dark line). */
export default function RegionMap({area, language, side, interactive = false, pois = []}) {
  const host = useRef(null);
  useEffect(() => {
    ensureProtocol();
    const feature = placeFeature(area);
    const bounds = featureBounds(feature);
    const center = boundsCenter(bounds) || neighborhoodCentroid({area}) || [-99.1332, 19.4326];
    const map = new maplibregl.Map({
      container: host.current, style: buildMapStyle({lang: language}), center, zoom: 13.4, minZoom: 10, maxZoom: 17,
      interactive, cooperativeGestures: interactive, attributionControl: false, dragRotate: false, pitchWithRotate: false, renderWorldCopies: false,
    });
    if (interactive) map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
    for (const poi of pois) {
      const category = POI_CATEGORY[poi.categoria];
      if (!category || !poi.coordinates) continue;
      const pin = document.createElement('div');
      pin.className = 'region-poi';
      pin.setAttribute('role', 'img');
      pin.setAttribute('aria-label', poi.name);
      pin.dataset.name = poi.name;
      pin.style.setProperty('--poi', category.color);
      const icon = document.createElement('img');
      icon.src = poiIconUrl(poi.categoria); icon.alt = ''; icon.width = 16; icon.height = 16;
      if (category.ink === '#FFFFFF') icon.style.filter = 'brightness(0) invert(1)';
      pin.append(icon);
      new maplibregl.Marker({element: pin}).setLngLat(poi.coordinates).addTo(map);
    }
    map.on('load', () => {
      map.resize();
      if (feature) {
        map.addSource('region', {type: 'geojson', data: feature});
        map.addLayer({id: 'region-fill', type: 'fill', source: 'region', paint: {'fill-color': '#111', 'fill-opacity': 0.07}});
        map.addLayer({id: 'region-line', type: 'line', source: 'region', paint: {'line-color': '#111', 'line-width': 1.6, 'line-opacity': 0.85}});
        if (bounds) {
          const width = host.current?.clientWidth || 0;
          const padding = side === 'right' && width >= 640 ? {top: 24, bottom: 24, right: 24, left: Math.round(Math.min(416, width * 0.55))} : 28;
          map.fitBounds(bounds, {padding, duration: 0, maxZoom: 15.5});
        }
      }
    });
    return () => map.remove();
  }, [area, language, side, interactive, pois]);
  return interactive
    ? <div ref={host} className="region-map" role="group" aria-label={area}/>
    : <div ref={host} className="region-map" aria-hidden="true"/>;
}
