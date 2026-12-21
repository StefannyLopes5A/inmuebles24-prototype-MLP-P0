import React, {lazy, Suspense, useLayoutEffect, useRef, useState} from 'react';
import {propertyPhoto} from './data';
import {matchingHomes, normalizeSearch} from './journey.js';
import {useLanguage} from './i18n';
import {savedSearchChips, savedSearchMeta, savedSearchTitle} from './savedSearches.js';
import {IconButton} from './IconButton.jsx';

const RegionMap = lazy(() => import('./RegionMap.jsx'));

export function SavedSearches({entries, priceAlerts = [], homeFor, onOpenListing, onRemovePriceAlert, onOpen, onRemove, onBack}) {
  const {language, money, currency} = useLanguage();
  const spanish = language !== 'pt-BR';
  const say = (es, br) => spanish ? es : br;
  const title = useRef(null);
  useLayoutEffect(() => {title.current?.focus({preventScroll:true});}, []);
  const alertHomes = priceAlerts.map(id => homeFor?.(id)).filter(Boolean);
  const cards = entries.map(entry => {
    const search = normalizeSearch(entry.search);
    const matches = matchingHomes(search);
    return {
      key:entry.key,
      search,
      title:savedSearchTitle(search, language),
      meta:savedSearchMeta(matches.length, entry.savedAt, language),
      chips:savedSearchChips(search, {language, money, currency}),
      area:search.areas?.[0] || search.area || '',
    };
  });
  const totalCount = cards.length + alertHomes.length;
  const [tab, setTab] = useState(() => (cards.length === 0 && alertHomes.length > 0 ? 'alerts' : 'searches'));
  return <article className="saved-searches">
    <header className="saved-searches-header">
      <IconButton icon="back" className="compare-back" onClick={onBack} label={say('Volver', 'Voltar')}/>
      <div className="favorites-heading">
        <h1 ref={title} tabIndex={-1}>{say('Búsquedas y alertas', 'Buscas e alertas')}</h1>
        {totalCount > 0 && <p className="favorites-count">
          {spanish
            ? `${cards.length} ${cards.length === 1 ? 'búsqueda' : 'búsquedas'} · ${alertHomes.length} ${alertHomes.length === 1 ? 'alerta de precio' : 'alertas de precio'}`
            : `${cards.length} ${cards.length === 1 ? 'busca' : 'buscas'} · ${alertHomes.length} ${alertHomes.length === 1 ? 'alerta de preço' : 'alertas de preço'}`}
        </p>}
      </div>
      <div className="saved-filter-pills" role="group" aria-label={say('Filtrar por tipo', 'Filtrar por tipo')}>
        <button
          type="button"
          className="home-pill home-city-tab"
          aria-pressed={tab === 'searches'}
          onClick={() => setTab('searches')}
        >
          <span>{say('Búsquedas', 'Buscas')}</span>
        </button>
        <button
          type="button"
          className="home-pill home-city-tab"
          aria-pressed={tab === 'alerts'}
          onClick={() => setTab('alerts')}
        >
          <span>{say('Alertas', 'Alertas')}</span>
        </button>
      </div>
    </header>
    {tab === 'alerts' && (
      alertHomes.length > 0 ? (
        <section className="saved-alerts-section" aria-label={say('Alertas de precio', 'Alertas de preço')}>
          <ul className="saved-searches-grid">
            {alertHomes.map(home => {
              const label = `${home.street || home.kind || say('Propiedad', 'Imóvel')} · ${home.area}`;
              const thumb = propertyPhoto(home);
              return (
                <li key={home.id}>
                  <article className="saved-search-card saved-alert-card">
                    <div className="saved-alert-photo">
                      {thumb && <img src={thumb} alt={home.imageAlt || ''} loading="lazy"/>}
                    </div>
                    <div className="saved-search-body">
                      <div>
                        <h2>{label}</h2>
                        <p>{money(home.price)} {currency}{home.mode === 'rent' ? ` / ${say('mes', 'mês')}` : ''} · {say('Te avisaremos si baja de precio', 'Avisaremos se o preço baixar')}</p>
                      </div>
                      <button type="button" className="btn-secondary saved-search-open" onClick={() => onOpenListing?.(home)}>{say('Ver inmueble', 'Ver imóvel')}</button>
                    </div>
                    <button
                      type="button"
                      className="saved-search-remove"
                      aria-label={say(`Quitar alerta: ${label}`, `Remover alerta: ${label}`)}
                      onClick={() => onRemovePriceAlert?.(home.id)}
                    >
                      <img src="/assets/saved-searches/trash.svg" alt=""/>
                    </button>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <div className="saved-searches-empty">
          <h2>{say('Todavía no tienes alertas de precio', 'Você ainda não tem alertas de preço')}</h2>
          <p>{say('Activa "Avisarme si baja de precio" en un inmueble para seguir cambios de precio aquí.', 'Ative "Avisar se o preço baixar" em um imóvel para acompanhar quedas de preço aqui.')}</p>
        </div>
      )
    )}
    {tab === 'searches' && (
      cards.length > 0 ? (
        <section className="saved-alerts-section" aria-label={say('Búsquedas guardadas', 'Buscas salvas')}>
          <ul className="saved-searches-grid">
            {cards.map(card => <li key={card.key}>
              <article className="saved-search-card">
                <div className="saved-search-map" aria-hidden="true"><Suspense fallback={null}><RegionMap area={card.area} language={language}/></Suspense></div>
                <div className="saved-search-body">
                  <div>
                    <h2>{card.title}</h2>
                    <p>{card.meta}</p>
                  </div>
                  <ul className="saved-search-chips">{card.chips.map((chip, index) => <li key={`${index}-${chip}`}>{chip}</li>)}</ul>
                  <button type="button" className="btn-secondary saved-search-open" onClick={() => onOpen(card.search)}>{say('Ver resultados', 'Ver resultados')}</button>
                </div>
                <button type="button" className="saved-search-remove" aria-label={say(`Quitar búsqueda: ${card.title}`, `Remover busca: ${card.title}`)} onClick={() => onRemove(card.key)}><img src="/assets/saved-searches/trash.svg" alt=""/></button>
              </article>
            </li>)}
          </ul>
        </section>
      ) : (
        <div className="saved-searches-empty">
          <h2>{say('Todavía no tienes búsquedas guardadas', 'Você ainda não tem buscas salvas')}</h2>
          <p>{say('Guarda una búsqueda en los resultados para volver a ella rápidamente.', 'Salve uma busca nos resultados para voltar a ela rapidamente.')}</p>
        </div>
      )
    )}
  </article>;
}
