import React, {useState} from 'react';

const icon = path => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{path}</svg>;

/** What a person can like about the listing. Pairs are [pt, es]; the icon is drawn inline. */
export const LIKES = [
  {id:'balcony', label:['Varanda', 'Balcón'], icon:icon(<path d="M3 10 12 4l9 6M5 10v9M19 10v9M9 12v7M15 12v7M3 19h18"/>)},
  {id:'light', label:['Luz natural', 'Luz natural'], icon:icon(<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></>)},
  {id:'location', label:['Localização', 'Ubicación'], icon:icon(<><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></>)},
  {id:'price', label:['Preço', 'Precio'], icon:icon(<><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.3"/></>)},
];

/** What a person can dislike about the listing, in the second row. */
export const DISLIKES = [
  {id:'dark-bath', label:['Banheiro sem janela', 'Baño sin ventana'], icon:icon(<path d="M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-2ZM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"/>)},
  {id:'ground-floor', label:['Térreo', 'Planta baja'], icon:icon(<><rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7h2m2 0h2M9 11h2m2 0h2M10 21v-4h4v4"/></>)},
  {id:'price-size', label:['Caro para o tamanho', 'Caro para el tamaño'], icon:icon(<path d="M4 8c3-3 5-3 8 0s5 3 8 0M4 16c3-3 5-3 8 0s5 3 8 0"/>)},
  {id:'far-metro', label:['Longe do metrô', 'Lejos del metro'], icon:icon(<><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 14h.01M15 14h.01M8 21l2-4m6 4-2-4"/></>)},
];

const THUMB_UP = icon(<path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3Zm0 0 4-8a2 2 0 0 1 2 2v4h5.3a2 2 0 0 1 2 2.3l-1.1 6.2A2 2 0 0 1 17.2 20H7"/>);
const THUMB_DOWN = icon(<path d="M17 13V4h3a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-3Zm0 0-4 8a2 2 0 0 1-2-2v-4H5.7a2 2 0 0 1-2-2.3l1.1-6.2A2 2 0 0 1 6.8 4H17"/>);

/**
 * "What did you think of this listing?" at the end of the listing page, before the similar ones. The person marks what
 * they liked and what they did not: a marked chip swaps its icon for a thumb (up for "Me gustó", down for "No me gustó").
 * The marks stay in this page's state; the prototype sends and stores nothing.
 */
function Row({id, label, items, marked, onToggle, thumb, say, reveal = false}) {
  return <div className={'lfeed-row'+(reveal ? ' is-revealed' : '')}>
    <span className="lfeed-label" id={id}>{label}</span>
    <div className="lfeed-chips" role="group" aria-labelledby={id}>
      {items.map(item => <button key={item.id} type="button" className="lfeed-chip" aria-pressed={marked.includes(item.id)} onClick={() => onToggle(item.id)}>{marked.includes(item.id) ? thumb : item.icon}{say(...item.label)}</button>)}
    </div>
  </div>;
}

export function ListingFeedback({say}) {
  const [liked, setLiked] = useState([]);
  const [disliked, setDisliked] = useState([]);
  // "No me gustó" appears after the first thing the person liked and then stays.
  const [asked, setAsked] = useState(false);
  const flip = setter => id => setter(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const toggleLiked = id => { setAsked(true); flip(setLiked)(id); };
  return <div className="lfeed" role="group" aria-labelledby="lfeed-title">
    <img className="lfeed-mark" src="/assets/mora-entry/ai-assistant.svg" alt="" width="36" height="36"/>
    <div className="lfeed-body">
      <h2 className="lfeed-title" id="lfeed-title">{say('O que achou deste imóvel?', '¿Qué te pareció este inmueble?')}</h2>
      <Row id="lfeed-liked" label={say('Gostei', 'Me gustó')} items={LIKES} marked={liked} onToggle={toggleLiked} thumb={THUMB_UP} say={say}/>
      {asked && <Row id="lfeed-disliked" label={say('Não gostei', 'No me gustó')} items={DISLIKES} marked={disliked} onToggle={flip(setDisliked)} thumb={THUMB_DOWN} say={say} reveal/>}
      <p className="lfeed-note" role="status">{liked.length || disliked.length ? say('Obrigada! No protótipo, sua resposta fica só nesta página: nada é enviado.', '¡Gracias! En el prototipo tu respuesta se queda en esta página: no se envía nada.') : ''}</p>
    </div>
  </div>;
}
