import React from 'react';
import {fairPriceScore} from './fairPrice.js';

const BAND = {
  review:['Muito abaixo do mercado', 'Muy por debajo del mercado'],
  below:['Abaixo do mercado', 'Por debajo del mercado'],
  fair:['Preço justo', 'Precio justo'],
  above:['Acima do mercado', 'Por encima del mercado'],
};

const RULER = [[0, [63, 154, 85]], [33, [159, 203, 165]], [66, [251, 183, 64]], [100, [192, 67, 42]]];
/** Color of the ruler at `position` (0-100): green below market, through yellow, to red above. */
export function rulerColor(position) {
  const at = Math.max(0, Math.min(100, position));
  const upper = RULER.findIndex(([stop]) => at <= stop);
  const [fromStop, from] = RULER[Math.max(0, upper - 1)], [toStop, to] = RULER[Math.max(1, upper)];
  const t = toStop === fromStop ? 0 : (at - fromStop) / (toStop - fromStop);
  return `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * t)).join(',')})`;
}

/** The score behind the price pill: a rule from "por debajo" to "por encima" with a marker where this listing sits. */
export function FairPriceScore({home, money, currency, say}) {
  const fair = fairPriceScore(home);
  if (!fair) return null;
  const pt = say('pt', 'es') === 'pt';
  const label = BAND[fair.band][pt ? 0 : 1];
  const side = fair.delta >= 0 ? say('acima', 'arriba') : say('abaixo', 'abajo');
  const detail = fair.band === 'fair'
    ? say(`O m² está em linha com ${fair.comparables} parecidos em ${fair.area}.`, `El m² está en línea con ${fair.comparables} parecidos en ${fair.area}.`)
    : say(`O m² está ${fair.pct}% ${side} da mediana de ${fair.comparables} parecidos em ${fair.area}.`, `El m² está ${fair.pct}% ${side} de la mediana de ${fair.comparables} parecidos en ${fair.area}.`);
  const detailNode = fair.band === 'fair' ? detail : detail.split(`${fair.pct}%`).flatMap((part, index) => index ? [<strong key="pct" className="pp-fair-pct">{fair.pct}%</strong>, part] : [part]);
  const unit = value => `${money(value)} ${currency}/m²`;
  const summary = say(`Pontuação de preço justo ${fair.score} de 100: ${label}. ${detail}`, `Puntaje de precio justo ${fair.score} de 100: ${label}. ${detail}`);
  return <div className="pp-fair" data-band={fair.band} style={{'--fair-color':rulerColor(fair.position)}}>
    <div className="pp-fair-head">
      <strong className="pp-fair-score">{fair.score}<small>/100</small></strong>
      <div className="pp-fair-copy"><b>{label}</b><span>{detailNode}</span></div>
    </div>
    <div className="pp-fair-rule" role="img" aria-label={summary}>
      <div className="pp-fair-track" aria-hidden="true"><i/><i/><i/></div>
      <span className="pp-fair-marker" style={{'--x':`${fair.position}%`}} aria-hidden="true"/>
      <em className="pp-fair-value" data-edge={fair.position < 25 ? 'start' : fair.position > 75 ? 'end' : undefined} style={{'--x':`${fair.position}%`}} aria-hidden="true">{unit(fair.ppm2)}</em>
      <span className="pp-fair-median" aria-hidden="true"/>
    </div>
    <div className="pp-fair-scale" aria-hidden="true">
      <span>{say('Abaixo', 'Por debajo')}</span>
      <span>{say('Mediana', 'Mediana')} {unit(fair.median)}</span>
      <span>{say('Acima', 'Por encima')}</span>
    </div>
  </div>;
}
