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
import {AdvertiserProfile, AgencyRatingShowcase, Amenities, Description, Host, Location, Neighborhood, Specs} from './ListingSections';
import {SimilarListings} from './SimilarListings';
import {HomeInternalLinks} from './HomeInternalLinks';
import {ListingContactCard, WHATSAPP_ICON} from './ListingContact';
import {MoraEntry} from './MoraEntry.jsx';
import {ReviewCards} from './ListingReviews';
import {ListingFeedback} from './ListingFeedback.jsx';
import {listingQuestions} from './listingQuestions.js';
import {sortSignal} from './resultSort';
import './property-page.css';
import './listing-port.css';
import {IconButton} from './IconButton.jsx';
import {AnimatePresence} from 'motion/react';
import {ShareDialog} from './ShareDialog.jsx';
import {RailHeading, useRailScroll} from './DiscoveryRail.jsx';
import {readListingNote, writeListingNote} from './listingNotes.js';

const ListingMap = lazy(() => import('./ListingMap'));
const MORA_MARK = '/assets/mora-entry/ai-assistant-mark.svg';

const Heart = ({filled}) => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className={`pp-save-heart${filled ? ' is-on' : ''}`}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>;
const NoteIcon = () => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>;
const ShareIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>;
const HideIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.2"/><path d="M4 20 20 4"/></svg>;
const NAV_SECTIONS = [
  {id:'pp-photos', pt:'Fotos', es:'Fotos'},
  {id:'pp-amenities', pt:'Comodidades', es:'Comodidades'},
  {id:'pp-location', pt:'Localização', es:'Ubicación'},
  {id:'pp-agency-rating', pt:'Avaliações', es:'Reseñas'},
];
const headerHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--flow-header-height')) || 0;

/** Sticky anchors once the intro scrolls away; price and the main contact join them once the card is gone too. */
function ListingNav({intro, card, price, advertiser, onContact, say, fee, money, currency, cta}) {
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
        <button type="button" className="mini-primary" onClick={onContact}>{cta}</button>
      </div>
    </div>
  </div>;
}

const DEVELOPMENT_UNITS = {
  2: [
    {id:'c2', model:'Modelo C²', available:4, price:3548000, area:72, baths:2, parking:2, image:'/assets/developments/torre-olmo/estar.webp'},
    {id:'d2', model:'Modelo D²', available:3, price:3284000, area:62, baths:2, parking:2, image:'/assets/developments/torre-olmo/estar-2.webp'},
    {id:'d1', model:'Modelo D¹', available:2, price:3244000, area:62, baths:2, parking:2, image:'/assets/developments/torre-olmo/salao.webp'},
  ],
  3: [
    {id:'a1', model:'Modelo A¹', available:3, price:4960000, area:112, baths:3, parking:2, image:'/assets/developments/torre-olmo/salao-2.webp'},
    {id:'b2', model:'Modelo B²', available:2, price:5510000, area:128, baths:3, parking:2, image:'/assets/developments/torre-olmo/rooftop.webp'},
    {id:'a2', model:'Modelo A²', available:4, price:5120000, area:116, baths:3, parking:2, image:'/assets/developments/torre-olmo/salao-3.webp'},
    {id:'b1', model:'Modelo B¹', available:1, price:5380000, area:122, baths:3, parking:2, image:'/assets/developments/torre-olmo/piscina.webp'},
    {id:'ph1', model:'Modelo PH', available:2, price:6450000, area:148, baths:3, parking:3, image:'/assets/developments/torre-olmo/rooftop-2.webp'},
  ],
};

const UNIT_GALLERY = [
  '/assets/developments/torre-olmo/estar.webp',
  '/assets/developments/torre-olmo/estar-2.webp',
  '/assets/developments/torre-olmo/salao.webp',
  '/assets/developments/torre-olmo/salao-2.webp',
  '/assets/developments/torre-olmo/rooftop.webp',
  '/assets/developments/torre-olmo/piscina.webp',
  '/assets/developments/torre-olmo/lobby.webp',
  '/assets/developments/torre-olmo/salao-3.webp',
];

