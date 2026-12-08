import React, {Suspense, lazy, useEffect, useId, useMemo, useRef, useState} from 'react';
import {useReducedMotion} from 'motion/react';
import {MoraWords, wordCount} from './MoraVoice.jsx';
import {SOFT_MOTION} from './homeIntro.js';
import {useLanguage} from './i18n';
import {normalizeSearch} from './journey';
import {coloniaVision, textOf} from './mapWidgetContent.js';
import {regionLandmark, regionPois, regionReferenceCount} from './regionLandmark.js';
import {insightMode, regionSnapshot} from './priceInsights.js';
import {PropertyPreview, usePropertyPreview} from './ideaPreview.jsx';

/** Descriptions already typed this visit: the next hover shows them written. */
const TYPED = new Set();
/** The paragraphs start inking in once the box has opened (about its 520 ms transition). */
const TYPE_LEAD = Math.ceil(520 / SOFT_MOTION.wordStep);

const RegionMap = lazy(() => import('./RegionMap.jsx'));
const asset = name => `/assets/price-insights/${name}`;
/** Same colored dots as the map's points of interest, one per neighbourhood topic. */
const DOT = {mobility: ['#2F6BFF', 'mobility'], safety: ['#16A34A', 'safety'], infra: ['#9B4DFF', 'infra']};

/** Resident thumbnails from the Figma redesign (file "Rediseño del listado 2025", node 13349:4612), in a different order on each card. */
const RATER_PHOTOS = [1, 2, 3, 4].map(n => `/assets/region/raters/rater-${n}.png`);
const RATERS = {
  mobility: [0, 1, 2, 3],
  safety: [2, 0, 3, 1],
  infra: [1, 3, 0, 2],
};

