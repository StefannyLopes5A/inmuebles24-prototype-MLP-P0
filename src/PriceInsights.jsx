import React, {useEffect, useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useLanguage, DEMO_MXN_PER_USD} from './i18n';
import {normalizeSearch} from './journey';
import {parseBudgetAmount, priceDistribution} from './homeSearchModel.js';
import {PriceHistogram} from './PriceHistogram';
import {BUDGET_BAR_HEIGHTS} from './HomeSearch.jsx';
import {countInRange, insightListings, insightMode, nearbyAreaPrices, regionArea} from './priceInsights.js';
import {regionReferenceCount} from './regionLandmark.js';
import {listingPrice} from './data.js';

const asset = name => `/assets/price-insights/${name}`;

/** Spanish and Portuguese nouns for the searched property type; houses are feminine for "ninguna/nenhuma". */
function propertyNoun(search, pt) {
  const house = ['house', 'condominium'].includes(search.propertyType);
  if (house) return {one:'casa', many:'casas', feminine:true};
  return pt ? {one:'apartamento', many:'apartamentos'} : {one:'departamento', many:'departamentos'};
}

function placeLabel(areas, say) {
  if (!areas.length) return say('Cidade do México', 'Ciudad de México');
  return areas.length === 1 ? areas[0] : `${areas[0]} +${areas.length - 1}`;
}

function applySearch(onChange, search, changes) {
  onChange({...search, ...changes});
  window.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
}

/** Results section from Figma 12899:44837: a price range explorer and median prices of nearby colonias. */
export function PriceInsights({search, onChange}) {
  const {language, money, currency} = useLanguage();
  const pt = language === 'pt-BR', say = (br, es) => pt ? br : es;
  const current = normalizeSearch(search);
  const mode = insightMode(search);
  const areasKey = current.areas.join('|');
  const listings = useMemo(() => insightListings(search), [mode, areasKey]);
  const {bins, step} = useMemo(() => priceDistribution(listings, mode, BUDGET_BAR_HEIGHTS.length), [listings, mode]);
  // The minimum field is never empty: with no minimum set it shows the cheapest listing's price, rounded down to the histogram step.
  const floorMin = useMemo(() => {
    const prices = listings.filter(home => home.mode === mode).map(listingPrice).filter(Number.isFinite);
    return prices.length ? Math.floor(Math.min(...prices) / step) * step : 0;
  }, [listings, mode, step]);
  // With no minimum chosen yet the range starts on the middle of the chart, around the median: from the 25th to the 75th percentile.
  const middle = useMemo(() => {
    const prices = listings.filter(home => home.mode === mode).map(listingPrice).filter(Number.isFinite).sort((a, b) => a - b);
    if (prices.length < 4) return null;
    const at = share => prices[Math.min(prices.length - 1, Math.floor(share * prices.length))];
    const min = Math.floor(at(0.25) / step) * step, max = Math.max(min + step, Math.ceil(at(0.75) / step) * step);
    return {min, max};
  }, [listings, mode, step]);
  const initialRange = () => current.minBudget || !middle ? {min:current.minBudget || 0, max:current.budget} : middle;
  const [range, setRange] = useState(initialRange);
  useEffect(() => setRange(initialRange()), [current.minBudget, current.budget, mode, areasKey, middle]);

  const factor = currency === 'USD' ? DEMO_MXN_PER_USD : 1;
  const [draft, setDraft] = useState({min:'', max:''});
  const [error, setError] = useState('');
  useEffect(() => setDraft({min:(range.min || floorMin) ? money(range.min || floorMin) : '', max:money(range.max)}), [range.min, range.max, factor, floorMin]);
  function commit(which) {
    const amount = parseBudgetAmount(draft[which], factor);
    if (!Number.isFinite(amount)) {setError(say('Digite um preço válido.', 'Escribe un precio válido.'));return;}
    const next = {...range, [which]:amount};
    if (next.max <= 0 || next.min > next.max || next.max > 1e9) {setError(say('O mínimo precisa ser menor ou igual ao máximo.', 'El mínimo debe ser menor o igual al máximo.'));return;}
    setError(''); setRange(next);
  }

  const titleId = useId(), errorId = useId();
  const noun = propertyNoun(current, pt);
  const place = placeLabel(current.areas, say);
  const matching = countInRange(listings, range.min, range.max);
  // Simulated headline total: the share of the listings in range, applied to a reference total per colonia (not from the catalog).
  const count = matching === 0 ? 0 : Math.max(matching, Math.round((search.areas?.length ? search.areas : [regionArea(search)]).filter(Boolean).reduce((sum, name) => sum + regionReferenceCount(name), 0) * 4 * matching / Math.max(1, listings.length) / 10) * 10);
  const operation = mode === 'rent' ? say('para alugar', 'en renta') : say('à venda', 'en venta');

  const digits = value => money(value).replace(/^[^\d]+/, '');
  const shown = value => <span className="price-insights-amount"><em>{digits(value)}</em> {currency}</span>;
  const many = count !== 1;
  const lead = count === 0
    ? `${noun.feminine ? say('Nenhuma', 'Ninguna') : say('Nenhum', 'Ningún')} ${noun.one}`
    : <><em>{new Intl.NumberFormat(language).format(count)}</em> {many ? noun.many : noun.one}</>;
  // Always "between X and Y": with no minimum set, the field's shown floor is used.
  const bounds = <>{say('entre', 'entre')} {shown(range.min || floorMin)} {say('e', 'y')} {shown(range.max)}</>;
  const summary = <>{lead} {bounds} {say('em', 'en')} {place}</>;
  const showLabel = count === 0
    ? say('Nenhum imóvel nesta faixa', 'Ningún inmueble en este rango')
    : `${say('Mostrar', 'Mostrar')} ${many ? new Intl.NumberFormat(language).format(count) : count} ${many ? say('imóveis', 'inmuebles') : say('imóvel', 'inmueble')}`;

  return <section className="price-insights" tabIndex={-1} aria-label={say('Preços da sua busca', 'Precios de tu búsqueda')}><div className="price-insights-layout">
    <article className="price-insights-range" aria-labelledby={titleId}>
      <header className="price-insights-lead">
        <h2 id={titleId} className="price-insights-summary" aria-live="polite">{summary}</h2>
      </header>
      <div className="price-insights-chart">
        {bins.length > 0 && <PriceHistogram bins={bins} heights={BUDGET_BAR_HEIGHTS} min={range.min} max={range.max} money={money} say={say}
          onChange={({minBudget, budget}) => {setError('');setRange({min:minBudget, max:budget});}}/>}
        <div className="price-insights-fields">
          {['min', 'max'].map(which => <label key={which}>
            <span>{which === 'min' ? say('Mínimo', 'Mínimo') : say('Máximo', 'Máximo')}</span>
            <input inputMode="numeric" aria-label={`${which === 'min' ? say('Mínimo', 'Mínimo') : say('Máximo', 'Máximo')} (${currency})`} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} placeholder="—" value={draft[which]}
              onChange={event => {setDraft({...draft, [which]:event.target.value});setError('');}} onBlur={() => commit(which)} onKeyDown={event => {if (event.key === 'Enter') {event.preventDefault();commit(which);}}}/>
          </label>)}
        </div>
        {error && <p className="price-insights-error" id={errorId} role="alert">{error}</p>}
      </div>
      <button type="button" className="btn-secondary price-insights-show" disabled={count === 0} onClick={() => applySearch(onChange, search, {minBudget:range.min, budget:range.max})}>{showLabel}</button>
    </article>
    <PriceInsightsAreas search={search} onChange={onChange} bare/>
  </div></section>;
}


