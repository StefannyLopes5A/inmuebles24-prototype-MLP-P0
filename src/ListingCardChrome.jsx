import React from 'react';
import {cardAgencyLogo} from './data';
import {advertiserFor} from './listingAdvertiser';
import {agencyServiceTooltip, agencyTopService} from './listingCardTags';

const SEAL_PATH = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z';

export function ListingTagList({tags}) {
  return tags.map(tag => <span className="discovery-tag" data-tag={tag.id} key={tag.id}>{tag.label}</span>);
}

export function ListingAgencyLogo({home, say, logoSrc, alt, imageClass = 'discovery-agency-logo'}) {
  const advertiser = advertiserFor(home);
  const src = logoSrc ?? cardAgencyLogo(home);
  const top = agencyTopService(advertiser.rating);
  const tip = agencyServiceTooltip(say);
  return <span className="discovery-agency-wrap">
    <img className={imageClass} src={src} alt={alt ?? (home.brokerLogo ? home.broker : advertiser.logo ? advertiser.name : '')} loading="lazy"/>
    {top && <span className="discovery-agency-seal" tabIndex={0} data-tooltip={tip} role="img" aria-label={tip}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d={SEAL_PATH} fill="currentColor"/></svg>
    </span>}
  </span>;
}

export function AgencyServiceSeal({advertiser, say, className = 'discovery-agency-seal is-host'}) {
  if (!agencyTopService(advertiser.rating)) return null;
  const tip = agencyServiceTooltip(say);
  return <span className={className} tabIndex={0} data-tooltip={tip} role="img" aria-label={tip}>
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d={SEAL_PATH} fill="currentColor"/></svg>
  </span>;
}

const MORA_MARK = '/assets/mini-listing/mora.svg';
const ARROW_DOWN = <svg width="8" height="9" viewBox="0 0 8 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 1v6.5M1 5l3 3 3-3"/></svg>;
export const TREND_UP = <svg width="14" height="9" viewBox="0 0 14 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 8l4-4 2.5 2.5L13 1M9.5 1H13v3.5"/></svg>;
const tipText = tip => tip.join('');

/** The price-drop (`drop`) or high-demand (`demand`) pill. The tooltip text also rides along for screen readers. */
export function HighlightPill({kind, copy}) {
  // The card opens its listing on click; a tap on the pill only shows the toast (the app listens for this event).
  const show = event => {
    event.preventDefault();
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent('listing-highlight', {detail:{text:tipText(copy.tip)}}));
  };
  return <span className={`discovery-pill is-${kind}`} data-kind={kind} onClick={show}>
    {kind === 'drop' ? ARROW_DOWN : TREND_UP}<span className="discovery-pill-label">{copy.label}</span>
    <span className="sr-only">. {tipText(copy.tip)}</span>
  </span>;
}

/** Mora's tooltip for a pill. It lives on the card, outside the photo, so it can overflow it. */
export function HighlightTip({kind, copy}) {
  const [before, bold, after] = copy.tip;
  return <span className="discovery-tip" data-kind={kind} aria-hidden="true">
    <img src={MORA_MARK} alt="" width="24" height="24"/>
    <span>{before}<b>{bold}</b>{after}</span>
  </span>;
}

/** Premier crown beside "Súper destacado" (Figma 13225:740849). */
export function CrownIcon() {
  return <svg className="discovery-crown" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7zm2.6 14h12.8v2H5.6v-2z"/></svg>;
}

/** Pill under the facts for listings whose advertiser takes visit bookings online (Figma 13225:740889). */
export function VisitScheduleTag({say}) {
  return <span className="discovery-visit-tag" data-tag="visit">
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3"/></svg>
    <span className="visit-tag-full" aria-hidden="true">{say('Agendamento de visita online', 'Agenda tu visita en línea')}<span className="discovery-separator">•</span>{say('24 horas', '24 horas')}</span>
    <span className="visit-tag-short" aria-hidden="true">{say('Agende sua visita', 'Agenda tu visita')}</span>
    <span className="sr-only">{say('Agendamento de visita online. Confirmação em até 24 horas.', 'Agenda tu visita en línea. Confirmación en un máximo de 24 horas.')}</span>
  </span>;
}

/** "Publicado há 21 dias", with "oportunidade de negociação" on some listings that have been up for over 90 days. */
export function ListingAgeTag({age, say}) {
  const when = age.over ? say('+ 90 dias', '+ 90 días') : say(`${age.days} dias`, `${age.days} días`);
  const text = `${say('Publicado há ', 'Publicado hace ')}${when}`;
  const deal = age.negotiable ? say('oportunidade de negociação', 'oportunidad de negociación') : '';
  return <span className="discovery-age" data-negotiable={age.negotiable || undefined}>
    {age.negotiable && <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>}
    <span>{text}{deal && <><span className="discovery-separator" aria-hidden="true">•</span>{deal}</>}</span>
  </span>;
}
