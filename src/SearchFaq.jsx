import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {useLanguage} from './i18n';
import {normalizeSearch} from './journey';
import {searchFaq} from './searchFaq.js';

/** From 1200px a fifth card fits. */
const WIDE = '(min-width:1200px)';

/** Lifestyle photos supplied by the product team (public/assets/search-faq), cropped to 4:5 and compressed. */
const PHOTOS = new Set(['notary', 'guarantee', 'credit', 'price', 'checklist']);
/** Cover tone per question: colour, photo cut-out shape and arc placement live in price-insights.css under [data-tone]. */
const TONES = {notary: 'orange', guarantee: 'peach', credit: 'sky', price: 'lilac', checklist: 'amber'};
const tone = id => TONES[id] || 'orange';
const FILES = {price: 'maintenance', checklist: 'living'};
const photo = id => `/assets/search-faq/${PHOTOS.has(id) ? FILES[id] || id : 'notary'}.jpg`;

const FAN = {
  '0': {x: 0, rot: 0, s: 1, z: 5},
  '-1': {x: -46, rot: -10, s: 0.94, z: 4},
  '1': {x: 50, rot: 11, s: 0.94, z: 3},
  '-2': {x: -16, rot: -16, s: 0.88, z: 2},
  '2': {x: 18, rot: 17, s: 0.88, z: 1},
};

function fanOffset(index, active, count) {
  let delta = index - active;
  if (delta > count / 2) delta -= count;
  if (delta < -count / 2) delta += count;
  return FAN[delta] || FAN[Math.sign(delta) * 2];
}

/** Results FAQ from Figma 12908:21304. A card grows on hover and flips to its answer; on a narrow page the cards fan out and swipe. */
export function SearchFaq({search}) {
  const {language} = useLanguage();
  const pt = language === 'pt-BR', say = (br, es) => pt ? br : es;
  const current = normalizeSearch(search);
  const key = JSON.stringify([current.mode, current.areas, current.budget, language]);
  const faq = useMemo(() => searchFaq(search, language), [key]);
  const [flipped, setFlipped] = useState(() => new Set());
  const [active, setActive] = useState(0);
  const [deck, setDeck] = useState(false);
  const [wide, setWide] = useState(() => typeof matchMedia === 'function' && matchMedia(WIDE).matches);
  const root = useRef(null), gesture = useRef(null), swiped = useRef(false);
  const titleId = useId();
  useEffect(() => {setFlipped(new Set()); setActive(0);}, [key]);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return undefined;
    const query = matchMedia(WIDE), update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const node = root.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setDeck(entry.contentRect.width < 700));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  if (!faq) return null;

  const {area, mode, items} = faq;
  const buying = mode !== 'rent';
  const cards = wide ? items : items.slice(0, 4);

  function toggle(id) {
    setFlipped(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function onCardClick(id, index) {
    if (swiped.current) {swiped.current = false; return;}
    if (deck && index !== active) {setActive(index); return;}
    toggle(id);
  }
  function onPointerDown(event) {
    if (!deck || event.button) return;
    gesture.current = {x: event.clientX, y: event.clientY};
  }
  function onPointerUp(event) {
    if (!gesture.current) return;
    const dx = event.clientX - gesture.current.x, dy = event.clientY - gesture.current.y;
    gesture.current = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    swiped.current = true;
    setFlipped(new Set());
    setActive(index => (index + (dx < 0 ? 1 : -1) + cards.length) % cards.length);
  }
  function onKeyDown(event) {
    if (!deck || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
    event.preventDefault();
    setFlipped(new Set());
    setActive(index => (index + (event.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length);
  }

  return <section ref={root} className={`search-faq${deck ? ' is-deck' : ''}`} aria-labelledby={titleId} onKeyDown={onKeyDown}>
    <div className="search-faq-head">
      <div className="search-faq-heading">
        <h2 id={titleId}>{buying
          ? say(`Perguntas frequentes sobre comprar em ${area}`, `Preguntas frecuentes sobre comprar en ${area}`)
          : say(`Perguntas frequentes sobre alugar em ${area}`, `Preguntas frecuentes sobre rentar en ${area}`)}</h2>
        <p>{say('Toque uma carta para ver a resposta. Valores de referência.', 'Toca una carta para ver la respuesta. Cifras de referencia.')}</p>
      </div>
      <button type="button" className="search-faq-cta is-head" onClick={() => {const next = (active + 1) % cards.length; setActive(next); setFlipped(deck ? new Set() : new Set([cards[next].id]));}}>
        {say('Todas as perguntas', 'Todas las preguntas')}
        <img src="/assets/price-insights/arrow-forward.svg" width="16" height="16" alt=""/>
      </button>
    </div>
    <div className="search-faq-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => {gesture.current = null;}}>
      {cards.map((card, index) => {
        const fan = fanOffset(index, active, cards.length);
        const open = flipped.has(card.id);
        return <div key={card.id} className="search-faq-slot" data-front={deck && index === active ? '' : undefined}
          style={deck ? {'--x': `${fan.x}px`, '--rot': `${fan.rot}deg`, '--s': fan.s, '--z': fan.z} : undefined}>
          <button type="button" className={`search-faq-card${open ? ' is-flipped' : ''}`} aria-expanded={open}
            aria-label={open ? say(`Voltar: ${card.question}`, `Volver: ${card.question}`) : card.question}
            onClick={() => onCardClick(card.id, index)}>
            <span className="search-faq-inner">
              <span className="search-faq-face has-photo" data-tone={tone(card.id)} aria-hidden={open || undefined}>
                <img className="search-faq-photo" src={photo(card.id)} alt="" loading="lazy" draggable="false"/>
                <svg className="search-faq-art" viewBox="0 0 240 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
                  <path className="is-a" d="M-20 250 C 40 170, 150 170, 200 250"/>
                  <path className="is-b" d="M150 20 C 230 40, 260 120, 215 175"/>
                </svg>
                <span className="search-faq-copy">
                  <span className="search-faq-question">{card.question}</span>
                  <span className="search-faq-go icon-btn icon-btn--solid"><img src="/assets/price-insights/arrow-up.svg" width="16" height="16" alt=""/></span>
                </span>
              </span>
              <span className="search-faq-face search-faq-back" data-tone={tone(card.id)} aria-hidden={!open || undefined}>
                <span className="search-faq-copy">
                  <span className="search-faq-question">{card.question}</span>
                  <span className="search-faq-answer">{card.answer}</span>
                  {card.note && <span className="search-faq-note">{card.note}</span>}
                </span>
                <span className="search-faq-actions">
                  <span className="search-faq-link">{say('Voltar', 'Volver')}</span>
                  <span className="search-faq-go is-back icon-btn icon-btn--solid"><img src="/assets/price-insights/arrow-up.svg" width="16" height="16" alt=""/></span>
                </span>
              </span>
            </span>
          </button>
        </div>;
      })}
    </div>
    {deck && <p className="search-faq-count" aria-live="polite">{say(`Pergunta ${active + 1} de ${cards.length}. Deslize para trocar.`, `Pregunta ${active + 1} de ${cards.length}. Desliza para cambiar.`)}</p>}
    <button type="button" className="search-faq-cta is-foot" onClick={() => {const next = (active + 1) % cards.length; setActive(next); setFlipped(deck ? new Set() : new Set([cards[next].id]));}}>
      {say('Todas as perguntas', 'Todas las preguntas')}
      <img src="/assets/price-insights/arrow-forward.svg" width="16" height="16" alt=""/>
    </button>
  </section>;
}
