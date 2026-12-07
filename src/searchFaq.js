import {marketAnswer, marketQuestion, MARKET_TOPICS} from './marketAnswers.js';
import {normalizeSearch} from './journey.js';
import {regionArea} from './priceInsights.js';

/**
 * Five questions for the results FAQ, the fifth only on wide screens (Figma 12908:21304). Notary, guarantee and credit reuse Mora's market answers
 * on this search's budget. The last two are general doubts about the decision, with no figures.
 */
export function searchFaq(search, language = 'es-MX') {
  const area = regionArea(search);
  if (!area) return null;
  const current = normalizeSearch(search);
  const mode = current.mode === 'rent' ? 'rent' : 'buy';
  const items = MARKET_TOPICS.map(topic => {
    const answer = marketAnswer(topic, {mode, price: current.budget, language});
    return {id: topic, question: cardQuestion(topic, mode, language), teaser: answer.headline, answer: answer.detail, note: answer.note};
  });
  items.push(...generalQuestions(mode, language));
  return {area, mode, items};
}

/** Card questions run two lines like the others, so notary and credit get a longer form than the chips (marketQuestion). */
function cardQuestion(topic, mode, language) {
  const pt = language === 'pt-BR';
  if (topic === 'guarantee') return guaranteeQuestion(mode, language);
  if (topic === 'notary') return pt ? 'Quanto cobra o cartório para escriturar?' : '¿Cuánto cobra el notario por escriturar?';
  if (topic === 'credit') return pt ? 'Posso comprar com financiamento imobiliário?' : '¿Puedo comprar con crédito hipotecario?';
  return marketQuestion(topic, language);
}

/** Longer than the chip's "¿Qué garantía piden?" so the card's question runs two lines like the others. */
function guaranteeQuestion(mode, language) {
  const pt = language === 'pt-BR';
  if (mode === 'rent') return pt ? 'Que garantia pedem para alugar?' : '¿Qué garantía piden para rentar?';
  return pt ? 'Que garantia pedem para comprar?' : '¿Qué garantía piden para comprar?';
}

/** General doubts, with no numbers: how to read a price and what to check before committing. */
function generalQuestions(mode, language) {
  const pt = language === 'pt-BR', say = (br, es) => pt ? br : es, buy = mode !== 'rent';
  const note = say('Orientação geral · confirme com a imobiliária', 'Orientación general · confirma con la inmobiliaria');
  return [{
    id: 'price',
    question: say('Como saber se o preço é justo?', '¿Cómo sé si el precio es justo?'),
    teaser: null, note,
    answer: say(
      'Compare com imóveis parecidos da mesma colônia: tamanho, andar, idade do prédio e estado. O preço por metro quadrado ajuda, mas não conta tudo. Um preço muito abaixo dos demais merece uma pergunta.',
      'Compáralo con inmuebles parecidos de la misma colonia: tamaño, piso, antigüedad del edificio y estado. El precio por metro cuadrado ayuda, pero no lo dice todo. Un precio muy por debajo de los demás merece una pregunta.'),
  }, {
    id: 'checklist',
    question: buy ? say('O que conferir antes de fazer uma oferta?', '¿Qué reviso antes de hacer una oferta?') : say('O que conferir antes de assinar o contrato?', '¿Qué reviso antes de firmar el contrato?'),
    teaser: null, note,
    answer: buy ? say(
      'Visite mais de uma vez, em horários diferentes. Peça a escritura, a situação do predial e se o imóvel está livre de gravames. Pergunte pelas manutenções do prédio e o que fica incluído na venda.',
      'Visítalo más de una vez, en horarios distintos. Pide la escritura, el predial al corriente y la constancia de libertad de gravamen. Pregunta por el mantenimiento del edificio y qué se incluye en la venta.') : say(
      'Visite em horários diferentes e confira o estado de tudo. Leia quem paga o quê, o prazo, o reajuste e a multa por sair antes. Peça o inventário por escrito e guarde as fotos da entrega.',
      'Visítalo en horarios distintos y revisa el estado de todo. Lee quién paga qué, el plazo, el aumento y la penalización por salir antes. Pide el inventario por escrito y guarda las fotos de la entrega.'),
  }];
}
