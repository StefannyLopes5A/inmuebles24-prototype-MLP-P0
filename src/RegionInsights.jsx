import React, {Suspense, lazy, useEffect, useId, useMemo, useRef, useState} from 'react';
import {useLanguage} from './i18n';
import {listingPrice} from './data';
import {normalizeSearch} from './journey';
import {coloniaVision, textOf} from './mapWidgetContent.js';
import {regionLandmark} from './regionLandmark.js';
import {insightMode, referenceTotal, regionPhotos, regionSnapshot} from './priceInsights.js';
import {neighborhoodCentroid} from './mapLocations.js';
import {nearbyPois, poisFor} from './pois.js';
import {PropertyPreview, previewPhotoProps, usePropertyPreview} from './ideaPreview.jsx';

const RegionMap = lazy(() => import('./RegionMap.jsx'));
const FAN_SIZES = [86, 80, 98, 80, 86];
/** Same colored dots as the map's points of interest, one per neighbourhood topic. */
const DOT = {mobility: ['#2F6BFF', 'mobility'], safety: ['#16A34A', 'safety'], infrastructure: ['#9B4DFF', 'infra']};
const asset = name => `/assets/price-insights/${name}`;

/** Results section from Figma 12900:13949 ("about the region"): the colonia's reading and its median, highest and lowest prices. */
export function RegionInsights({search, onChange, onOpen, saved = [], onLike}) {
  const {language, money} = useLanguage();
  const pt = language === 'pt-BR', say = (br, es) => pt ? br : es;
  const current = normalizeSearch(search);
  const key = JSON.stringify([current.mode, current.areas, current.beds]);
  const snapshot = useMemo(() => regionSnapshot(search), [key]);
  const photos = useMemo(() => regionPhotos(search, {limit: FAN_SIZES.length}), [key]);
  const id = useId();
  const [guideNote, setGuideNote] = useState(false);
  const previewApi = usePropertyPreview('region-property-preview');
  // The map loads once the card is near the screen.
  const mapSlot = useRef(null);
  const [mapNear, setMapNear] = useState(false);
  useEffect(() => {
    const slot = mapSlot.current;
    if (!slot || mapNear) return;
    if (typeof IntersectionObserver === 'undefined') { setMapNear(true); return; }
    const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setMapNear(true); watch.disconnect(); } }, {rootMargin: '300px'});
    watch.observe(slot);
    return () => watch.disconnect();
  }, [mapNear, snapshot]);
  // The main points of interest around the colonia: the nearest few of each key category.
  const pois = useMemo(() => {
    const center = neighborhoodCentroid({area: snapshot?.area});
    if (!center) return [];
    return ['metro', 'parque', 'escola', 'hospital', 'supermercado'].flatMap(categoria => {
      const all = poisFor(null, [categoria]);
      const inArea = all.filter(feature => feature.properties.areas?.includes(snapshot.area));
      const pool = inArea.length ? inArea : nearbyPois(center, all, {radius: 2000, limit: 3});
      const names = new Set();
      return nearbyPois(center, pool, {radius: Infinity}).filter(feature => !names.has(feature.properties.name) && names.add(feature.properties.name)).slice(0, 2)
        .map(feature => ({categoria, name: categoria === 'metro' ? `${say('Metrô', 'Metro')} ${feature.properties.name}` : feature.properties.name, coordinates: feature.geometry.coordinates}));
    });
  }, [snapshot?.area, language]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!snapshot) return null;

  const {area, beds, median} = snapshot;
  const vision = coloniaVision(area);
  const reading = vision?.copy.closed.map(part => textOf(part.text, language)).join('');
  // Two paragraphs of different length (about 3 and 4 lines): the colonia's reading, split after its first sentence, each with a closing line.
  const sentences = reading ? reading.split(/(?<=[.!?])\s+/).filter(Boolean) : [];
  const paragraphs = [
    [sentences[0], say('É uma colônia com ritmo próprio, onde quase tudo fica por perto.', 'Es una colonia con ritmo propio, donde casi todo queda cerca.')],
    [sentences.slice(1).join(' '), say('Explore o guia do bairro para conhecer suas ruas.', 'Explora la guía del barrio para conocer sus calles.')],
  ].map(parts => parts.filter(Boolean).join(' ')).filter(Boolean);
  const landmark = regionLandmark(area, language);
    const nearby = vision?.nearby, neighbors = vision?.neighbors;
  const destination = vision?.commute ? textOf(vision.commute.destination, language) : '';
  const alcaldia = vision?.alcaldia || area;
  // Simulated resident rating (0-5) derived from the colonia's own figures, not from real reviews.
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const grade = value => (Math.round(value * 10) / 10).toFixed(1).replace('.', pt ? ',' : '.');
  const scores = vision ? {
    mobility: clamp(5 - nearby.metroMin * .1 - Math.max(0, (vision.commute?.minutes || 0) - 20) * .01, 2.5, 5),
    safety: clamp(1 + vision.feelSafe / 25, 1, 5),
    infrastructure: clamp(3 + Math.min(2, nearby.schools * .15 + nearby.parks * .2 + nearby.cafes * .02), 3, 5),
  } : {};
  const infoCards = vision ? [
    {id:'mobility', title:say('Mobilidade', 'Movilidad'), text:say(
      `Quem mora aqui valoriza a mobilidade. O metrô fica a ${nearby.metroMin} min a pé${vision.commute ? ` e ${destination} a ${vision.commute.minutes} min` : ''}.`,
      `Quienes viven aquí valoran la movilidad. El metro está a ${nearby.metroMin} min a pie${vision.commute ? ` y ${destination} a ${vision.commute.minutes} min` : ''}.`)},
    {id:'safety', title:say('Segurança', 'Seguridad'), text:say(
      `Quem mora aqui valoriza a segurança. Em ${alcaldia}, ${vision.feelSafe}% dos moradores se sente seguro.`,
      `Quienes viven aquí valoran la seguridad. En ${alcaldia}, el ${vision.feelSafe}% de los vecinos se siente seguro.`)},
    {id:'infrastructure', title:say('Infraestrutura', 'Infraestructura'), text:say(
      `Quem mora aqui valoriza a infraestrutura, com ${nearby.schools} escolas, ${nearby.parks} parques e ${nearby.cafes} cafés por perto.`,
      `Quienes viven aquí valoran la infraestructura, con ${nearby.schools} escuelas, ${nearby.parks} parques y ${nearby.cafes} cafés cerca.`)},
  ].map(card => ({...card, score: grade(scores[card.id])})) : [];
  const house = ['house', 'condominium'].includes(current.propertyType);
  const noun = house ? 'casas' : say('apartamentos', 'departamentos');
  const scope = beds ? say(`${noun} de ${beds}+ quartos em ${area}`, `${noun} de ${beds}+ recámaras en ${area}`) : say(`${noun} em ${area}`, `${noun} en ${area}`);
  const operation = insightMode(search) === 'rent' ? say('para alugar', 'en renta') : say('à venda', 'en venta');

  function applySearch(changes) {
    onChange({...search, ...changes});
    window.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
  }

  const actionNoun = noun.charAt(0).toUpperCase() + noun.slice(1);
  const cardClick = action => event => { if (!event.target.closest('button, a, .region-map-bg')) action(); };

  return <section className="region-insights" aria-label={`Sobre ${area}`}><PropertyPreview api={previewApi} saved={saved} onLike={onLike} onOpen={onOpen}/><div className="region-grid">
    <article className="region-card region-about" style={{'--tone': '#F5641E'}} aria-labelledby={`${id}-about`} onClick={cardClick(() => setGuideNote(true))}>
      <div className="region-about-body">
        <div className="region-fan">
          {photos.map((home, index) => <button type="button" key={home.id} className="region-fan-photo" data-index={index} style={{'--size':FAN_SIZES[index], '--i':index}}
            aria-label={say(`Prévia de ${home.title}`, `Vista previa de ${home.title}`)} {...previewPhotoProps(home, previewApi)}>
            <img src={home.image} alt="" loading="lazy"/>
          </button>)}
        </div>
        <div className="region-copy">
          <div className="region-title">
            <h2 id={`${id}-about`}>{say(`Assim se vive em ${area}`, `Así se vive en ${area}`)}</h2>
            <span className="region-tag">{referenceTotal(area)} {say('imóveis', 'inmuebles')}</span>
          </div>
          {paragraphs.map((text, index) => <p key={index} className="region-reading">{text}</p>)}
        </div>
      </div>
      <div className="region-guide">
        <button type="button" className="btn-secondary" onClick={() => setGuideNote(true)}>{say('Mostrar guia do bairro', 'Mostrar guía del barrio')}</button>
        <p className="region-guide-note" role="status">{guideNote ? say('Disponível fora deste protótipo.', 'Disponible fuera de este prototipo.') : ''}</p>
      </div>
    </article>

    <article className="region-card region-median" aria-labelledby={`${id}-median`} onClick={cardClick(() => applySearch({budget:median, minBudget:0}))}>
      <div ref={mapSlot} className="region-map-bg">
        {mapNear && <Suspense fallback={null}><RegionMap area={area} language={language} side="right" interactive pois={pois}/></Suspense>}
        <span className="region-quality">{landmark}</span>
      </div>
      <div className="region-glass region-median-panel">
        <strong className="region-figure">{money(median)}</strong>
        <span className="region-muted" id={`${id}-median`}>{say(`Valor médio de ${scope}`, `Valor medio de ${scope}`)}</span>
        <button type="button" className="region-link" onClick={() => applySearch({budget:median, minBudget:0})}>
          <span className="region-link-label">{actionNoun} {operation} {say('até', 'hasta')}</span>
          <span className="region-link-value">{money(median)} {say('em', 'en')} {area}<img src={asset('chevron-down.svg')} width="16" height="16" alt=""/></span>
        </button>
      </div>
    </article>

    {infoCards.map(card => <article key={card.id} className={`region-card region-info region-${card.id}`} style={{'--tone': DOT[card.id][0]}} aria-labelledby={`${id}-${card.id}`}>
      <div className="region-tile-panel">
        <div className="region-desc-head">
          <h3 id={`${id}-${card.id}`} className="region-info-title">{card.title}</h3>
          <span className="region-dot" aria-hidden="true" style={{'--poi-color': DOT[card.id][0], '--poi-icon': `url("/assets/region/${DOT[card.id][1]}.svg")`}}><span className="region-dot-glyph"/></span>
        </div>
        <p className="region-score"><strong>{card.score}</strong><span> /5</span></p>
        <p className="region-info-text">{card.text}</p>
      </div>
    </article>)}
  </div></section>;
}
