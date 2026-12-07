import React, {useEffect, useRef, useState} from 'react';
import {useReducedMotion} from 'motion/react';
import {MoraSignature, MoraThinking, MoraWords} from './MoraVoice.jsx';
import {HouseCard} from './Home';
import {RailHeading, useRailScroll} from './DiscoveryRail.jsx';
import {useLanguage} from './i18n';
import {propertyPhoto} from './data';

/**
 * Marketplace variation: every result with online visit scheduling, in one carousel above the results block (`top`: at the start of the page, on a light gray background).
 * The results block below keeps only the rest. Same carousel chrome as the nearby results.
 */
export function VisitCarousel({homes, saved, onLike, onOpen, receipts = [], search, pref = 'none', top = false, total = 0, place = '', onSeeAll}) {
  const {language} = useLanguage();
  const say = (br, es) => language === 'pt-BR' ? br : es;
  const titleId = top ? 'visit-carousel-title' : 'visit-carousel-title-inline';
  const title = say('Imóveis com agendamento de visita', 'Inmuebles con agendamiento de visita');
  const {rail, position, measure, move} = useRailScroll([homes.length, homes[0]?.id]);
  if (!homes.length) return null;
  return <section className={'discovery-section nearby-results visit-carousel' + (top ? ' is-top' : '')} aria-labelledby={titleId}>
    <RailHeading
      titleId={titleId}
      title={title}
      lead={<VisitLead say={say}/>}
      subtitle={say('Agende a visita online, com confirmação em até 24 horas.', 'Agenda tu visita en línea, con confirmación en un máximo de 24 horas.')}
      prevLabel={say('Anterior: ', 'Anterior: ') + title}
      nextLabel={say('Próximo: ', 'Siguiente: ') + title}
      position={position}
      onMove={move}
      nextDisabled={homes.length < 2}/>
    <div className="discovery-rail nearby-results-rail" ref={rail} onScroll={measure}>
      {homes.map(home => <HouseCard key={home.id} home={home} visitFirst search={search} pref={pref} contacted={receipts.some(receipt => receipt.propertyId === home.id)} saved={saved.includes(home.id)} onLike={onLike} onOpen={onOpen}/>)}
      {onSeeAll && <SeeAllCard backdrop={propertyPhoto(homes[homes.length - 1])} total={Math.max(total, homes.length)} place={place} onSeeAll={onSeeAll} say={say}/>}
    </div>
  </section>;
}

/** Bianca's one-line read of these listings. Bianca and the typing start (a beat of "thinking", then the words arrive) only once the lead is in the focus area of the screen, and only once; before that nothing shows. */
function VisitLead({say}) {
  const reduce = useReducedMotion();
  const box = useRef(null);
  const [phase, setPhase] = useState(reduce ? 'done' : 'idle');
  // Two effects on purpose: the observer only moves idle → thinking; a separate timer moves thinking → done, so the phase change never cancels its own timer.
  useEffect(() => {
    if (reduce || phase !== 'idle') return undefined;
    const node = box.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setPhase('done'); return undefined; }
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      setPhase('thinking');
    }, {threshold:1, rootMargin:'-15% 0px -25% 0px'});
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [reduce, phase]);
  useEffect(() => {
    if (phase !== 'thinking') return undefined;
    const timer = setTimeout(() => setPhase('done'), 900);
    return () => clearTimeout(timer);
  }, [phase]);
  const text = say('Imóveis que permitem agendar a visita online, com confirmação em até 24 horas.', 'Inmuebles que permiten agendar la visita en línea, con confirmación en hasta 24 horas.');
  return <div className="visit-lead" ref={box} role="status" aria-live="polite">
    <span className="visit-lead-sign" style={phase === 'idle' ? {visibility:'hidden'} : undefined}><MoraSignature working={phase === 'thinking'}/></span>
    <div className="visit-lead-text">
      {phase === 'done' ? <MoraWords text={text} animate={!reduce}/> : null}
      {phase === 'thinking' ? <MoraThinking text={say('Revisando os imóveis…', 'Revisando los inmuebles…')}/> : null}
    </div>
  </div>;
}

/** Last card of the rail: frosted glass over the last photo. It opens the results with only the visit-scheduling listings. */
function SeeAllCard({backdrop, total, place, onSeeAll, say}) {
  const count = new Intl.NumberFormat().format(total);
  const city = say('Cidade do México', 'Ciudad de México');
  const about = place
    ? say(`Imóveis em ${place} com agendamento de visita online: você escolhe o dia e o horário no anúncio e recebe a confirmação do anunciante em até 24 horas, sem sair de casa.`,
        `Inmuebles en ${place} con agendamiento de visita en línea: eliges el día y el horario en el anuncio y recibes la confirmación del anunciante en un máximo de 24 horas, sin desplazarte.`)
    : say('Imóveis com agendamento de visita online: você escolhe o dia e o horário no anúncio e recebe a confirmação do anunciante em até 24 horas, sem sair de casa.',
        'Inmuebles con agendamiento de visita en línea: eliges el día y el horario en el anuncio y recibes la confirmación del anunciante en un máximo de 24 horas, sin desplazarte.');
  return <article className="discovery-item visit-all-item">
    <button type="button" className="visit-all-card" onClick={onSeeAll} style={{'--visit-all-photo': `url("${backdrop}")`}}>
      <span className="visit-all-glass">
        <b className="visit-all-count">{count}</b>
        <span className="visit-all-copy">{place
          ? say(`Ver todos os imóveis com agendamento em ${place}`, `Ver todos los inmuebles con agendamiento en ${place}`)
          : say('Ver todos os imóveis com agendamento', 'Ver todos los inmuebles con agendamiento')}</span>
      </span>
    </button>
    <p className="discovery-seo visit-all-seo">{about}</p>
    <span className="discovery-meta visit-all-meta"><span className="discovery-meta-copy">
      <b title={`${place || city} · ${city}`}>{place ? `${place} · ${city}` : city}</b>
      <span className="discovery-facts">{say(`${count} imóveis com visita online`, `${count} inmuebles con visita en línea`)}</span>
    </span></span>
  </article>;
}
