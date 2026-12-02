import React from 'react';
import {HouseCard} from './Home';
import {RailHeading, useRailScroll} from './DiscoveryRail.jsx';
import {useLanguage} from './i18n';

/**
 * Marketplace variation: every result with online visit scheduling, in one carousel above the results block.
 * The results block below keeps only the rest. Same carousel chrome as the nearby results.
 */
export function VisitCarousel({homes, saved, onLike, onOpen, receipts = [], search, pref = 'none'}) {
  const {language} = useLanguage();
  const say = (br, es) => language === 'pt-BR' ? br : es;
  const title = say('Imóveis com agendamento de visita', 'Inmuebles con agendamiento de visita');
  const {rail, position, measure, move} = useRailScroll([homes.length, homes[0]?.id]);
  if (!homes.length) return null;
  return <section className="discovery-section nearby-results visit-carousel" aria-labelledby="visit-carousel-title">
    <RailHeading
      titleId="visit-carousel-title"
      title={title}
      subtitle={say('Agende a visita online, com confirmação em até 24 horas.', 'Agenda tu visita en línea, con confirmación en un máximo de 24 horas.')}
      prevLabel={say('Anterior: ', 'Anterior: ') + title}
      nextLabel={say('Próximo: ', 'Siguiente: ') + title}
      position={position}
      onMove={move}
      nextDisabled={homes.length < 2}/>
    <div className="discovery-rail nearby-results-rail" ref={rail} onScroll={measure}>
      {homes.map(home => <HouseCard key={home.id} home={home} visitFirst search={search} pref={pref} contacted={receipts.some(receipt => receipt.propertyId === home.id)} saved={saved.includes(home.id)} onLike={onLike} onOpen={onOpen}/>)}
    </div>
  </section>;
}
