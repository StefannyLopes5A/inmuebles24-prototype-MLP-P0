import React, {lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useReducedMotion} from 'motion/react';
import {allowsVisitScheduling, chosenType, isHouse} from './listingServices.js';
import {FairPriceScore} from './FairPriceScore.jsx';
import {Icon} from './App';
import {homes, listingPrice} from './data';
import {DEMO_MXN_PER_USD, useLanguage} from './i18n';
import agencies from '../AGENCY-SOURCES.json';
import {advertiserFor} from './listingAdvertiser';
import {listingStory, similarListings} from './listingStory';
import {shortMoney} from './moraAnalysis';
import {MoraOpening} from './MoraInsight';
import {detailReading} from './moraDetail';
import {ListingGallery} from './ListingGallery';
import {Amenities, Description, Host, Location, Neighborhood, Specs} from './ListingSections';
import {ListingReviews} from './ListingReviews';
import {SimilarListings} from './SimilarListings';
import {HomeInternalLinks} from './HomeInternalLinks';
import {ListingContactCard} from './ListingContact';
import {MoraEntry} from './MoraEntry.jsx';
import {ListingFeedback} from './ListingFeedback.jsx';
import {listingQuestions} from './listingQuestions.js';
import {sortSignal} from './resultSort';
import './property-page.css';
import {IconButton} from './IconButton.jsx';
import {AnimatePresence} from 'motion/react';
import {ShareDialog} from './ShareDialog.jsx';

const ListingMap = lazy(() => import('./ListingMap'));
const MORA_MARK = '/assets/mora-entry/ai-assistant-mark.svg';

const Heart = ({filled}) => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className={`pp-save-heart${filled ? ' is-on' : ''}`}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>;
const ShareIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>;
const HideIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.2"/><path d="M4 20 20 4"/></svg>;
const NAV_SECTIONS = [
  {id:'pp-photos', pt:'Fotos', es:'Fotos'},
  {id:'pp-amenities', pt:'Comodidades', es:'Comodidades'},
  {id:'pp-location', pt:'Localização', es:'Ubicación'},
  {id:'pp-reviews', pt:'Avaliações', es:'Reseñas'},
];
const headerHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--flow-header-height')) || 0;

