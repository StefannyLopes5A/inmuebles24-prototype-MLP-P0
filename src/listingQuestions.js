import {fairPriceScore} from './fairPrice.js';
import {homeCoordinates} from './mapLocations.js';
import {placesAround} from './pois.js';
import {listingFacts} from './listingStory.js';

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

export function schoolsAnswer(home, say) {
  const schools = placesAround(homeCoordinates(home), ['escola'], {radius:1000, limit:3, reach:3000})?.escola;
  const items = schools?.items || [];
  if (items.length) {
    const names = items.map(item => item.name).join(', ');
    return say(`O catálogo mostra ${items.length === 1 ? 'uma escola' : `${items.length} escolas`} a até 1 km em linha reta: ${names}. Confirme vagas e rotas com cada escola.`, `El catálogo muestra ${items.length === 1 ? 'una escuela' : `${items.length} escuelas`} a menos de 1 km en línea recta: ${names}. Confirma cupos y rutas con cada escuela.`);
  }
  if (schools?.closest) return say(`Não há escolas do catálogo a 1 km. A mais próxima é ${schools.closest.name}, a cerca de ${schools.closest.minutes} min a pé em linha reta.`, `No hay escuelas del catálogo a 1 km. La más cercana es ${schools.closest.name}, a unos ${schools.closest.minutes} min a pie en línea recta.`);
  return say('O catálogo não tem escolas perto desta posição. Confirme com a imobiliária.', 'El catálogo no tiene escuelas cerca de esta posición. Confírmalo con la inmobiliaria.');
}

export function sizeAnswer(home, say) {
  const {size, beds} = listingFacts(home);
  return say(`O anúncio mostra ${size} m² e ${beds} ${beds === 1 ? 'quarto' : 'quartos'}. Peça à imobiliária a metragem construída e a útil antes de visitar.`, `El anuncio muestra ${size} m² y ${beds} ${beds === 1 ? 'recámara' : 'recámaras'}. Pide a la inmobiliaria la superficie construida y la útil antes de visitar.`);
}

export function parkingAnswer(home, say) {
  const {parking} = listingFacts(home);
  return say(`O anúncio lista ${parking} ${parking === 1 ? 'vaga' : 'vagas'}. Confirme se é coberta e se está incluída no preço.`, `El anuncio lista ${parking} ${parking === 1 ? 'estacionamiento' : 'estacionamientos'}. Confirma si es techado y si está incluido en el precio.`);
}

export function mortgageAnswer(say) {
  return say('O anúncio não informa se aceita financiamento hipotecário. Pergunte à imobiliária quais bancos e condições são aceitos.', 'El anuncio no informa si acepta crédito hipotecario. Pregunta a la inmobiliaria qué bancos y condiciones acepta.');
}

export function propertyTaxAnswer(say) {
  return say('O valor do predial não aparece no anúncio: está por confirmar. Peça à imobiliária o comprovante mais recente.', 'El monto del predial no aparece en el anuncio: está por confirmar. Pide a la inmobiliaria el comprobante más reciente.');
}

/** `question` is the pair [pt, es] the chips use; `answer` is already in the active language. */
/** Four questions at most, in this order: predial, mortgage (sales only), size, metro, then the rest. */
const FIRST = ['tax', 'mortgage', 'size', 'metro'];
export function listingQuestions(home, say) {
  const all = [
    {id:'metro', question:['Quanto tempo até o metrô?', '¿Cuánto tardo al metro?'], answer:metroAnswer(home, say)},
    {id:'size', question:['Quantos m²?', '¿Cuántos m²?'], answer:sizeAnswer(home, say)},
    {id:'parking', question:['Tem vaga?', '¿Tiene estacionamiento?'], answer:parkingAnswer(home, say)},
    ...(home?.mode === 'rent' ? [] : [{id:'mortgage', question:['Aceita crédito?', '¿Acepta crédito?'], answer:mortgageAnswer(say)}]),
    {id:'tax', question:['Quanto é o predial?', '¿Cuánto es el predial?'], answer:propertyTaxAnswer(say)},
  ];
  const rank = item => FIRST.includes(item.id) ? FIRST.indexOf(item.id) : FIRST.length;
  return all.map((item, index) => ({item, index})).sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index).slice(0, 4).map(({item}) => item);
}
