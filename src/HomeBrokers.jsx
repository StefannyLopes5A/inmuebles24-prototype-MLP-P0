import React, {useState} from 'react';
import {useLanguage} from './i18n.jsx';
import {Icon} from './App.jsx';

const TITLE = 'Nuestras inmobiliarias más destacadas';
const CAPTION = 'Explora las mejores propiedades del mercado y encuentra tu hogar ideal.';
// Same star as the agency seal on the listing cards.
const SEAL_PATH = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z';
const LEVEL = 'Nivel {level} / {count} calificaciones';

/**
 * Fictional agencies. Logos come from the Figma fan (node 12942-14268). They scroll in an endless,
 * hover-paused carousel; the list is rendered four times (the track shifts by one set) so the loop is seamless.
 */
const BROKERS = [
  {id: 'alto', name: 'Alto', level: 5, count: 240},
  {id: 'vertice', name: 'Vértice', level: 5, count: 186},
  {id: 'casa-viva', name: 'Casa Viva', level: 4, count: 152},
  {id: 'horizonte', name: 'Horizonte', level: 5, count: 210},
  {id: 'aura', name: 'Aura', level: 5, count: 300},
  {id: 'raiz', name: 'Raíz', level: 5, count: 168},
  {id: 'nexo', name: 'Nexo', level: 4, count: 134},
  {id: 'orla', name: 'Orla', level: 5, count: 121},
  {id: 'prisma', name: 'Prisma', level: 4, count: 98},
];

export function HomeBrokers({search, onSearch, onIntroDone, onChoose, onSelect}) {
  const {t, language} = useLanguage();
  const say = (pt, es) => language === 'pt-BR' ? pt : es;
  // Phones have no hover: a tap on a logo pauses the carousel and shows that agency's rating.
  const [active, setActive] = useState(null);

  function handleSelect(broker) {
    onIntroDone?.();
    onChoose?.('template');
    if (onSelect) {
      onSelect(broker);
    } else if (onSearch) {
      onSearch(current => ({
        ...current,
        note: broker.name,
        fromIdea: false,
      }));
    }
  }

  return <section className="home-brokers" aria-labelledby="home-brokers-title">
    <div className="home-brokers-head">
      <div>
        <h2 id="home-brokers-title">{t(TITLE)}</h2>
        <p>{t(CAPTION)}</p>
      </div>
      <button type="button" className="home-brokers-all" onClick={() => handleSelect({name: 'inmobiliaria'})}>{t('Todas las inmobiliarias')}<Icon name="arrow" size={16}/></button>
    </div>
    <div className="home-brokers-carousel" data-paused={active !== null || undefined}>
      <div className="home-brokers-track">
        {[0, 1, 2, 3].map(copy => BROKERS.map(broker => {
          const key = `${copy}-${broker.id}`;
          const clone = copy > 0;
          return <div
            className="home-broker"
            data-active={key === active || undefined}
            data-clone={clone || undefined}
            aria-hidden={clone || undefined}
            key={key}>
            <button
              type="button"
              className="home-broker-review"
              tabIndex={clone ? -1 : undefined}
              onClick={() => handleSelect(broker)}
              aria-label={`${broker.name}, ${broker.level} ${say('estrelas', 'estrellas')}, ${broker.count} ${say('qualificações', 'calificaciones')}`}>
              <span className="home-broker-star" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24"><path d={SEAL_PATH} fill="currentColor"/></svg>
              </span>
              <span className="home-broker-review-body">
                <span className="home-broker-review-name">{broker.name} {t('Inmobiliaria')}</span>
                <span className="home-broker-review-score">
                  <strong>{say(`Nível ${broker.level} /`, `Nivel ${broker.level} /`)}</strong>{' '}
                  <span>{say(`${broker.count} qualificações`, `${broker.count} calificaciones`)}</span>
                </span>
              </span>
            </button>
            <button
              type="button"
              className="home-broker-face"
              tabIndex={clone ? -1 : undefined}
              onClick={() => window.matchMedia('(max-width:700px)').matches ? setActive(current => current === key ? null : key) : handleSelect(broker)}
              onBlur={() => setActive(current => current === key ? null : current)}
              aria-label={`${broker.name}, ${t('Inmobiliaria')}`}>
              <img src={`/assets/brokers/${broker.id}.jpg`} alt="" width="480" height="480" loading="lazy" decoding="async"/>
            </button>
          </div>;
        }))}
      </div>
    </div>
  </section>;
}