/** Sticky anchors once the intro scrolls away; price and the main contact join them once the card is gone too. */
function ListingNav({intro, card, price, advertiser, onContact, say, fee, money, currency}) {
  const nav = useRef(null);
  const [state, setState] = useState({show:false, compact:false});
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const top = headerHeight(), bottom = top + (nav.current?.offsetHeight || 0);
      const show = (intro.current?.getBoundingClientRect().bottom ?? 1) < top;
      const box = card.current?.querySelector('.pp-card');
      const compact = show && !!box && box.getBoundingClientRect().bottom < bottom;
      setState(current => current.show === show && current.compact === compact ? current : {show, compact});
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', onScroll);
    check();
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, [intro, card]);
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--pp-nav-height', state.show ? `${nav.current?.offsetHeight || 0}px` : '0px');
    return () => root.style.removeProperty('--pp-nav-height');
  }, [state.show]);
  function jump(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY;
    const header = y < window.scrollY ? (document.querySelector('.home-header-bar, .home-header')?.offsetHeight || 0) : 0;
    window.scrollTo({top:y - header - (nav.current?.offsetHeight || 0) - 24, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'});
  }
  return <div ref={nav} className={`pp-nav${state.show ? ' is-visible' : ''}`} inert={!state.show}>
    <div className="pp-nav-inner">
      <nav className="pp-nav-links" aria-label={say('Seções do anúncio', 'Secciones del anuncio')}>
        {NAV_SECTIONS.map(section => <a key={section.id} href={`#${section.id}`} onClick={event => { event.preventDefault(); jump(section.id); }}>{say(section.pt, section.es)}</a>)}
      </nav>
      <div className={`pp-nav-cta${state.compact ? ' is-visible' : ''}`} inert={!state.compact}>
        <div className="pp-nav-price">
          <strong>{price}</strong>
          {fee > 0 && <small>{say('Condomínio de', 'Mantenimiento de')} {money(fee)} {currency} / {say('mês', 'mes')}</small>}
        </div>
        <button type="button" className="mini-primary" onClick={onContact}>{say('Falar com imobiliária', 'Hablar con inmobiliaria')}</button>
      </div>
    </div>
  </div>;
}

/** The full listing: Airbnb-style page built from the catalog plus a stable invented story. Contact grows inside the price card. */
export function PropertyDetail({home, search, pref = 'none', sort = 'recommended', saved = [], receipts = [], hidden = false, onLike, onHide, onOpenListing, onMore, onSearch, onClose, onAskSection, profile, onProfile, onReceipt, receipt, onMessages}) {
  const {language, money, compactMoney, currency} = useLanguage(), pt = language === 'pt-BR';
  const say = (br, es) => pt ? br : es;
  const short = amount => shortMoney(currency === 'USD' ? amount / DEMO_MXN_PER_USD : amount);
  const title = useRef(null), intro = useRef(null), card = useRef(null), openGallery = useRef(null);
  const [contact, setContact] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [arrival] = useState(() => document.documentElement.dataset.heroMorph === 'forward' ? 'morph' : 'plain');
  const story = useMemo(() => listingStory(home, search?.propertyType), [home, search?.propertyType]);
  const advertiser = useMemo(() => advertiserFor(home, agencies.logos), [home]);
  const qa = useMemo(() => listingQuestions(home, say), [home, language]);
  const similar = useMemo(() => similarListings(home, homes), [home]);
  const linkSearch = useMemo(() => ({...search, mode:home.mode === 'rent' ? 'rent' : 'buy', area:home.area, areas:home.area ? [home.area] : [], address:'', propertyType:'apartment'}), [search, home.mode, home.area]);
  const signal = sortSignal(home, sort, language, {long:true});
  const reading = useMemo(() => ({
    options:{search, pref, favorites:[], stage:'deciding', language, money, short},
    signature:JSON.stringify(['detail', search, pref, language, currency]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [home.id, search, pref, language, currency]);
  const detail = useCallback(analysis => detailReading(analysis, {home, search, places:story.location.places, gallery:story.gallery.photos, short, say}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [home, search, story, language, currency]);
  const {facts} = story;
  // The type the person filtered by names the listing; otherwise its own title does.
  const chosen = chosenType(search?.propertyType);
  const kindName = chosen ? say(chosen[1], chosen[2]) : isHouse(home) ? 'Casa' : say('Apartamento', 'Departamento');
  const [openInsights, setOpenInsights] = useState(() => new Set());
  const toggleInsight = section => setOpenInsights(current => { const next = new Set(current); if (!next.delete(section)) next.add(section); return next; });
  useEffect(() => { setOpenInsights(new Set()); }, [home.id]);
  const price = listingPrice(home);
  // Simulated property tax: annual in Mexico (predial), monthly in Brazil (IPTU, in reais at a demo rate); 0 when it does not apply.
  const taxBase = home.mode === 'rent' ? facts.size * 60000 : price;
  const tax = facts.condo ? Math.round(taxBase * (pt ? .00035 : .0004) / 10) * 10 : 0;
  const BRL_PER_MXN = .3;
  const local = amount => pt
    ? new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL', maximumFractionDigits:0}).format(amount * BRL_PER_MXN)
    : money(amount);
  const priceRow = useRef(null), pillWidth = useRef(0);
  const [pillBelow, setPillBelow] = useState(false);
  const [floatCta, setFloatCta] = useState(false);
  // On a narrow screen the pill moves under the fees line when it does not fit beside the price.
  useLayoutEffect(() => {
    const row = priceRow.current;
    if (!row) return undefined;
    const measure = () => {
      const pill = row.querySelector('.pp-mora-pill'), amount = row.querySelector('.pp-intro-amount');
      if (pill) pillWidth.current = pill.offsetWidth;
      if (!amount || !pillWidth.current) return;
      const compact = window.matchMedia('(max-width:700px)').matches;
      const fits = amount.offsetWidth + 12 + pillWidth.current <= row.clientWidth;
      setPillBelow(compact && !fits);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    measure();
    return () => observer.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home.id, home.mode, language, currency]);
  const isSaved = saved.includes(home.id);

  useLayoutEffect(() => {title.current?.focus({preventScroll:true});}, []);
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const el = card.current;
      if (!el || getComputedStyle(el).position !== 'sticky') { setStuck(false); return; }
      const top = parseFloat(getComputedStyle(el).top) || 0;
      setStuck(el.getBoundingClientRect().top <= top + 0.5 && window.scrollY > 0);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', onScroll);
    check();
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, []);

  // Phones: once the card's own visit button scrolls out of view, a floating button takes its place.
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const compact = window.matchMedia('(max-width:700px)').matches;
      const button = card.current?.querySelector('.pp-card .mini-primary');
      const nav = document.querySelector('.pp-nav');
      if (!compact || !button) { setFloatCta(false); return; }
      const edge = nav && nav.classList.contains('is-visible') ? nav.getBoundingClientRect().bottom : 0;
      const box = button.getBoundingClientRect();
      setFloatCta(box.bottom < edge || box.top > window.innerHeight);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', onScroll);
    check();
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, [home.id, contact]);

  const reduce = useReducedMotion();
  function openContact(intent, question = '') {
    setContact({intent, question});
    const el = card.current;
    if (el && getComputedStyle(el).position !== 'sticky' && el.getBoundingClientRect().top < 0) el.scrollIntoView({behavior:reduce ? 'instant' : 'smooth', block:'start'});
  }

  const toReviews = () => document.getElementById('pp-reviews')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth', block:'start'});
  const toMap = () => {
    const el = document.getElementById('pp-location');
    if (!el) return;
    const header = document.querySelector('.home-header-bar, .home-header')?.offsetHeight || 0;
    const top = el.getBoundingClientRect().top + window.scrollY - header - 24;
    window.scrollTo({top, behavior:reduce ? 'instant' : 'smooth'});
  };
  const priceQuestion = say('Preço justo?', '¿Precio justo?');
  const crumbs = [
    say(home.mode === 'rent' ? 'Alugar' : 'Venda', home.mode === 'rent' ? 'Renta' : 'Venta'),
    say('Apartamento', 'Departamento'),
    say('Cidade do México', 'Ciudad de México'),
    home.area,
    home.street,
    say(`Imóvel ${home.listingId}`, `Inmueble ${home.listingId}`),
  ];
  const reviewsFromContact = () => { toReviews(); document.getElementById('pp-reviews')?.focus({preventScroll:true}); };


  function contactFromNav() {
    const layout = document.querySelector('.pp-layout');
    const above = (document.querySelector('.home-header-bar, .home-header')?.offsetHeight || 0) + (document.querySelector('.pp-nav')?.offsetHeight || 0) + 24;
    const top = layout ? layout.getBoundingClientRect().top + window.scrollY - above : window.scrollY;
    if (reduce || Math.abs(top - window.scrollY) < 2) { window.scrollTo({top, behavior:'instant'}); openContact('message'); return; }
    // Focusing the opened form cancels a smooth scroll, so the card opens once the page has arrived.
    let timer = 0;
    const arrive = () => { clearTimeout(timer); window.removeEventListener('scrollend', arrive); openContact('message'); };
    window.addEventListener('scrollend', arrive);
    timer = setTimeout(arrive, 900);
    window.scrollTo({top, behavior:'smooth'});
  }

  return <>
  <AnimatePresence>{sharing && <ShareDialog key="share" home={home} url={window.location.href} say={say} title={`${home.street}, ${home.area}`}
    price={`${money(price)} ${currency}${home.mode === 'rent' ? say(' / mês', ' / mes') : ''}`} onClose={() => setSharing(false)}/>}</AnimatePresence>
  <article className="property-page pp" data-arrival={arrival}>
    <ListingNav intro={intro} card={card} advertiser={advertiser} say={say} onContact={contactFromNav} fee={facts.fee} money={money} currency={currency}
      price={<>{money(price)} {currency}{home.mode === 'rent' && <small> / {say('mês', 'mes')}</small>}</>}/>
    <div className="pp-top">
      <IconButton icon="back" className="compare-back" onClick={onClose} label={say('Voltar à busca', 'Volver a la búsqueda')}/>
      <div className="pp-top-actions">
        <IconButton className="compare-back pp-share" onClick={() => setSharing(true)} label={say('Compartilhar', 'Compartir')}><ShareIcon/></IconButton>
        {onLike && <IconButton className="compare-back pp-save" aria-pressed={isSaved} onClick={() => onLike(home)} label={isSaved ? say('Salvo nos favoritos', 'Guardado en favoritos') : say('Salvar nos favoritos', 'Guardar en favoritos')}><Heart filled={isSaved}/></IconButton>}
        <IconButton className="compare-back pp-hide" aria-pressed={hidden} onClick={() => onHide?.(home)} label={hidden ? say('Mostrar anúncio', 'Mostrar anuncio') : say('Ocultar anúncio', 'Ocultar anuncio')}><HideIcon/></IconButton>
      </div>
    </div>
    <p className="pp-intro-crumbs is-top">{crumbs.map((item, index) => <span key={`${item}-${index}`}>{index > 0 && <span className="pp-intro-dot" aria-hidden="true">·</span>}{item}</span>)}</p>
    <div id="pp-photos" className="pp-gallery"><ListingGallery home={home} gallery={story.gallery} say={say} language={language} opener={openGallery}/></div>

    <div className="pp-layout">
      <section ref={intro} className="pp-section pp-intro" aria-label={say('Resumo', 'Resumen')}>
        <div className="pp-intro-top">
          <div className="pp-intro-copy">
            <div className="pp-intro-heading">
              <h1 ref={title} tabIndex={-1} className="pp-intro-title">{say(home.mode === 'rent' ? `${kindName} para alugar em ${home.area}` : `${kindName} à venda em ${home.area}`, home.mode === 'rent' ? `${kindName} en renta en ${home.area}` : `${kindName} en venta en ${home.area}`)}</h1>
              <p className="pp-intro-facts">{facts.usable} m² {say('úteis', 'útiles')} · {facts.beds} {say(facts.beds === 1 ? 'quarto' : 'quartos', facts.beds === 1 ? 'recámara' : 'recámaras')} · {facts.baths} {say(facts.baths === 1 ? 'banheiro' : 'banheiros', facts.baths === 1 ? 'baño' : 'baños')} · {facts.parking} {say(facts.parking === 1 ? 'vaga' : 'vagas', facts.parking === 1 ? 'estacionamiento' : 'estacionamientos')}</p>
            </div>
          </div>
          <button type="button" className="pp-intro-map" onClick={toMap} aria-label={say(`Ver o mapa de ${home.area}`, `Ver el mapa de ${home.area}`)}>
            <Suspense fallback={<span className="pp-intro-map-fallback" aria-hidden="true"/>}>
              <ListingMap center={story.location.center} language={language} say={say} preview/>
            </Suspense>
          </button>
        </div>
        <div className="pp-intro-offer">
          <div className="pp-intro-price" ref={priceRow}>
            <p className="pp-intro-amount">{money(price)} {currency}{home.mode === 'rent' && <small> / {say('mês', 'mes')}</small>}</p>
            {!pillBelow && <button type="button" className="pp-mora-pill" aria-expanded={openInsights.has('price')} onClick={event => toggleInsight('price')}><img src={MORA_MARK} alt="" width="16" height="16"/><span>{priceQuestion}</span></button>}
          </div>
          <p className="pp-intro-fees"><span>{say('Condomínio', 'Mantenimiento')} {local(facts.fee)}</span><span className="pp-intro-fee-dot" aria-hidden="true">·</span><span>{say('IPTU', 'Predial')} {local(tax)}</span></p>
          {pillBelow && <button type="button" className="pp-mora-pill" aria-expanded={openInsights.has('price')} onClick={event => toggleInsight('price')}><img src={MORA_MARK} alt="" width="16" height="16"/><span>{priceQuestion}</span></button>}
          {openInsights.has('price') && <FairPriceScore home={home} money={money} currency={currency} say={say}/>}
        </div>
        <Host advertiser={advertiser} onReviews={toReviews} say={say}/>
      </section>

      <section className="pp-section pp-mora-section" aria-labelledby="pp-mora-title">
        <h2 id="pp-mora-title" className="sr-only">{say('Análise da Mora', 'Análisis de Mora')}</h2>
        <MoraOpening home={home} reading={reading} detail={detail} short={short} say={say} onAsk={question => openContact('message', question)}
          note={say('A Mora lê o anúncio, o preço e a sua busca. Confirme os detalhes com a imobiliária.', 'Mora lee el anuncio, el precio y tu búsqueda. Confirma los detalles con la inmobiliaria.')}
          onPhoto={(index, element) => openGallery.current?.(index, element)}/>
      </section>

      <section className="pp-section" aria-labelledby="pp-specs-title">
        <h2 id="pp-specs-title" className="pp-section-title">{say('Ficha do imóvel', 'Ficha del inmueble')}</h2>
        <Specs facts={facts} money={money} currency={currency} say={say}/>
      </section>

      <aside ref={card} className="pp-aside" aria-label={say('Preço e contato', 'Precio y contacto')}>
        <ListingContactCard home={home} advertiser={advertiser} search={search} language={language} contact={contact} stuck={stuck}
          onContact={openContact} onClose={() => setContact(null)} onReviews={reviewsFromContact} onMessages={onMessages} profile={profile} onProfile={onProfile} onReceipt={onReceipt} receipt={receipt} say={say}
          price={<><p className="pp-card-price">{money(price)} {currency}{home.mode === 'rent' && <small> / {say('mês', 'mes')}</small>}</p>{signal && <p className="pp-card-signal">{signal}</p>}</>}
          fee={<p className="pp-card-fee">{say('Condomínio', 'Mantenimiento')} {local(facts.fee)} · {say('IPTU', 'Predial')} {local(tax)}{home.mode === 'rent' && <><br/>{say(`${local(price + facts.fee)} por mês no total`, `${local(price + facts.fee)} al mes en total`)}</>}</p>}/>
      </aside>

      <section className="pp-section" aria-labelledby="pp-about-title">
        <div className="pp-about-head">
          <h2 id="pp-about-title" className="pp-section-title">{say('Sobre este imóvel', 'Acerca de este inmueble')}</h2>
        </div>
        <Description paragraphs={story.description(language)} home={home} advertiser={advertiser} say={say}/>
      </section>

      <section id="pp-amenities" className="pp-section" aria-labelledby="pp-amenities-title">
        <h2 id="pp-amenities-title" className="pp-section-title">{say('O que este lugar oferece', 'Lo que ofrece este lugar')}</h2>
        <Amenities amenities={story.amenities} language={language} say={say}/>
      </section>

      <section className="pp-section pp-ask-section" aria-labelledby="pp-ask-title">
        <MoraEntry id="pp-ask-title" title={say('Ficou com alguma dúvida?', '¿Te quedó alguna duda?')} qa={qa} variant="card" say={say}/>
      </section>

    </div>

    <div className="pp-rest">
      <section id="pp-location" className="pp-section" aria-labelledby="pp-location-title">
        <h2 id="pp-location-title" className="pp-section-title">{say('Onde você vai morar', 'Dónde vas a vivir')}</h2>
        <Location home={home} location={story.location} neighborhood={story.neighborhood} language={language} money={money} currency={currency} say={say}/>
      </section>

      <Neighborhood home={home} location={story.location} neighborhood={story.neighborhood} language={language} say={say}/>

      <section id="pp-reviews" className="pp-section" tabIndex={-1} aria-label={say('Avaliações da imobiliária', 'Reseñas de la inmobiliaria')}>
        <ListingReviews home={home} advertiser={advertiser} language={language} say={say}/>
      </section>

      <section className="pp-section pp-feedback-section" aria-label={say('O que achou deste imóvel?', '¿Qué te pareció este inmueble?')}>
        <ListingFeedback say={say}/>
      </section>

      {similar.length > 0 && <section className="pp-section" aria-labelledby="pp-similar-title">
        <div className="pp-similar-head">
          <div className="pp-similar-copy">
            <h2 id="pp-similar-title" className="pp-similar-title">{say('Imóveis parecidos', 'Inmuebles parecidos')}</h2>
            <p className="pp-similar-sub">{say(`Para ${home.mode === 'rent' ? 'alugar' : 'comprar'}, perto de ${home.area} e deste preço`, `En ${home.mode === 'rent' ? 'renta' : 'venta'}, cerca de ${home.area} y de este precio`)}</p>
          </div>
          {onMore && <button type="button" className="pp-similar-all" onClick={onMore}><span>{say('Todos os imóveis', 'Todos los inmuebles')}</span><img src="/assets/price-insights/arrow-forward.svg" alt="" width="16" height="16"/></button>}
        </div>
        <SimilarListings items={similar} search={search} pref={pref} saved={saved} receipts={receipts} onLike={onLike} onOpen={item => onOpenListing?.(item)}/>
      </section>}
    </div>
  </article>
  {/* Outside the centered column, so the related searches span the page like the results page does. */}
  <div className="pp-links-bleed">
    <HomeInternalLinks variant="results" search={linkSearch} onSearch={onSearch} onOpen={(item, event) => onOpenListing?.(item, event)}/>
  </div>
  <p className="pp-intro-crumbs is-end">{crumbs.map((item, index) => <span key={`${item}-${index}`}>{index > 0 && <span className="pp-intro-dot" aria-hidden="true">·</span>}{item}</span>)}</p>
  {createPortal(<button type="button" className={'pp-float-cta' + (floatCta && !contact ? ' is-visible' : '')} inert={!(floatCta && !contact)}
    onClick={() => {card.current?.scrollIntoView({behavior:reduce ? 'instant' : 'smooth', block:'start'}); setTimeout(() => openContact('visit'), reduce ? 0 : 350);}}>
    {allowsVisitScheduling(home) ? say('Agendar visita', 'Agendar visita') : say('Solicitar visita', 'Solicitar visita')}
  </button>, document.body)}
  </>;
}