function UnitCard({unit, index, target, videoSrc, money, currency, say, onOpenUnit}) {
  const videoRef = useRef(null);
  const mediaRef = useRef(null);
  const tagsRef = useRef(null);
  const slides = useMemo(() => [unit.image, ...UNIT_GALLERY.filter(src => src !== unit.image)].slice(0, 8), [unit.image]);
  const playVideo = () => {
    const el = videoRef.current;
    if (!el || !videoSrc) return;
    el.muted = true;
    if (el.paused) el.play()?.catch(() => {});
  };
  const stopVideo = () => {
    const el = videoRef.current;
    if (el) {
      el.pause();
      try { el.currentTime = 0; } catch { /* video may still be loading */ }
    }
    if (mediaRef.current) mediaRef.current.style.transform = '';
    if (tagsRef.current) tagsRef.current.style.translate = '';
  };
  const trackPointer = event => {
    if (event.pointerType === 'touch') return;
    const media = mediaRef.current;
    if (!media) return;
    const box = media.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    const dx = x * 9, dy = y * 6;
    const side = media.offsetWidth * 0.05 * 0.5;
    const top = media.offsetHeight * 0.05 * 0.6;
    media.style.transform = `translate(${dx}px,${dy}px) scale(1.05)`;
    if (tagsRef.current) tagsRef.current.style.translate = `${dx - side}px ${dy - top}px`;
  };
  const availLabel = unit.available === 1
    ? say('1 unidade disponível', '1 unidad disponible')
    : say(`${unit.available} unidades disponíveis`, `${unit.available} unidades disponibles`);
  return <article className="pp-unit-card discovery-card" style={{'--unit-delay':`${Math.min(index, 4) * 65}ms`}}
    onMouseEnter={playVideo}
    onMouseLeave={stopVideo}
    onPointerMove={trackPointer}
    onPointerLeave={stopVideo}
    onFocus={playVideo}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) stopVideo(); }}>
    <button type="button" className="pp-unit-open" onClick={() => target && onOpenUnit?.(target)} aria-label={`${say('Ver', 'Ver')} ${unit.model}`}>
      <span ref={mediaRef} className={'pp-unit-media' + (videoSrc ? ' has-video' : '')}>
        <span className="discovery-slides">
          {slides.map((src, i) => <img key={src} className="discovery-slide" src={src} alt={i ? '' : `${unit.model} · ${unit.area} m²`} loading="lazy"/>)}
        </span>
        {videoSrc && <video ref={videoRef} className="pp-unit-video discovery-video" src={videoSrc} muted loop playsInline preload="auto" aria-hidden="true"
          onPlaying={e => e.currentTarget.parentElement.classList.add('is-playing')}
          onPause={e => e.currentTarget.parentElement.classList.remove('is-playing')}/>}
        <span ref={tagsRef} className="discovery-tags"><span className="discovery-tag">{availLabel}</span></span>
        <span className="pp-unit-overlay">
          <span className="pp-unit-kind">{say('Apartamento', 'Apartamento')}</span>
          <strong>{money(unit.price)} {currency}</strong>
        </span>
      </span>
      <span className="pp-unit-info">
        <b className="pp-unit-model">{unit.model}</b>
        <span className="pp-unit-facts">{unit.area} m² · {unit.baths} {say('banheiros', 'baños')} · {unit.parking} {say('vagas', 'estac.')}</span>
      </span>
    </button>
  </article>;
}