/** Text that is typed in, character by character, when its value changes (the first render shows it as is). The width is reserved, so nothing shifts while it types. */
function SwapText({text}) {
  const last = useRef(text);
  const [typing, setTyping] = useState(false);
  useLayoutEffect(() => {
    if (last.current === text) return undefined;
    last.current = text;
    setTyping(true);
    const timer = setTimeout(() => setTyping(false), text.length * 34 + 220);
    return () => clearTimeout(timer);
  }, [text]);
  return <span className="swap-text" data-typing={typing || undefined}>
    <span className="swap-text-in" key={text} aria-label={text}>{[...text].map((char, index) => <span key={index} className="swap-char" aria-hidden="true" style={{'--c': index}}>{char}</span>)}</span>
  </span>;
}

/** Median prices of nearby colonias, as bars. Sits before the cost-of-living section. */
export function PriceInsightsAreas({search, onChange, bare = false}) {
  const {language, money} = useLanguage();
  const pt = language === 'pt-BR', say = (br, es) => pt ? br : es;
  const current = normalizeSearch(search);
  const mode = insightMode(search);
  const areasKey = current.areas.join('|');
  const [metric, setMetric] = useState('total');
  // The box starts minimized, showing the model; a click opens the list.
  const [open, setOpen] = useState(false);
  const PAGE = 5;
  const all = useMemo(() => nearbyAreaPrices(search, {metric, limit: 15}), [mode, areasKey, metric]);
  const pages = Math.max(1, Math.ceil(all.length / PAGE));
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [mode, areasKey]);
  const at = Math.min(page, pages - 1);
  const rows = all.slice(at * PAGE, at * PAGE + PAGE);
  const top = Math.max(1, ...all.map(row => row.value));
  const peek = all.find(row => row.current) || all[0];
  const formatValue = value => metric === 'm2' ? `${money(value)}/m²` : money(value);

  const list = useRef(null), [revealed, setRevealed] = useState(false);
  // The bars grow from zero when a page enters (staggered); later changes, like the metric swap, slide them to their new length at once.
  const [grown, setGrown] = useState(false), [entering, setEntering] = useState(true);
  useEffect(() => {
    if (!revealed) return;
    setGrown(false); setEntering(true);
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setGrown(true)); });
    const timer = setTimeout(() => setEntering(false), 1700);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [revealed, at]);
  useEffect(() => {
    const el = list.current;
    if (!el || revealed || !open) return;
    if (typeof IntersectionObserver === 'undefined') {setRevealed(true);return;}
    const observer = new IntersectionObserver(entries => {if (entries.some(entry => entry.isIntersecting)) setRevealed(true);}, {threshold:0.3});
    observer.observe(el);
    return () => observer.disconnect();
  }, [revealed, rows.length, open]);
  const nearbyId = useId(), bodyId = useId();
  if (!rows.length) return null;

  const article = (
  <article className="price-insights-nearby" aria-labelledby={nearbyId}>
    <div className="price-insights-photo" aria-hidden="true"><img src={asset('people-cutout.png')} alt="" draggable="false"/></div>
    <div className="price-insights-glass" data-open={open || undefined} onClick={() => { if (!open) setOpen(true); }}>
    <header className="price-insights-nearby-top">
      <div className="price-insights-nearby-title">
      <h2 id={nearbyId}>{current.areas.length ? say('Preços médios em bairros próximos', 'Precios medios en barrios cercanos') : say('Preços médios por bairro', 'Precios medios por barrio')}</h2>
      </div>
      {open && <button type="button" className="btn-secondary price-insights-metric" aria-label={metric === 'total' ? say('Mostrando preço total. Mudar para preço por m²', 'Mostrando precio total. Cambiar a precio por m²') : say('Mostrando preço por m². Mudar para preço total', 'Mostrando precio por m². Cambiar a precio total')} onClick={() => setMetric(value => value === 'total' ? 'm2' : 'total')}>
        <img className="price-insights-metric-icon" src={asset('sort.svg')} width="16" height="16" alt="" style={{rotate: metric === 'm2' ? '180deg' : '0deg'}}/>
        <span className="price-insights-metric-label"><SwapText text={metric === 'total' ? say('Preço por /m²', 'Precio por /m²') : say('Preço total', 'Precio total')}/></span>
      </button>}
      <button type="button" className="icon-btn icon-btn--solid price-insights-toggle" aria-expanded={open} aria-controls={bodyId} aria-label={open ? say('Ocultar preços', 'Ocultar precios') : say('Ver preços', 'Ver precios')} onClick={event => { event.stopPropagation(); setOpen(value => !value); }}>
        <img src={asset('arrow-up.svg')} width="16" height="16" alt="" style={{rotate: open ? '135deg' : '-45deg'}}/>
      </button>
    </header>
    {!open && peek && <p className="price-insights-peek">{peek.area} · {formatValue(peek.value)}{all.length > 1 ? ` ${say(`e mais ${all.length - 1} bairros`, `y ${all.length - 1} barrios más`)}` : ''}</p>}
    <div id={bodyId} className="price-insights-body"><div className="price-insights-body-in">
    <ul ref={list} key={at} className="price-insights-areas" data-revealed={revealed || undefined} data-grown={grown || undefined} data-entering={entering || undefined}>
      {rows.map((row, index) => <li key={row.area} className="price-insights-area" style={{'--fill':row.value / top, '--n':index}}>
        {row.current
          ? <span className="price-insights-area-name" aria-current="true">{row.area}</span>
          : <button type="button" className="price-insights-area-name" aria-label={say(`Buscar em ${row.area}`, `Buscar en ${row.area}`)} onClick={() => applySearch(onChange, search, {area:row.area, areas:[row.area], address:''})}>{row.area}</button>}
        <span className="price-insights-bar" aria-hidden="true"><span/></span>
        <span className="price-insights-area-price"><SwapText text={formatValue(row.value)}/></span>
      </li>)}
    </ul>
    {pages > 1 && <div className="price-insights-steps" role="group" aria-label={say('Mais bairros', 'Más barrios')}>
      {Array.from({length:pages}, (_, index) => <button key={index} type="button" className="price-insights-step" aria-label={say(`Página ${index + 1} de ${pages}`, `Página ${index + 1} de ${pages}`)} aria-current={index === at ? 'true' : undefined} onClick={() => setPage(index)}/>)}
    </div>}
    </div></div>
    </div>
  </article>
  );
  return bare ? article : <section className="price-insights price-insights-areas-section" tabIndex={-1}>{article}</section>;
}
