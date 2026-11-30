import {fairPriceScore} from './fairPrice.js';
import {homeCoordinates} from './mapLocations.js';
import {placesAround} from './pois.js';

/**
 * The suggested questions on the listing page and their answers. Each answer reads only what this listing and the
 * catalog hold: the price against similar listings (the illustrative market figures Mora's verdict uses), the nearest
 * metro station of the catalog in a straight line, and what the title says about pets. What is not known stays to confirm.
 */
export function priceAnswer(home, say) {
  const fair = fairPriceScore(home);
  if (!fair) return say('Ainda não há imóveis parecidos suficientes para comparar o preço deste.', 'Todavía no hay suficientes inmuebles parecidos para comparar el precio de este.');
  const {pct, area, band} = fair;
  const note = say(' É uma referência ilustrativa do protótipo.', ' Es una referencia ilustrativa del prototipo.');
  if (band === 'review') return say(`Está ${pct}% abaixo da mediana por m² de imóveis parecidos em ${area}. Um preço tão baixo merece revisão: confirme estado e documentos com a imobiliária.`, `Está ${pct}% por debajo de la mediana por m² de inmuebles parecidos en ${area}. Un precio tan bajo conviene revisarlo: confirma estado y documentos con la inmobiliaria.`) + note;
  if (band === 'below') return say(`Está ${pct}% abaixo da mediana por m² de imóveis parecidos em ${area}, então o preço parece bom para a zona.`, `Está ${pct}% por debajo de la mediana por m² de inmuebles parecidos en ${area}, así que el precio se ve bien para la zona.`) + note;
  if (band === 'fair') return say(`O preço está na faixa justa: fica a ${pct}% da mediana por m² de imóveis parecidos em ${area}.`, `El precio está en la banda justa: queda a ${pct}% de la mediana por m² de inmuebles parecidos en ${area}.`) + note;
  return say(`Está ${pct}% acima da mediana por m² de imóveis parecidos em ${area}. Veja se a área, o estado ou a localização justificam a diferença.`, `Está ${pct}% por encima de la mediana por m² de inmuebles parecidos en ${area}. Revisa si la superficie, el estado o la ubicación justifican la diferencia.`) + note;
}

export function metroAnswer(home, say) {
  const metro = placesAround(homeCoordinates(home), ['metro'], {radius:1500, limit:1, reach:3000})?.metro;
  const station = metro?.items?.[0] || metro?.closest;
  if (!station) return say('O catálogo não tem uma estação de metrô perto desta posição. Confirme o trajeto com a imobiliária.', 'El catálogo no tiene una estación de metro cerca de esta posición. Confirma el trayecto con la inmobiliaria.');
  return say(`A estação mais próxima do catálogo é ${station.name}, a cerca de ${station.minutes} min a pé em linha reta. É uma estimativa, não um trajeto.`, `La estación más cercana del catálogo es ${station.name}, a unos ${station.minutes} min a pie en línea recta. Es una estimación, no una ruta.`);
}

export function petsAnswer(home, say) {
  if (/\bmascotas?\b|pet\s*friendly|\bpets?\b/i.test(home?.title || '')) {
    return say('O título do anúncio menciona pets, mas as condições (porte, quantidade, caução) precisam ser confirmadas com a imobiliária.', 'El título del anuncio menciona mascotas, pero las condiciones (tamaño, cantidad, depósito) hay que confirmarlas con la inmobiliaria.');
  }
  return say('O anúncio não diz se aceita pets. Pergunte à imobiliária antes de agendar a visita.', 'El anuncio no dice si acepta mascotas. Pregúntalo a la inmobiliaria antes de agendar la visita.');
}

/** `question` is the pair [pt, es] the chips use; `answer` is already in the active language. */
export function listingQuestions(home, say) {
  return [
    {id:'price', question:['O preço está bom?', '¿El precio está bien?'], answer:priceAnswer(home, say)},
    {id:'metro', question:['Quanto tempo até o metrô?', '¿Cuánto tardo al metro?'], answer:metroAnswer(home, say)},
    {id:'pets', question:['Aceitam pets?', '¿Aceptan mascotas?'], answer:petsAnswer(home, say)},
  ];
}