/** Results section from Figma 12900:13949 ("about the region"): the colonia's reading and its median, highest and lowest prices. */
export function RegionInsights({search, onChange, onOpen, onGuide, saved = [], onLike}) {
  const {language, money} = useLanguage();
  const pt = language === 'pt-BR', say = (br, es) => pt ? br : es;
  const current = normalizeSearch(search);
  const key = JSON.stringify([current.mode, current.areas, current.beds]);
  const snapshot = useMemo(() => regionSnapshot(search), [key]);
  const area0 = snapshot?.area;
  const pois = useMemo(() => area0 ? regionPois(area0) : [], [area0]);
  const [mapPadding, setMapPadding] = useState({top:40, bottom:40, right:40, left:40});
  const id = useId();
  const previewApi = usePropertyPreview('region-property-preview');
  // Entrance: the section fades and rises in once, the first time it scrolls into view (children stagger in CSS).
  const root = useRef(null);
  const [revealed, setRevealed] = useState(false);
  // Hovering a rating card replays its avatars' entrance (a new key remounts them); a replay is ignored while the last one is still running.
  const [replays, setReplays] = useState({});
  const lastReplay = useRef({});
  const replay = key => {
    const now = Date.now();
    if (now - (lastReplay.current[key] || 0) < 1400) return;
    lastReplay.current[key] = now;
    setReplays(previous => ({...previous, [key]: (previous[key] || 0) + 1}));
  };
  useEffect(() => {
    const node = root.current;
    if (!node || revealed) return;
    if (typeof IntersectionObserver === 'undefined') { setRevealed(true); return; }
    const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setRevealed(true); watch.disconnect(); } }, {threshold: 0.12});
    watch.observe(node);
    return () => watch.disconnect();
  }, [revealed, snapshot]);
  // Paragraphs two and three ink in word by word, like Mora's text, the first time the card is hovered or focused for each place; later hovers show them already written.
  const reduce = useReducedMotion();
  const typeKey = `${area0}|${language}`;
  const [typeOn, setTypeOn] = useState(false);
  useEffect(() => { setTypeOn(false); }, [typeKey]);
  // On a phone the card starts short (first paragraph only) and opens on tap; the desktop hover opening is untouched.
  const [more, setMore] = useState(false);
  const [guideNote, setGuideNote] = useState(false);
  useEffect(() => { setMore(false); }, [typeKey]);
  const startTyping = () => { if (reduce || TYPED.has(typeKey)) return; TYPED.add(typeKey); setTypeOn(true); };
  const stopTyping = event => { if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':focus-within')) setTypeOn(false); };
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
  // On a wide card the colonia sits in the right half, clear of the glass panel; stacked on a phone it is centred.
  useEffect(() => {
    const slot = mapSlot.current;
    if (!slot || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const {width, height} = slot.getBoundingClientRect();
      if (!width) return;
      // The colonia keeps clear of the glass panel: on a narrower card the panel covers more of the map, so the left padding follows its real edge.
      const glass = slot.parentElement?.querySelector('.region-glass');
      const clear = glass && getComputedStyle(glass).position === 'absolute' ? Math.round(glass.getBoundingClientRect().right - slot.getBoundingClientRect().left + 24) : 0;
      // Only a stacked card (the panel above the map, not over it) centres the colonia. A short map beside the panel, as on a smaller laptop, still keeps it clear.
      const over = glass && getComputedStyle(glass).position === 'absolute';
      // Stacked on a phone the panel lies across the bottom of the map: the colonia is framed in the free area above it.
      const panel = over ? glass.getBoundingClientRect() : null;
      const bottomPanel = panel && panel.width >= width * 0.8;
      const next = bottomPanel ? {top:56, bottom:Math.round(slot.getBoundingClientRect().bottom - panel.top + 16), left:24, right:24} : !over ? {top:20, bottom:20, left:20, right:20} : {top:height <= 260 ? 24 : 40, bottom:height <= 260 ? 24 : 40, right:40, left:Math.min(Math.round(width * 0.7), Math.max(Math.round(width * 0.45), clear))};
      setMapPadding(prev => prev.top === next.top && prev.left === next.left && prev.right === next.right && prev.bottom === next.bottom ? prev : next);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(slot); measure();
    const glassEl = slot.parentElement?.querySelector('.region-glass');
    if (glassEl) watch.observe(glassEl);
    return () => watch.disconnect();
  }, [snapshot]);
  if (!snapshot) return null;

  const {area, beds, median} = snapshot;
  const referenceCount = regionReferenceCount(area);
  const vision = coloniaVision(area);
  const reading = vision?.copy.closed.map(part => textOf(part.text, language)).join('');
  const landmark = regionLandmark(area, language);
  const house = ['house', 'condominium'].includes(current.propertyType);
  const noun = house ? 'casas' : say('apartamentos', 'departamentos');
  const scope = beds ? say(`${noun} de ${beds}+ quartos em ${area}`, `${noun} de ${beds}+ recámaras en ${area}`) : say(`${noun} em ${area}`, `${noun} en ${area}`);
  const operation = insightMode(search) === 'rent' ? say('para alugar', 'en renta') : say('à venda', 'en venta');

  function applySearch(changes) {
    onChange({...search, ...changes});
    window.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
  }

  const actionNoun = noun.charAt(0).toUpperCase() + noun.slice(1);
  const action = `${actionNoun} ${operation} ${say('até', 'hasta')} ${money(median)} ${say('em', 'en')} ${area}`;
  const [lead, ...rest] = (reading || '').split('. ');
  const second = rest.join('. ');
  const guideHint = say(' Explore o guia do bairro para conhecer as ruas. Veja também o mapa para ter uma ideia das distâncias a pé e confirme com o anunciante os detalhes que mais importam para você.', ' Explora la guía del barrio para conocer sus calles. Revisa también el mapa para tener una idea de las distancias a pie y confirma con el anunciante los detalles que más te importan.');
  const nearby = vision?.nearby;
  const band = vision?.safetyBand;
  // Simulated resident scores (1-5), derived from the colonia's own figures; not real survey data.
  const grade = value => Math.min(5, Math.max(1, Math.round(value * 10) / 10));
  const score = vision ? {
    mobility: grade(4.9 - nearby.metroMin * 0.08 - Math.max(0, vision.commute.minutes - 20) * 0.01),
    safety: grade(1 + 4 * vision.feelSafe / 100),
    infra: grade(3 + (nearby.schools + nearby.parks + nearby.cafes) / 20),
  } : {};
  const cards = vision ? [
    {key:'mobility', title:say('Mobilidade', 'Movilidad'), text:say(
      `Metrô a ${nearby.metroMin} min a pé e ${textOf(vision.commute.destination, language)} a ${vision.commute.minutes} min.`,
      `Metro a ${nearby.metroMin} min a pie y ${textOf(vision.commute.destination, language)} a ${vision.commute.minutes} min.`)},
    {key:'safety', title:say('Segurança', 'Seguridad'), text:say(
      `${vision.feelSafe}% dos vizinhos se sentem seguros.`,
      `El ${vision.feelSafe}% de los vecinos se siente seguro.`)},
    {key:'infra', title:say('Infraestrutura', 'Infraestructura'), text:say(
      `${nearby.schools} escolas, ${nearby.parks} parques e ${nearby.cafes} cafés por perto.`,
      `${nearby.schools} escuelas, ${nearby.parks} parques y ${nearby.cafes} cafés cerca.`)},
  ] : [];

  return <section ref={root} className="region-insights" data-revealed={revealed || undefined} aria-label={`Sobre ${area}`}><PropertyPreview api={previewApi} saved={saved} onLike={onLike} onOpen={onOpen}/><div className="region-layout">
    <article tabIndex={0} data-more={more || undefined} onClick={event => { if (!event.target.closest('button')) setMore(value => !value); }} onMouseEnter={startTyping} onFocus={startTyping} onMouseLeave={stopTyping} onBlur={stopTyping} className="region-card region-about" style={{'--tone': '#F5641E'}} aria-labelledby={`${id}-about`}>
      <div className="region-about-photo" aria-hidden="true"><img src="/assets/region/about-balcony.webp" alt="" loading="lazy" decoding="async"/></div>
      <div className="region-about-glass">
        <div className="region-about-head">
          <h2 id={`${id}-about`}>{say(`Assim se vive em ${area}`, `Así se vive en ${area}`)}</h2>
          <span className="region-tag">{referenceCount} {say('imóveis', 'inmuebles')}</span>
        </div>
        <button type="button" className="icon-btn icon-btn--solid region-about-toggle" aria-expanded={more} aria-label={more ? say('Mostrar menos', 'Mostrar menos') : say('Mostrar mais', 'Mostrar más')} onClick={event => { event.stopPropagation(); setMore(value => !value); }}>
          <img src="/assets/price-insights/arrow-up.svg" width="16" height="16" alt="" style={{rotate: more ? '135deg' : '-45deg'}}/>
        </button>
        <div className="region-copy region-about-text">
          <p className="region-about-p">{lead ? `${lead}.` : guideHint.trim()}</p>
          {second && <p className="region-about-p">{`${second}${second.endsWith('.') ? '' : '.'}`}</p>}
          {second && <MoraWords key={`${typeKey}|3`} className="region-about-p" animate={typeOn} offset={TYPE_LEAD} text={guideHint.trim()}/>}
          {!second && lead && <MoraWords key={`${typeKey}|2`} className="region-about-p" animate={typeOn} offset={TYPE_LEAD} text={guideHint.trim()}/>}
        </div>
        <div className="region-guide-slot"><div className="region-guide-slot-in">
          <button type="button" className="btn-secondary region-guide" onClick={onGuide || (() => setGuideNote(true))}>{say('Mostrar guia do bairro', 'Mostrar guía del barrio')}</button>
          <p className="region-guide-note" role="status">{guideNote ? say('Disponível fora deste protótipo.', 'Disponible fuera de este prototipo.') : ''}</p>
        </div></div>
      </div>
    </article>
    <article className="region-card region-featured" aria-labelledby={`${id}-median`}>
      <div ref={mapSlot} className="region-map-bg">
        {mapNear && <Suspense fallback={null}><RegionMap area={area} language={language} interactive pois={pois} padding={mapPadding}/></Suspense>}
      </div>
      <div className="region-glass">
        <h3 className="region-featured-price">{money(median)}</h3>
        <div className="region-copy">
          <p id={`${id}-median`}>{say(`Valor médio de ${scope}`, `Valor medio de ${scope}`)}</p>
        </div>
        <div className="region-glass-link">
          <p>{actionNoun} {operation} {say('até', 'hasta')}</p>
          <button type="button" className="region-link" onClick={() => applySearch({budget:median, minBudget:0})}>
            {money(median)} {say('em', 'en')} {area}
            <img src={asset('chevron-down.svg')} width="16" height="16" alt=""/>
          </button>
        </div>
      </div>
      <span className="region-quality">{landmark}</span>
    </article>
    <div className="region-reads" role="group" tabIndex={0} aria-label={say('Notas da região', 'Calificaciones de la zona')}>
    {cards.map((card, cardIndex) => <article key={card.key} className="region-card region-desc" style={{'--tone': DOT[card.key][0]}} onMouseEnter={() => replay(card.key)}>
      <div className="region-desc-head">
        <h3>{card.title}</h3>
        <span className="region-raters" aria-hidden="true">{RATERS[card.key].map((index, position) => <img key={`${index}-${replays[card.key] || 0}`} className="region-rater" style={replays[card.key] ? {'--r': position, '--rd': '0ms'} : {'--r': cardIndex * 4 + position}} src={RATER_PHOTOS[index]} alt="" width="28" height="28" loading="lazy" decoding="async"/>)}</span>
      </div>
      <p className="region-score" aria-label={say(`Nota ${score[card.key].toLocaleString('pt-BR')} de 5`, `Nota ${score[card.key].toLocaleString('es-MX')} de 5`)}><strong>{score[card.key].toLocaleString(pt ? 'pt-BR' : 'es-MX', {minimumFractionDigits:1})}</strong><span aria-hidden="true">/5</span></p>
      <p>{card.text}</p>
    </article>)}
    </div>
  </div></section>;
}
