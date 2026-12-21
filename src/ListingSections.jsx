import React, {Suspense, lazy, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {motion, useReducedMotion} from 'motion/react';
import {Icon} from './App';
import {seed} from './listingAdvertiser';
import {AgencyServiceSeal} from './ListingCardChrome';
import {agencyTopService} from './listingCardTags';
import {SPRING_SIZE} from './listingPanelMotion';
import {listingTier} from './listingServices.js';
import {ReportIssue} from './ReportIssue';
import {POI_CATEGORIES, POI_CATEGORY, poiLabel} from './pois';
import {PoiGlyph} from './PoiGlyph.jsx';
import {travelMinutes} from './compareReading';
import {useMediaQuery} from './favoriteMotion';

const ListingMap = lazy(() => import('./ListingMap'));
const asset = name => `/assets/mini-listing/${name}.svg`;

/** Height follows the content with the panel's spring; `collapsed` clips it until opened. */
export function Expandable({open = true, collapsed, className = '', children, toggle}) {
  const inner = useRef(null), reduce = useReducedMotion();
  const [height, setHeight] = useState(null);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);
  const overflows = collapsed != null && height != null && height > collapsed + 1;
  const target = height == null ? (collapsed != null && !open ? collapsed : 'auto') : open || collapsed == null ? height : Math.min(collapsed, height);
  return <>
    <motion.div className={`pp-expand${className ? ` ${className}` : ''}`} data-clipped={!open && overflows ? '' : undefined} initial={false} animate={{height:target}} transition={reduce ? {duration:0} : SPRING_SIZE}>
      <div ref={inner}>{children}</div>
    </motion.div>
    {toggle?.(overflows)}
  </>;
}

export function MoreButton({open, onClick, more, less, controls, plain = false}) {
  return <button type="button" className={`pp-more${plain ? ' is-plain' : ''}`} aria-expanded={open} aria-controls={controls} onClick={onClick}>
    <span>{open ? less : more}</span><Icon name="chevron" size={16} className="pp-more-chevron"/>
  </button>;
}

// Prototype level: derived from the invented rating, not a catalog fact.
export const levelFor = rating => agencyTopService(rating) ? 5 : rating >= 4.6 ? 4 : rating >= 4.5 ? 3 : 2;

// Softly rounded 5-point star path inside a 120×120 viewBox for the 3D orange glass level badge.
const STAR_PATH = 'M60 10 C63 10 66 14 73 31 C75 36 77 38 82 39 C100 41 107 43 108 46 C109 49 105 54 92 66 C88 70 87 72 88 78 C91 96 92 103 89 105 C86 107 80 104 65 96 C61 94 59 94 55 96 C40 104 34 107 31 105 C28 103 29 96 32 78 C33 72 32 70 28 66 C15 54 11 49 12 46 C13 43 20 41 38 39 C43 38 45 36 47 31 C54 14 57 10 60 10 Z';

function StarEdge({opacity = 0.72}) {
  return (
    <svg viewBox="0 0 120 120" width="80" height="80" aria-hidden="true">
      <path d={STAR_PATH} fill="#cc3700" fillOpacity={opacity} stroke="#ff9a52" strokeOpacity=".45" strokeWidth="1.5"/>
    </svg>
  );
}

