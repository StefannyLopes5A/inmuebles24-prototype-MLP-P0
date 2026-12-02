import React from 'react';
import {Icon} from './App.jsx';
import {useLanguage} from './i18n.jsx';

/** Editorial block of the home: five story cards in one row (no author), with a link to all news. Photos come from the Figma redesign; the prototype has no blog destination. */
const IMAGES = '/assets/home-evolution/blog/';
const STORIES = [
  {id: 'rent', image: `${IMAGES}feature.jpg`, title: 'Todo lo que debes de saber antes de poner en renta un departamento'},
  {id: 'taxes', image: `${IMAGES}taxes.jpg`, title: '¿Qué impuestos debo pagar al comprar o vender una casa?'},
  {id: 'guadalajara', image: `${IMAGES}guadalajara.jpg`, title: '¿Cuánto cuesta vivir en el centro de Guadalajara?'},
  {id: 'decor-desk', image: `${IMAGES}decor-desk.jpg`, title: 'Consejos para decorar con color negro tu casa'},
  {id: 'decor-wall', image: `${IMAGES}decor-wall.jpg`, title: 'Cómo combinar el negro con madera y luz natural'},
];

const META = 'Agosto de 2026 · 10 min de lectura';

export function HomeBlog() {
  const {t} = useLanguage();
  return <section className="home-blog" aria-labelledby="home-blog-title">
    <div className="home-blog-head">
      <h2 id="home-blog-title">{t('Últimas noticias de real estate')}</h2>
      <button type="button" className="home-blog-more">{t('Ver todas las noticias')}<Icon name="arrow" size={16}/></button>
    </div>
    <ul className="home-blog-list">
      {STORIES.map(story => <li key={story.id}>
        <article className="home-blog-item">
          <span className="home-blog-thumb"><img src={story.image} alt="" loading="lazy"/></span>
          <h3>{t(story.title)}</h3>
          <time>{t(META)}</time>
        </article>
      </li>)}
    </ul>
  </section>;
}