function DevelopmentUnits({money, currency, say, onOpenUnit}) {
  const [beds, setBeds] = useState(2);
  const rail = useRef(null);
  const [pos, setPos] = useState({start:true, end:false});
  const units = DEVELOPMENT_UNITS[beds] || [];
  const isCarousel = units.length > 3;
  const pool = useMemo(() => homes.filter(item => !item.development && item.mode === 'buy' && item.beds === beds), [beds]);
  const videoPool = useMemo(() => homes.filter(item => item.video).map(item => item.video), []);
  const measure = () => {
    const el = rail.current;
    if (!el) return;
    setPos({start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4});
  };
  useEffect(() => {
    if (rail.current) rail.current.scrollLeft = 0;
    measure();
  }, [beds]);
  const move = dir => {
    const el = rail.current;
    if (!el) return;
    el.scrollBy({left: dir * Math.max(260, el.clientWidth * 0.75), behavior: 'smooth'});
  };
  return <section className="pp-section pp-units" aria-labelledby="pp-units-title">
    <h2 id="pp-units-title" className="pp-section-title">{say('Unidades disponíveis', 'Unidades disponibles')}</h2>
    <div className="pp-units-bar">
      <div className="pp-unit-tabs" role="group" aria-label={say('Quartos', 'Habitaciones')}>
        {[2, 3].map(count => <button key={count} type="button" className="home-pill home-city-tab" aria-pressed={beds === count} onClick={() => setBeds(count)}>
          {count} {say('Quartos', 'Habitaciones')}
        </button>)}
      </div>
      {isCarousel && <div className="rail-controls">
        <button type="button" className="icon-button" disabled={pos.start} onClick={() => move(-1)} aria-label={say('Anterior: Unidades disponíveis', 'Anterior: Unidades disponibles')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        </button>
        <button type="button" className="icon-button" disabled={pos.end} onClick={() => move(1)} aria-label={say('Próximo: Unidades disponíveis', 'Siguiente: Unidades disponibles')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        </button>
      </div>}
    </div>
    <div key={beds} className={'pp-unit-grid' + (isCarousel ? ' is-carousel' : '')} ref={rail} onScroll={isCarousel ? measure : undefined}>
      {units.map((unit, index) => {
        const target = pool[index % Math.max(pool.length, 1)];
        const videoSrc = target?.video || videoPool[index % Math.max(videoPool.length, 1)] || null;
        return <UnitCard key={unit.id} unit={unit} index={index} target={target} videoSrc={videoSrc} money={money} currency={currency} say={say} onOpenUnit={onOpenUnit}/>;
      })}
    </div>
  </section>;
}

/** The full listing: Airbnb-style page built from the catalog plus a stable invented story. Contact grows inside the price card. */
export function PropertyDetail({home, fromProject = false, priceAlert = false, onTogglePriceAlert, search, pref = 'none', sort = 'recommended', saved = [], receipts = [], hidden = false, onLike, onHide, onOpenListing, onMore, onSearch, onClose, onAskSection, profile, onProfile, onReceipt, receipt, onMessages}) {
  const {language, money, compactMoney, currency} = useLanguage(), pt = language === 'pt-BR';
  const say = (br, es) => pt ? br : es;
  const short = amount => shortMoney(currency === 'USD' ? amount / DEMO_MXN_PER_USD : amount);
  const title = useRef(null), intro = useRef(null), card = useRef(null), openGallery = useRef(null);
  const [contact, setContact] = useState(null);
  const primaryMarket = home.development || fromProject;
  const [sharing, setSharing] = useState(false);
  const [alertToast, setAlertToast] = useState(null);
  const toastTimer = useRef(null);
  const handlePriceAlert = () => {
    const nextActive = !priceAlert;
    onTogglePriceAlert?.();
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setAlertToast(nextActive
      ? say('Alerta ativado. Avisaremos por e-mail e em Buscas e alertas se o preço baixar.', 'Alerta activada. Te avisaremos por correo y en Búsquedas y alertas si baja el precio.')
      : say('Alerta de preço desativado.', 'Alerta de precio desactivada.'));
    toastTimer.current = setTimeout(() => setAlertToast(null), 4200);
  };
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState(() => readListingNote(home.id));
  const [noteDraft, setNoteDraft] = useState(() => readListingNote(home.id));
  useEffect(() => {
    const savedNote = readListingNote(home.id);
    setNoteText(savedNote);
    setNoteDraft(savedNote);
    setNoteOpen(false);
  }, [home.id]);
  useEffect(() => {
    if (!noteOpen) return undefined;
    const onKey = event => { if (event.key === 'Escape') setNoteOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [noteOpen]);
  const [stuck, setStuck] = useState(false);
  const [arrival] = useState(() => document.documentElement.dataset.heroMorph === 'forward' ? 'morph' : 'plain');
  const story = useMemo(() => listingStory(home, search?.propertyType), [home, search?.propertyType]);
  const advertiser = useMemo(() => advertiserFor(home, agencies.logos), [home]);
  const qa = useMemo(() => listingQuestions(home, say), [home, language]);
  const similar = useMemo(() => similarListings(home, homes), [home]);
  const similarRail = useRailScroll([similar.length]);
  const stagePill = home.development ? <span className="discovery-pill is-demand pp-stage-pill" data-kind="demand"><span className="discovery-pill-label">{say('Em construção · Entrega imediata', 'En construcción · Entrega inmediata')}</span></span> : null;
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

  const toReviews = () => document.getElementById('pp-agency-rating')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth', block:'start'});
  const toAgency = () => {
    const el = document.getElementById('pp-advertiser');
    if (!el) return;
    const header = document.querySelector('.home-header-bar, .home-header')?.offsetHeight || 0;
    const top = el.getBoundingClientRect().top + window.scrollY - header - (document.querySelector('.pp-nav')?.offsetHeight || 0) - 24;
    window.scrollTo({top, behavior:reduce ? 'instant' : 'smooth'});
  };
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
  const reviewsFromContact = () => { toReviews(); document.getElementById('pp-agency-rating')?.focus({preventScroll:true}); };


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
    <ListingNav intro={intro} card={card} advertiser={advertiser} say={say} onContact={contactFromNav} fee={primaryMarket ? 0 : facts.fee} money={money} currency={currency} cta={allowsVisitScheduling(home) ? say('Agendar visita', 'Agendar visita') : say('Solicitar visita', 'Solicitar visita')}
      price={<>{money(price)} {currency}{home.mode === 'rent' && <small> / {say('mês', 'mes')}</small>}</>}/>
    <div className="pp-top">
      <div className="pp-top-back">
        <IconButton icon="back" className="compare-back" onClick={onClose} label={fromProject ? say('Voltar ao empreendimento', 'Volver al proyecto') : say('Voltar à busca', 'Volver a la búsqueda')}/>
        {fromProject && <button type="button" className="pp-back-label" onClick={onClose}>{say('Voltar ao empreendimento', 'Volver al proyecto')}</button>}
      </div>
      <div className="pp-top-actions">
        <IconButton className="compare-back pp-share" onClick={() => setSharing(true)} label={say('Compartilhar', 'Compartir')}><ShareIcon/></IconButton>
        {onLike && <IconButton className="compare-back pp-save" aria-pressed={isSaved} onClick={() => onLike(home)} label={isSaved ? say('Salvo nos favoritos', 'Guardado en favoritos') : say('Salvar nos favoritos', 'Guardar en favoritos')}><Heart filled={isSaved}/></IconButton>}
        <IconButton className="compare-back pp-hide" aria-pressed={hidden} onClick={() => onHide?.(home)} label={hidden ? say('Mostrar anúncio', 'Mostrar anuncio') : say('Ocultar anúncio', 'Ocultar anuncio')}><HideIcon/></IconButton>
        <IconButton
          className={`compare-back pp-note${noteText ? ' has-note' : ''}`}
          aria-pressed={Boolean(noteText)}
          onClick={() => { setNoteDraft(noteText); setNoteOpen(true); }}
          label={noteText ? say('Editar nota sobre este imóvel', 'Editar nota sobre este inmueble') : say('Adicionar nota sobre este imóvel', 'Agregar nota sobre este inmueble')}
        >
          <NoteIcon/>
        </IconButton>
      </div>
    </div>
    <div id="pp-photos" className="pp-gallery"><ListingGallery home={home} gallery={story.gallery} say={say} language={language} opener={openGallery}/></div>

    <div className="pp-layout">
      <section ref={intro} className="pp-section pp-intro" aria-label={say('Resumo', 'Resumen')}>
        <div className="pp-intro-top">
          <div className="pp-intro-copy">
            <div className="pp-intro-heading">
              <h1 ref={title} tabIndex={-1} className="pp-intro-title">{say(home.mode === 'rent' ? `${kindName} para alugar em ${home.area}` : `${kindName} à venda em ${home.area}`, home.mode === 'rent' ? `${kindName} en renta en ${home.area}` : `${kindName} en venta en ${home.area}`)}</h1>
              <p className="pp-intro-facts">{home.development ? say('96 unidades · 2 a 3 quartos · 62 a 148 m²', '96 unidades · 2 a 3 recámaras · 62 a 148 m²') : <>{facts.usable} m² {say('úteis', 'útiles')} · {facts.beds} {say(facts.beds === 1 ? 'quarto' : 'quartos', facts.beds === 1 ? 'recámara' : 'recámaras')} · {facts.baths} {say(facts.baths === 1 ? 'banheiro' : 'banheiros', facts.baths === 1 ? 'baño' : 'baños')} · {facts.parking} {say(facts.parking === 1 ? 'vaga' : 'vagas', facts.parking === 1 ? 'estacionamiento' : 'estacionamientos')}</>}</p>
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
            {onTogglePriceAlert && (
              <button type="button" className={`pp-price-alert-pill${priceAlert ? ' is-active' : ''}`} aria-pressed={priceAlert} onClick={handlePriceAlert}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill={priceAlert ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                <span>{priceAlert ? say('Alerta de preço ativo', 'Alerta de precio activa') : say('Avisar se o preço baixar', 'Avisarme si baja de precio')}</span>
              </button>
            )}
          </div>
          {stagePill}
          {!primaryMarket && <p className="pp-intro-fees"><span>{say('Condomínio', 'Mantenimiento')} {local(facts.fee)}</span><span className="pp-intro-fee-dot" aria-hidden="true">·</span><span>{say('IPTU', 'Predial')} {local(tax)}</span></p>}
          {pillBelow && <button type="button" className="pp-mora-pill" aria-expanded={openInsights.has('price')} onClick={event => toggleInsight('price')}><img src={MORA_MARK} alt="" width="16" height="16"/><span>{priceQuestion}</span></button>}
          {openInsights.has('price') && <FairPriceScore home={home} money={money} currency={currency} say={say}/>}
        </div>
        <Host advertiser={advertiser} onReviews={toReviews} onOpen={toAgency} say={say}/>
      </section>

      <section className="pp-section pp-mora-section" aria-labelledby="pp-mora-title">
        <h2 id="pp-mora-title" className="sr-only">{say('Análise da Mora', 'Análisis de Mora')}</h2>
        <MoraOpening home={home} reading={reading} detail={detail} short={short} say={say} onAsk={question => openContact('message', question)}
          onPhoto={(index, element) => openGallery.current?.(index, element)}/>
      </section>

      <section className="pp-section" aria-labelledby="pp-specs-title">
        <h2 id="pp-specs-title" className="pp-section-title">{home.development ? say('Ficha do empreendimento', 'Ficha del proyecto') : say('Ficha do imóvel', 'Ficha del inmueble')}</h2>
        <Specs facts={facts} money={money} currency={currency} say={say} development={home.development} primaryMarket={primaryMarket}/>
      </section>

      {home.development && <DevelopmentUnits money={money} currency={currency} say={say} onOpenUnit={item => onOpenListing?.(item, null, home.id)}/>}

      <aside ref={card} className="pp-aside" aria-label={say('Preço e contato', 'Precio y contacto')}>
        <ListingContactCard home={home} advertiser={advertiser} search={search} language={language} contact={contact} stuck={stuck}
          onContact={openContact} onClose={() => setContact(null)} onReviews={reviewsFromContact} onMessages={onMessages} profile={profile} onProfile={onProfile} onReceipt={onReceipt} receipt={receipt} say={say}
          price={<><p className="pp-card-price">{money(price)} {currency}{home.mode === 'rent' && <small> / {say('mês', 'mes')}</small>}</p>{signal && <p className="pp-card-signal">{signal}</p>}</>}
          fee={primaryMarket ? null : <p className="pp-card-fee">{say('Condomínio', 'Mantenimiento')} {local(facts.fee)} · {say('IPTU', 'Predial')} {local(tax)}{home.mode === 'rent' && <><br/>{say(`${local(price + facts.fee)} por mês no total`, `${local(price + facts.fee)} al mes en total`)}</>}</p>}/>
        {noteText && (
          <div className="pp-note-banner">
            <p className="pp-note-banner-text">{noteText}</p>
            <button type="button" className="pp-note-banner-edit" onClick={() => { setNoteDraft(noteText); setNoteOpen(true); }}>
              <span>{say('Editar nota', 'Editar nota')}</span>
            </button>
          </div>
        )}
      </aside>

      <section className="pp-section" aria-labelledby="pp-about-title">
        <div className="pp-about-head">
          <h2 id="pp-about-title" className="pp-section-title">{say('Sobre este imóvel', 'Acerca de este inmueble')}</h2>
        </div>
        <Description paragraphs={story.description(language)} home={home} say={say}/>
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


      <section id="pp-agency-rating" className="pp-section" tabIndex={-1} aria-labelledby="pp-agency-rating-title">
        <AgencyRatingShowcase home={home} advertiser={advertiser} say={say}/>
      </section>

      <section id="pp-reviews" className="pp-section" aria-labelledby="pp-reviews-title">
        <ReviewCards home={home} advertiser={advertiser} language={language} say={say}/>
      </section>

      <section id="pp-advertiser" className="pp-section pp-advertiser-section" aria-label={say('Conheça o anunciante', 'Conoce al anunciante')}>
        <AdvertiserProfile home={home} advertiser={advertiser} say={say} onMessage={() => openContact('message')}/>
      </section>

      <section className="pp-section pp-feedback-section" aria-label={say('O que achou deste imóvel?', '¿Qué te pareció este inmueble?')}>
        <ListingFeedback say={say}/>
      </section>

      {similar.length > 0 && <section className="pp-section pp-similar-section" aria-labelledby="pp-similar-title">
        <RailHeading
          titleId="pp-similar-title"
          title={say('Imóveis parecidos', 'Inmuebles parecidos')}
          subtitle={say(`Para ${home.mode === 'rent' ? 'alugar' : 'comprar'}, perto de ${home.area} e deste preço`, `En ${home.mode === 'rent' ? 'renta' : 'venta'}, cerca de ${home.area} y de este precio`)}
          prevLabel={say('Anterior: Imóveis parecidos', 'Anterior: Inmuebles parecidos')}
          nextLabel={say('Próximo: Imóveis parecidos', 'Siguiente: Inmuebles parecidos')}
          position={similarRail.position}
          onMove={similarRail.move}
        />
        <div ref={similarRail.rail} className="pp-similar-track" onScroll={similarRail.measure}>
          <SimilarListings items={similar} search={search} pref={pref} saved={saved} receipts={receipts} onLike={onLike} onOpen={item => onOpenListing?.(item)}/>
        </div>
      </section>}
      <nav className="pp-intro-crumbs is-end" aria-label={say('Navegação', 'Navegación')}>
        {crumbs.map((item, index) => <span key={`${item}-${index}`}>{index > 0 && <span className="pp-intro-dot" aria-hidden="true">›</span>}{item}</span>)}
      </nav>
    </div>
  </article>
  {/* Outside the centered column, so the related searches span the page like the results page does. */}
  <div className="pp-links-bleed">
    <HomeInternalLinks variant="results" search={linkSearch} onSearch={onSearch} onOpen={(item, event) => onOpenListing?.(item, event)}/>
  </div>
  {alertToast && createPortal(
    <div className="pp-alert-toast" role="status" aria-live="polite">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
      <span>{alertToast}</span>
    </div>,
    document.body,
  )}
  {noteOpen && createPortal(
    <div className="pp-note-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) setNoteOpen(false); }}>
      <div className="pp-note-dialog" role="dialog" aria-modal="true" aria-labelledby="pp-note-title">
        <div className="pp-note-head">
          <h2 id="pp-note-title">{say('Nota sobre este imóvel', 'Nota sobre este inmueble')}</h2>
          <button type="button" className="pp-note-close" aria-label={say('Fechar', 'Cerrar')} onClick={() => setNoteOpen(false)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
          </button>
        </div>
        <textarea className="pp-note-input" rows={4} maxLength={250} autoFocus value={noteDraft} onChange={event => setNoteDraft(event.target.value)}
          placeholder={say('Ex.: confirmar incidência de sol, valor do condomínio ou horário da visita…', 'Ej.: confirmar luz natural, cuota de mantenimiento o horario de visita…')}/>
        <p className="pp-note-counter">{noteDraft.length}/250 {say('caracteres', 'caracteres')}</p>
        <div className="pp-note-actions">
          <button type="button" className="pp-note-clean" disabled={!noteDraft} onClick={() => setNoteDraft('')}>{say('Limpar', 'Limpiar')}</button>
          <button type="button" className="pp-note-save" onClick={() => {
            const clean = noteDraft.trim();
            writeListingNote(home.id, clean);
            setNoteText(clean);
            setNoteOpen(false);
          }}>{say('Salvar', 'Guardar')}</button>
        </div>
      </div>
    </div>,
    document.body,
  )}
  {createPortal(<div className={'pp-float-cta' + (floatCta && !contact ? ' is-visible' : '')} inert={!(floatCta && !contact)}>
    <button type="button" className="pp-float-wa" aria-label={say('Falar por WhatsApp', 'Hablar por WhatsApp')}
      onClick={() => {card.current?.scrollIntoView({behavior:reduce ? 'instant' : 'smooth', block:'start'}); setTimeout(() => openContact('message'), reduce ? 0 : 350);}}>
      {WHATSAPP_ICON}
    </button>
    <button type="button" className="pp-float-visit"
      onClick={() => {card.current?.scrollIntoView({behavior:reduce ? 'instant' : 'smooth', block:'start'}); setTimeout(() => openContact('visit'), reduce ? 0 : 350);}}>
      {allowsVisitScheduling(home) ? say('Agendar visita', 'Agendar visita') : say('Solicitar visita', 'Solicitar visita')}
    </button>
  </div>, document.body)}
  </>;
}