function StarFace({level, back = false}) {
  const uid = `star-${level}-${back ? 'b' : 'f'}`;
  return (
    <svg viewBox="0 0 120 120" width="80" height="80" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-glass`} x1="18%" y1="8%" x2="82%" y2="94%">
          <stop offset="0%" stopColor="#ffc38a" stopOpacity=".96"/>
          <stop offset="38%" stopColor="#ff6a1a" stopOpacity=".88"/>
          <stop offset="78%" stopColor="#ff4500" stopOpacity=".86"/>
          <stop offset="100%" stopColor="#c92e00" stopOpacity=".94"/>
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="35%" cy="28%" r="62%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".62"/>
          <stop offset="45%" stopColor="#ffbe85" stopOpacity=".22"/>
          <stop offset="100%" stopColor="#ff5500" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={`${uid}-shine`} x1="15%" y1="10%" x2="65%" y2="62%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".72"/>
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0"/>
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <path d={STAR_PATH}/>
        </clipPath>
      </defs>
      <path d={STAR_PATH} fill={`url(#${uid}-glass)`}/>
      <path d={STAR_PATH} fill={`url(#${uid}-glow)`}/>
      <g clipPath={`url(#${uid}-clip)`}>
        <ellipse cx="44" cy="30" rx="34" ry="18" transform="rotate(-18 44 30)" fill={`url(#${uid}-shine)`}/>
        <ellipse cx="64" cy="96" rx="28" ry="10" fill="#ffd6ad" fillOpacity=".28"/>
      </g>
      <path d={STAR_PATH} fill="none" stroke="#ffffff" strokeOpacity=".72" strokeWidth="2.2" strokeLinejoin="round"/>
      <path d={STAR_PATH} fill="none" stroke="#ff9e5e" strokeOpacity=".42" strokeWidth="5" strokeLinejoin="round" transform="translate(60 60) scale(0.92) translate(-60 -60)"/>
      {!back && (
        <text x="60" y="64" textAnchor="middle" dominantBaseline="central" fontSize="34" fontWeight="800" fill="#fff" style={{textShadow:'0 2px 6px rgba(140,34,0,.45)'}}>{level}</text>
      )}
    </svg>
  );
}

/** Row of 5 3D orange glass stars: steps left-to-right enlarging each star until landing on the broker's level. */
export function LevelRing({level, label}) {
  const target = Math.min(5, Math.max(1, level));
  const ref = useRef(null);
  const [phase, setPhase] = useState('idle'); // 'ola' | 'flip' | 'idle'
  const [runKey, setRunKey] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const node = ref.current;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!node || reduce || typeof IntersectionObserver === 'undefined') return undefined;
    const targetNode = node.closest('.pp-agr-showcase') || node;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.55) && !started.current) {
        started.current = true;
        setRunKey(k => k + 1);
        observer.disconnect();
      }
    }, {threshold:[0.55, 0.75], rootMargin:'-10% 0px -15% 0px'});
    observer.observe(targetNode);
    return () => observer.disconnect();
  }, [target]);

  // Ola along the small stars, then the big star flips, and only after the flip its number reveals.
  // A run in progress is never restarted, so entering the star with the pointer cannot trigger a second flip.
  const running = useRef(false);
  const startRun = () => {
    if (running.current) return;
    setRunKey(k => k + 1);
  };
  useEffect(() => {
    if (runKey === 0) return undefined;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setPhase('idle'); return undefined; }
    running.current = true;
    setPhase('ola');
    const olaMs = Math.max(0, target - 2) * 105 + 480;
    const t1 = setTimeout(() => setPhase('flip'), olaMs);
    const t2 = setTimeout(() => { setPhase('idle'); running.current = false; }, olaMs + 720);
    return () => { clearTimeout(t1); clearTimeout(t2); running.current = false; };
  }, [runKey, target]);

  return (
    <span
      ref={ref}
      className={`pp-level-stars${phase === 'ola' ? ' is-ola' : ''}`}
      role="img"
      aria-label={label}
      onClick={startRun}
      onMouseEnter={startRun}

    >
      {[1, 2, 3, 4, 5].map(n => {
        const isBig = n === target;
        const isDim = n > target;
        return (
          <span
            key={`${n}-${runKey}`}
            className={`pp-level-star${isBig ? ' is-big' : ''}${isDim ? ' is-dim' : ''}${isBig && phase === 'flip' ? ' is-flip' : ''}${isBig && (phase === 'ola' || phase === 'flip') ? ' is-number-hidden' : ''}`}
            style={{'--ola-i': n - 1}}
            aria-hidden="true"
          >
            <svg viewBox="0 0 120 120" className="pp-level-star-svg" aria-hidden="true">
              <defs>
                <linearGradient id={`pp-mini-star-${n}`} x1="15%" y1="5%" x2="85%" y2="95%">
                  <stop offset="0%" stopColor="#ffc396"/>
                  <stop offset="45%" stopColor="#ff661a"/>
                  <stop offset="100%" stopColor="#c43800"/>
                </linearGradient>
              </defs>
              <path
                d={STAR_PATH}
                fill={`url(#pp-mini-star-${n})`}
                stroke="#ffffff"
                strokeOpacity={0.75}
                strokeWidth="3.5"
              />
            </svg>
            <span className="pp-level-star-coin">
              <span className="pp-level-coin-body">
                <span className="pp-level-coin-edge is-1"><StarEdge opacity={0.62}/></span>
                <span className="pp-level-coin-edge is-2"><StarEdge opacity={0.68}/></span>
                <span className="pp-level-coin-edge is-3"><StarEdge opacity={0.74}/></span>
                <span className="pp-level-coin-edge is-4"><StarEdge opacity={0.8}/></span>
                <span className="pp-level-coin-face is-back"><StarFace level={n} back/></span>
                <span className="pp-level-coin-face is-front"><StarFace level={n}/></span>
              </span>
            </span>
          </span>
        );
      })}
    </span>
  );
}

