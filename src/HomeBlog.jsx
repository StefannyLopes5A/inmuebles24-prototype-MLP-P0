import React from 'react';
import {Icon} from './App.jsx';
import {useLanguage} from './i18n.jsx';

/** Editorial block from the logged-out home: five stories, photo, title and date. The prototype has no blog destination. */
const IMAGES = '/assets/home-evolution/blog/';

const STORIES = [
  {id: 'rent', image: `${IMAGES}feature.jpg`, title: 'Antes de poner en renta tu departamento'},
  {id: 'taxes', image: `${IMAGES}taxes.jpg`, title: 'Impuestos al comprar o vender una casa'},
  {id: 'guadalajara', image: `${IMAGES}guadalajara.jpg`, title: '¿Cuánto cuesta vivir en el centro de Guadalajara?'},
  {id: 'decor-desk', image: `${IMAGES}decor-desk.jpg`, title: 'Consejos para decorar con color negro tu casa'},
  {id: 'decor-wall', image: `${IMAGES}decor-wall.jpg`, title: 'Cómo combinar el negro con madera y luz natural'},
];

const CAPTION = 'Guías, impuestos y consejos para comprar, rentar y vivir mejor tu casa.';
const META = 'Agosto de 2026 · 10 min de lectura';

const COPIES = 2;
const GAP = 16;
const DURATION = 520;
const COUNT = STORIES.length * COPIES;

/** Deck carousel: the card in the first slot shrinks, fades and drops behind while the next one slides over it. Infinite, driven by a float position. */
export function HomeBlog() {
  const {t} = useLanguage();
  const list = React.useRef(null);
  const state = React.useRef({position: 0, from: 0, target: 0, start: 0, frame: 0});
  const paint = React.useCallback(() => {
    const el = list.current;
    if (!el) return;
    const first = el.querySelector('li');
    const step = (first ? first.offsetWidth : 280) + GAP;
    const {position} = state.current;
    el.querySelectorAll('li').forEach((li, index) => {
      // r: 0 is the first slot, 1 the next card and so on; (-1, 0) is the card being covered; wraps so the row never ends.
      const r = ((index - position + 1) % COUNT + COUNT) % COUNT - 1;
      if (r < 0) {
        const q = -r;
        li.style.transform = `translateX(${(q * 28).toFixed(1)}px) scale(${(1 - q * 0.1).toFixed(3)})`;
        li.style.opacity = Math.max(0, 1 - q * 1.15).toFixed(3);
        li.style.zIndex = 1;
      } else {
        li.style.transform = `translateX(${(r * step).toFixed(1)}px)`;
        li.style.opacity = 1;
        li.style.zIndex = 2 + Math.round((COUNT - r) * 10);
      }
    });
  }, []);
  const tick = React.useCallback(now => {
    const s = state.current;
    const progress = Math.min(1, (now - s.start) / DURATION);
    const eased = 1 - Math.pow(1 - progress, 3);
    s.position = s.from + (s.target - s.from) * eased;
    paint();
    if (progress < 1) s.frame = requestAnimationFrame(tick);
  }, [paint]);
  const go = direction => {
    const s = state.current;
    cancelAnimationFrame(s.frame);
    s.target = Math.round(s.target) + direction;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.position = s.target;
      paint();
      return;
    }
    s.from = s.position;
    s.start = performance.now();
    s.frame = requestAnimationFrame(tick);
  };
  React.useLayoutEffect(() => {
    paint();
    window.addEventListener('resize', paint);
    return () => { window.removeEventListener('resize', paint); cancelAnimationFrame(state.current.frame); };
  }, [paint]);
  const drag = React.useRef(null);
  const items = Array.from({length: COPIES}, (_, copy) => STORIES.map(story => ({story, copy}))).flat();
  return <section className="home-blog" aria-labelledby="home-blog-title">
    <div className="home-blog-intro">
      <div className="home-blog-heading">
        <h2 id="home-blog-title">{t('Últimas noticias de real estate')}</h2>
        <p>{t(CAPTION)}</p>
      </div>
      <button type="button" className="btn-secondary home-blog-more">{t('Ver todas las noticias')}<Icon name="arrow" size={16} className="home-blog-more-arrow"/></button>
    </div>
    <div className="home-blog-carousel">
      <div className="rail-controls">
        <button className="icon-button" aria-label={t('Anterior')} onClick={() => go(-1)}><Icon name="back"/></button>
        <button className="icon-button" aria-label={t('Siguiente')} onClick={() => go(1)}><Icon name="arrow"/></button>
      </div>
      <ul className="home-blog-list" ref={list} tabIndex={0} aria-label={t('Últimas noticias de real estate')}
        onKeyDown={event => { if (event.key === 'ArrowRight') go(1); else if (event.key === 'ArrowLeft') go(-1); }}
        onPointerDown={event => { drag.current = event.clientX; }}
        onPointerUp={event => { if (drag.current === null) return; const dx = event.clientX - drag.current; drag.current = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}
        onPointerCancel={() => { drag.current = null; }}>
        {items.map(({story, copy}) => <li key={`${copy}-${story.id}`} aria-hidden={copy === 0 ? undefined : true}>
          <article className="home-blog-item">
            <img src={story.image} alt="" loading="lazy" draggable="false"/>
            <div className="home-blog-copy">
              <span className="home-blog-tag">Blog</span>
              <h3>{t(story.title)}</h3>
              <p>{t(META)}</p>
            </div>
          </article>
        </li>)}
      </ul>
    </div>
  </section>;
}