function brokerCategoryTitle(home, say) {
  const tier = home ? listingTier(home) : null;
  if (tier?.super && tier?.premier) return say('Imobiliária Superdestaque Premier', 'Inmobiliaria Superdestacada Premier');
  if (tier?.super) return say('Imobiliária Superdestaque', 'Inmobiliaria Superdestacada');
  if (tier?.featured && tier?.premier) return say('Imobiliária Destaque Premier', 'Inmobiliaria Destacada Premier');
  if (tier?.featured) return say('Imobiliária Destaque', 'Inmobiliaria Destacada');
  return say('Imobiliária Simples', 'Inmobiliaria Simple');
}

export function AgencyRatingShowcase({home, advertiser, say}) {
  const level = levelFor(advertiser.rating);
  const rating = Number(advertiser.rating || 4.8);
  const fmt = value => say(value.toFixed(1).replace('.', ','), value.toFixed(1));
  const clamp = value => Math.min(5, Math.max(3.5, value));
  const categories = [
    {
      key:'attention',
      label:say('Atendimento', 'Atención'),
      score:fmt(rating),
      icon:<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>,
    },
    {
      key:'response',
      label:say('Tempo de resposta', 'Tiempo de respuesta'),
      score:fmt(clamp(rating + 0.1)),
      icon:<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>,
    },
    {
      key:'recommendation',
      label:say('Recomendação', 'Recomendación'),
      score:fmt(rating),
      icon:<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3Zm0 0 4-7a2 2 0 0 1 3 1.7V9h5.2a2 2 0 0 1 2 2.3l-1.1 7a2 2 0 0 1-2 1.7H7"/></svg>,
    },
    {
      key:'quality',
      label:say('Qualidade dos anúncios', 'Calidad de los avisos'),
      score:fmt(clamp(rating + 0.1)),
      icon:<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.2 2.2 3.1-.3.8 3 2.7 1.6-1.1 2.9 1.1 2.9-2.7 1.6-.8 3-3.1-.3L12 21l-2.2-2.2-3.1.3-.8-3-2.7-1.6 1.1-2.9-1.1-2.9 2.7-1.6.8-3 3.1.3L12 3Z"/><path d="m9 12 2 2 4-4"/></svg>,
    },
  ];
  return (
    <div className="pp-agr-showcase">
      <div className="pp-agr-hero">
        <p className="pp-agr-score">
          <img className="pp-agr-laurel" src="/assets/reviews/laurel-left.png" width="120" height="183" alt=""/>
          <span>{fmt(rating)}</span>
          <img className="pp-agr-laurel" src="/assets/reviews/laurel-right.png" width="120" height="183" alt=""/>
        </p>
        <h2 id="pp-agency-rating-title" className="pp-agr-title">
          {brokerCategoryTitle(home, say)}
        </h2>
        <p className="pp-agr-sub">
          {say(
            `${advertiser.name} tem ${advertiser.reviews} avaliações recebidas nos últimos seis meses, com base em atendimento, tempo de resposta e qualidade dos anúncios.`,
            `${advertiser.name} cuenta con ${advertiser.reviews} calificaciones recibidas en los últimos seis meses, basadas en atención, tiempo de respuesta y calidad de sus avisos.`,
          )}
        </p>
      </div>
      <div className="pp-agr-grid">
        <div className="pp-agr-col is-level">
          <div className="pp-agr-col-head">
            <span className="pp-agr-col-label">{say('Qualidade da imobiliária', 'Calidad de la inmobiliaria')}</span>
            <strong className="pp-agr-col-val">{say(`Nível ${level}`, `Nivel ${level}`)}</strong>
          </div>
          <div className="pp-agr-col-star">
            <LevelRing level={level} label={say(`Nível ${level} de 5`, `Nivel ${level} de 5`)}/>
          </div>
        </div>
        {categories.map(item => (
          <div key={item.key} className="pp-agr-col">
            <div className="pp-agr-col-head">
              <span className="pp-agr-col-label">{item.label}</span>
              <strong className="pp-agr-col-val">{item.score}</strong>
            </div>
            <span className="pp-agr-col-icon">{item.icon}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Host({advertiser, onReviews, onOpen, say}) {
  const developer = advertiser.service === 'developer';
  const reply = advertiser.domi ? say('Responde em minutos pelo WhatsApp', 'Responde en minutos por WhatsApp') : say(`Costuma responder em ${advertiser.replyHours} h`, `Suele responder en ${advertiser.replyHours} h`);
  return <div className="pp-host">
    <div className="pp-host-main">
      <span className="pp-seal-wrap"><button type="button" className="pp-host-logo-button" aria-label={developer ? say('Conhecer a incorporadora', 'Conocer a la desarrolladora') : say('Conhecer a imobiliária', 'Conocer a la inmobiliaria')} onClick={onOpen}>
        {advertiser.logo ? <img className="pp-host-logo" src={advertiser.logo} alt=""/> : <span className="pp-host-logo is-initials" aria-hidden="true">{advertiser.initials}</span>}
      </button><AgencyServiceSeal advertiser={advertiser} say={say}/></span>
      <div className="pp-host-copy">
        <p className="pp-host-name">{developer ? say('Empreendimento de', 'Desarrollo de') : say('Anunciado por', 'Publicado por')} <span className="pp-host-who"><strong onClick={onOpen}>{advertiser.name}</strong>{advertiser.verified && <span className="pp-host-verified" aria-label={developer ? say('Incorporadora verificada', 'Desarrolladora verificada') : say('Imobiliária verificada', 'Inmobiliaria verificada')}><Icon name="check" size={12}/></span>}</span></p>
        <p className="pp-host-meta">
          <button type="button" className="pp-host-rating" onClick={onReviews}>★ {advertiser.rating.toFixed(1).replace('.', ',')} · {advertiser.reviews} {say('avaliações no Google', 'reseñas en Google')}</button>
          <span className="pp-host-reply"><span className="pp-host-sep"> · </span>{reply}</span>
        </p>
      </div>
    </div>
  </div>;
}

/** "Conoce a la inmobiliaria anunciante": the agency's numbers, its level (or Superdestacada at level 5) and a way to write to it. */
export function AdvertiserProfile({advertiser, say, onMessage}) {
  const level = levelFor(advertiser.rating);
  const developer = advertiser.service === 'developer';
  const stats = [
    [advertiser.reviews, say('qualificações', 'calificaciones')],
    [advertiser.years, advertiser.years === 1 ? say('ano na plataforma', 'año en la plataforma') : say('anos na plataforma', 'años en la plataforma')],
    [advertiser.listings, say('imóveis anunciados', 'inmuebles publicados')],
  ];
  const reply = advertiser.domi ? say('Responde em até 1 hora', 'Responde en hasta 1 hora') : say(`Responde em até ${advertiser.replyHours} ${advertiser.replyHours === 1 ? 'hora' : 'horas'}`, `Responde en hasta ${advertiser.replyHours} ${advertiser.replyHours === 1 ? 'hora' : 'horas'}`);
  return <div className="pp-agency">
    <div className="pp-agency-card">
      <div className="pp-agency-id">
        <span className="pp-seal-wrap is-large">
          {advertiser.logo ? <img className="pp-agency-logo" src={advertiser.logo} alt=""/> : <span className="pp-agency-logo is-initials" aria-hidden="true">{advertiser.initials}</span>}
          <AgencyServiceSeal advertiser={advertiser} say={say}/>
        </span>
        <p className="pp-agency-name">{advertiser.name}</p>
        <p className="pp-agency-tag">{level === 5 ? say('Superdestaque', 'Superdestacada') : say('Destaque', 'Destacada')}</p>
      </div>
      <dl className="pp-agency-stats">
        {stats.map(([value, text]) => <div key={text}><dt>{value}</dt><dd>{text}</dd></div>)}
      </dl>
    </div>
    <div className="pp-agency-info">
      <div className="pp-agency-group">
      <h3 className="pp-agency-level-title">{advertiser.name} {say('está no nível', 'está en el nivel')} {level}</h3>
      <p className="pp-agency-copy">{say('Calculamos o nível com categorias como o índice de resposta e a qualidade dos anúncios.', 'Calculamos el nivel con categorías como el índice de respuesta y la calidad de sus avisos.')} <button type="button" className="pp-host-level-more">{say('Saiba mais', 'Conocer más')}</button></p>
      </div>
      <div className="pp-agency-group">
      <h3 className="pp-agency-sub">{developer ? say('Informações da incorporadora', 'Información de la desarrolladora') : say('Informações da imobiliária', 'Información de la inmobiliaria')}</h3>
      <p className="pp-agency-copy">{say(`Taxa de resposta: ${advertiser.replyRate}%`, `Tasa de respuesta: ${advertiser.replyRate}%`)}<br/>{reply}</p>
      </div>
      <button type="button" className="pp-agency-message" onClick={onMessage}>{developer ? say('Enviar mensagem à incorporadora', 'Enviar mensaje a la desarrolladora') : say('Enviar mensagem à imobiliária', 'Enviar mensaje a la inmobiliaria')}</button>
    </div>
  </div>;
}

const FeeIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M12 9.5v5M13.6 10.3c-.3-.5-.9-.8-1.6-.8-.9 0-1.6.5-1.6 1.2s.7 1 1.6 1.2c.9.2 1.6.6 1.6 1.3s-.7 1.2-1.6 1.2c-.7 0-1.3-.3-1.6-.8"/></svg>;

const YearsIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>;

const RulerIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6.5 8v3M10 8v4M13.5 8v3M17 8v4"/></svg>;

/** A house with one, two or three levels: the roof sits higher and gets a floor line per extra level. */
const LevelsIcon = ({levels}) => {
  const top = 13 - levels * 3.5;
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={`M3 ${top + 2.5}L12 ${top - 1.5}l9 4`}/>
    <path d={`M5 ${top + 1.6}V21h14V${top + 1.6}`}/>
    {[1, 2].slice(0, levels - 1).map(line => <path key={line} d={`M5 ${21 - line * 4.5}h14`}/>)}
    <path d="M10.5 21v-3.2h3V21"/>
  </svg>;
};

export function Specs({facts, money, currency, say, development = false}) {
  const items = development ? [
    ['levels', '96', say('Unidades', 'Unidades')],
    ['area', '62 a 148 m²', say('Área total', 'Superficie total')],
    ['usable', '62 a 148 m²', say('Área útil', 'Superficie útil')],
    ['bed', '2 a 3', say('Quartos', 'Recámaras')],
    ['bath', '2 a 3', say('Banheiros', 'Baños')],
    ['car', '2 a 3', say('Vagas', 'Estacionamientos')],
    ['floor', say('Empreendimento', 'Desarrollo'), say('Tipo de imóvel', 'Tipo de proyecto')],
    ['years', say('Em construção', 'En construcción'), say('Etapa da obra', 'Etapa de obra')],
  ] : [
    ['area', `${facts.size} m²`, say('Área total', 'Superficie total')],
    ['usable', `${facts.usable} m²`, say('Área útil', 'Superficie útil')],
    ['bed', facts.beds, say(facts.beds === 1 ? 'Quarto' : 'Quartos', facts.beds === 1 ? 'Recámara' : 'Recámaras')],
    ['suite', facts.suites, say(facts.suites === 1 ? 'Suíte' : 'Suítes', facts.suites === 1 ? 'Suite' : 'Suites')],
    ['bath', facts.baths, say(facts.baths === 1 ? 'Banheiro' : 'Banheiros', facts.baths === 1 ? 'Baño' : 'Baños')],
    ['car', facts.parking, say(facts.parking === 1 ? 'Vaga' : 'Vagas', facts.parking === 1 ? 'Estacionamiento' : 'Estacionamientos')],
    facts.house
      ? ['levels', [say('Térrea', 'Planta baja'), say('Duplex', 'Dúplex'), say('Triplex', 'Tríplex')][facts.levels - 1], say('Tipo de casa', 'Tipo de casa')]
      : ['floor', say(`${facts.floor}º`, `${facts.floor}`), say('Andar', 'Piso')],
    ['years', say(`${facts.years} anos`, `${facts.years} años`), say('Tempo de construção', 'Antigüedad')],
    ['fee', `${money(facts.fee)} ${currency}`, say('Condomínio por mês', 'Mantenimiento al mes')],
  ];
  return <ul className="pp-specs">{items.map(([icon, value, label]) => <li key={icon}>
    {icon === 'fee' ? <FeeIcon/> : icon === 'levels' ? <LevelsIcon levels={facts.levels}/> : icon === 'years' ? <YearsIcon/> : icon === 'usable' ? <RulerIcon/> : <img src={asset(icon === 'suite' ? 'bed' : icon === 'levels' ? 'floor' : icon)} alt=""/>}
    <span><strong>{value}</strong><small>{label}</small></span>
  </li>)}</ul>;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A stable advertiser reference, derived from the invented agency, never a person's name. */
function advertiserCode(advertiser) {
  const n = seed(advertiser.name.toLowerCase());
  const token = [0, 1, 2, 3, 4].map(shift => CODE_ALPHABET[(n >>> (shift * 3)) % CODE_ALPHABET.length]).join('');
  return `${advertiser.handle.replace(/^@/, '').slice(0, 14)}#${token}`;
}

export function ListingCodes({home, advertiser, say}) {
  const codes = [
    [say('Código do anunciante', 'Código del anunciante'), advertiserCode(advertiser)],
    [say('Cód. Imovelweb', 'Cód. Inmuebles24'), String(home.listingId)],
    [say('CRECI', 'Registro'), say('por confirmar', 'por confirmar')],
  ];
  return <span className="pp-codes">{codes.map(([label, value]) => <span key={label} className="pp-code">{label}: {value}</span>)}</span>;
}

export function Description({paragraphs, home, say}) {
  const [open, setOpen] = useState(false);
  // Prototype figures, stable per listing: not catalog facts.
  const n = seed(String(home.listingId));
  const days = 3 + n % 58, views = 24 + (n >>> 4) % 260;
  return <>
    <Expandable open={open} collapsed={144} className="pp-description" toggle={overflows => (overflows || open) && <MoreButton plain open={open} onClick={() => setOpen(!open)} controls="pp-description" more={say('Mostrar mais', 'Mostrar más')} less={say('Mostrar menos', 'Mostrar menos')}/>}>
      <div id="pp-description">{paragraphs.map((parts, index) => <p key={index}>{parts.map((part, i) => part.strong ? <strong key={i}>{part.text}</strong> : part.text)}</p>)}</div>
    </Expandable>
    <div className="pp-stats">
      <span>{say(`Publicado há ${days} dias`, `Publicado hace ${days} días`)}</span>
      <span className="pp-stats-sep" aria-hidden="true"/>
      <span>{views} {say('visualizações', 'visualizaciones')}</span>
      <span className="pp-stats-sep" aria-hidden="true"/>
      <ReportIssue home={home} say={say}/>
    </div>
  </>;
}

const PATHS = {
  kitchen:'M4 3v7a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3M6 12v9M17 3c-2 0-3 2-3 5s1 4 3 4v9',
  closet:'M5 3h14v18H5zM12 3v18M9.5 11v2M14.5 11v2',
  washer:'M4 3h16v18H4zM4 7h16M7.5 5h.01M12 18a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  ac:'M3 5h18v7H3zM6 9h12M7 15c0 2 1 3 1 5M12 15v5M17 15c0 2-1 3-1 5',
  heater:'M12 3c3 3 5 6 5 9a5 5 0 0 1-10 0c0-3 2-6 5-9ZM12 13c1 1 1.5 2 1.5 3a1.5 1.5 0 0 1-3 0c0-1 .5-2 1.5-3Z',
  storage:'M3 8l9-5 9 5v13H3zM7 21v-8h10v8M7 17h10',
  light:'M4 3h16v18H4zM12 3v18M4 12h16',
  wood:'M3 4h18v16H3zM3 9h18M3 14h18M9 4v5M15 9v5M9 14v6',
  sofa:'M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11a2 2 0 0 1 2 2v2h14v-2a2 2 0 1 1 2 2v3H3v-3a2 2 0 0 1 0-4ZM6 18v2M18 18v2',
  balcony:'M4 10h16M6 10V4h12v6M4 20h16M6 10v10M10 10v10M14 10v10M18 10v10',
  elevator:'M5 3h14v18H5zM12 3v18M8.5 9 7 11h3zM15.5 13l-1.5 2h3z',
  security:'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4',
  lobby:'M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6',
  cowork:'M3 5h18v11H3zM8 20h8M12 16v4',
  roof:'M12 21v-6M9 21h6M12 15a6 6 0 0 0 6-6c0-2-1-4-2-5-1 2-2.5 3-4 3S9 6 8 4C7 5 6 7 6 9a6 6 0 0 0 6 6Z',
  bike:'M5.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM18.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 14.5 9 7h5l4.5 7.5M9 7l3 7.5h6.5M13 4h3',
  gym:'M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12',
  pool:'M3 18c2 0 2-1.5 4.5-1.5S10 18 12 18s2-1.5 4.5-1.5S19 18 21 18M8 15V5a2 2 0 0 1 4 0M16 15V5a2 2 0 0 0-4 0M8 9h8',
  nopets:'M5 5l14 14M8.5 8a1.5 1.5 0 1 0 0-3M15.5 5a1.5 1.5 0 1 0 0 3M12 13c-3 0-5 2.5-5 4.5 0 1.5 1 2.5 2.5 2.5S11 19 12 19s1.5 1 2.5 1 2.5-1 2.5-2.5',
};
function AmenityIcon({id}) {
  if (id === 'car' || id === 'pets') return <img src={asset(id)} alt=""/>;
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[id] || PATHS.lobby}/></svg>;
}

const GROUPS = [
  ['interior', 'No apartamento', 'En el departamento'],
  ['building', 'No prédio', 'En el edificio'],
];
const ROOM_IDS = ['living', 'bedrooms', 'kitchen', 'bath', 'outdoor'];

/** The rooms the gallery can show, in the order of the page: one cover and the photos that belong to it. */
function roomSpaces(gallery) {
  const byId = new Map((gallery?.categories || []).map(category => [category.id, category]));
  return ROOM_IDS.map(id => byId.get(id)).filter(room => room?.photos.length);
}

export function Amenities({amenities, language, say}) {
  const pt = language === 'pt-BR';
  return <div className="pp-amenities">
    {GROUPS.map(([group, br, es]) => {
      const items = amenities.filter(item => item.group === group);
      if (!items.length) return null;
      return <div key={group} className="pp-amenity-group">
        <h3>{say(br, es)}</h3>
        <ul>{items.map(item => <li key={item.id + item.es}><AmenityIcon id={item.id}/><span>{pt ? item.pt : item.es}</span></li>)}</ul>
      </div>;
    })}
  </div>;
}

const NOUNS = {
  cafe:[['café', 'cafés'], ['café', 'cafés']],
  bar_restaurante:[['restaurante', 'restaurantes'], ['restaurante', 'restaurantes']],
  parque:[['parque', 'parques'], ['parque', 'parques']],
  supermercado:[['mercado', 'mercados'], ['súper', 'súpers']],
  metro:[['estação de metrô', 'estações de metrô'], ['estación de metro', 'estaciones de metro']],
};

function aroundList(counts, pt) {
  return Object.keys(NOUNS).filter(key => counts[key] > 0).slice(0, 3).map(key => `${counts[key]} ${NOUNS[key][pt ? 0 : 1][counts[key] === 1 ? 0 : 1]}`);
}

const HOOD_ICON = name => `/assets/hood/${name}.svg`;
const PLACE_LIMIT = 10;

function carMinutes(place) {
  const meters = Math.max(80, place.minutes * 80);
  let value = 2166136261;
  for (const char of place.name) value = Math.imul(value ^ char.codePointAt(0), 16777619);
  return travelMinutes(meters, 'car', (value >>> 0) % 1000 / 1000);
}

const STAT_EASE = [0.23, 1, 0.32, 1];
const statsList = reduce => ({hidden:{}, show:{transition:{staggerChildren:reduce ? 0 : 0.06}}});
const statItem = reduce => reduce
  ? {hidden:{opacity:0}, show:{opacity:1, transition:{duration:0.2}}}
  : {hidden:{opacity:0, transform:'translateY(8px)'}, show:{opacity:1, transform:'translateY(0px)', transition:{duration:0.3, ease:STAT_EASE}}};

export function Location({home, location, neighborhood, language, money, currency, say}) {
  const pt = language === 'pt-BR';
  const hood = neighborhood?.(language);
  const reduce = useReducedMotion();
  const around = aroundList(location.counts, pt);
  const trend = hood && {up:say('Em alta', 'Al alza'), down:say('Em baixa', 'A la baja'), flat:say('Estável', 'Estable')}[hood.trend.direction];
  return <>
    <p className="pp-section-sub">{/ciudad de m[eé]xico|cdmx/i.test(home.location || '') ? home.location : `${home.location || home.area}, ${say('Cidade do México', 'Ciudad de México')}`}</p>
    {hood && <motion.ul className="pp-hood-stats" variants={statsList(reduce)} initial="hidden" whileInView="show" viewport={{once:true, amount:0.4}}>
      <motion.li variants={statItem(reduce)}>
        <span>{say('Valorização em 12 meses', 'Plusvalía en 12 meses')}</span>
        <strong>{trend}</strong>
      </motion.li>
      <motion.li variants={statItem(reduce)}>
        <span>{say(`Preço de venda em ${hood.name}`, `Precio de venta en ${hood.name}`)}</span>
        <strong>{money(hood.medianPerM2)} {currency}/m²</strong>
        <small>{say('mediana da colônia', 'mediana de la colonia')}</small>
      </motion.li>
      <motion.li variants={statItem(reduce)}>
        <span>{say(`Até ${hood.commute.destination}`, `Hasta ${hood.commute.destination}`)}</span>
        <strong>{hood.commute.minutes} min</strong>
        <small>{say('em transporte, ilustrativo', 'en transporte, ilustrativo')}</small>
      </motion.li>
      {around.length > 0 && <motion.li variants={statItem(reduce)}>
        <span>{say('Num raio de 500 m', 'En 500 m a la redonda')}</span>
        <strong>{around[0]}</strong>
        {around.length > 1 && <small>{around.slice(1).join(' · ')}</small>}
      </motion.li>}
    </motion.ul>}
    <Suspense fallback={<div className="pp-map is-loading" aria-hidden="true"/>}>
      <ListingMap center={location.center} language={language} say={say}/>
    </Suspense>

  </>;
}

/** "Así se vive en…": its own section after the map, with the neighborhood's reading, what is nearby and what neighbors value. */
export function Neighborhood({home, location, neighborhood, language, say}) {
  const pt = language === 'pt-BR';
  const hood = neighborhood?.(language);
  const reduce = useReducedMotion();
  const phone = useMediaQuery('(max-width: 700px)');
  const [morePlaces, setMorePlaces] = useState(false);
  const hasNearby = POI_CATEGORIES.some(({id}) => location.byCategory?.[id]?.length > 0);
  if (!hood && !location.places.length && !hasNearby) return null;
  const name = hood?.name || home.area;
  return <section id="pp-neighborhood" className="pp-section" aria-labelledby="pp-neighborhood-title">
    <h2 id="pp-neighborhood-title" className="pp-section-title">{say(`Como é viver em ${name}`, `Así se vive en ${name}`)}</h2>
    <div className="pp-hood">
      <div className="pp-hood-top">
        {hood && <div className="pp-hood-intro">
          <p className="pp-hood-reading">{hood.reading}</p>
        </div>}
      </div>
      <div className={`pp-hood-grid${hasNearby ? '' : ' is-card-only'}`}>
        {hasNearby && <ListingNearby location={location} language={language} say={say}/>}
        {hood && <div className="pp-hood-card-slot"><div className="pp-hood-card">
          <div className="pp-hood-card-head">
            <p className="pp-hood-mora"><img src={'/assets/mora-entry/ai-assistant-mark.svg'} alt="" width="20" height="20"/>Bianca</p>
            <h4>{say('O que os vizinhos valorizam', 'Lo que valoran los vecinos')}</h4>
          </div>
          <motion.ul className="pp-hood-bars" initial="hidden" whileInView="show" viewport={{once:true, amount:0.6}}
            variants={{hidden:{}, show:{transition:{staggerChildren:reduce ? 0 : 0.06}}}}>{hood.bars.map(bar => <li key={bar.id}>
            <span>{bar.label}</span><strong>{bar.value}%</strong>
            <i aria-hidden="true"><motion.b style={{width:`${bar.value}%`}}
              variants={reduce ? undefined : {hidden:{scaleX:0}, show:{scaleX:1, transition:{duration:0.6, ease:STAT_EASE}}}}/></i>
          </li>)}</motion.ul>
        </div></div>}
      </div>
    </div>
  </section>;
}

/** Pontos de interesse do imóvel: mesmo design da busca (cartões por categoria, tempo mais próximo em frase e lista com minutos a pé e de carro). */
function ListingNearby({location, language, say}) {
  const shown = POI_CATEGORIES.map(category => category.id).filter(id => location.byCategory?.[id]?.length > 0);
  const [picked, setPicked] = useState(null);
  const selected = shown.includes(picked) ? picked : shown[0];
  if (!selected) return null;
  const items = location.byCategory[selected].slice(0, PLACE_LIMIT);
  const label = id => poiLabel(id, language);
  const nearest = items[0]?.minutes;
  const toMap = () => document.querySelector('.pp-map')?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center'});
  return <div className="nearby-places pp-nearby" role="group" aria-label={say('Pontos de interesse', 'Puntos de interés')}>
    <div className="nearby-places-tiles" role="group" aria-label={say('Tipos de lugar', 'Tipos de lugar')}>
      {shown.map(id => {
        const info = POI_CATEGORY[id];
        return <button key={id} type="button" className="nearby-places-tile" data-on={id === selected || undefined} aria-pressed={id === selected} onClick={() => setPicked(id)}>
          <span className="poi-dot" style={{'--poi-color': info.color, '--poi-ink': info.ink}}><PoiGlyph category={id}/></span>
          <strong>{Math.min(location.byCategory[id].length, PLACE_LIMIT)}</strong>
          <span>{label(id)}</span>
        </button>;
      })}
    </div>
    {nearest != null && <p className="nearby-places-statement" key={`s-${selected}`} aria-live="polite">{label(selected)} {say('a', 'a')} {nearest} min</p>}
    <ul className="nearby-places-list" key={selected}>
      {items.map((place, index) => <li key={place.name} className="nearby-place" style={{'--i': index}}>
        <button type="button" className="nearby-place-name" title={place.name} onClick={toMap}
          aria-label={say(`${place.name}, ver no mapa`, `${place.name}, ver en el mapa`)}>{place.name}</button>
        <p className="nearby-place-times">
          <span><img src="/assets/nearby-places/walking.svg" width="16" height="16" alt=""/>{place.minutes} min<span className="sr-only">{say(' a pé', ' a pie')}</span></span>
          <span><img src="/assets/nearby-places/car.svg" width="16" height="16" alt=""/>{carMinutes(place)} min<span className="sr-only">{say(' de carro', ' en auto')}</span></span>
        </p>
      </li>)}
    </ul>
  </div>;
}
