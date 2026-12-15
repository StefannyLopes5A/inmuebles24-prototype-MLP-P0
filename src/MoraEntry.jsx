import React, {useEffect, useState} from 'react';
import {useReducedMotion} from 'motion/react';
import {MoraSignature, MoraThinking, MoraWords} from './MoraVoice.jsx';

/**
 * The entry point to Mora (Bianca) from the portal, as in the Figma "Rediseño del listado 2025" card: the Mora mark, a
 * two-line title and two pill buttons, "En la app" and "En WhatsApp". There is no live question: the conversation
 * continues in the app or on WhatsApp. Both shortcuts are simulated; nothing opens and nothing is sent.
 */
/** Each word is its own span so the title can arrive word by word, as the sentence does on the home. */
function words(line, offset) {
  const list = line.split(/\s+/).filter(Boolean);
  // On phones the first sentence breaks after "sobre" ("…dudas sobre / tu búsqueda?"); the break is hidden on wide screens.
  return list.map((word, index) => <React.Fragment key={index}>{index > 0 && (/^sobre$/i.test(list[index - 1]) && offset === 0 ? <br className="me-br"/> : ' ')}<span className="me-word" style={{'--me-i': offset + index}}>{word}</span></React.Fragment>);
}

/** Short on purpose: the line is a beat of "thinking" before Bianca types the answer in word by word. */
const THINK_MS = 900;

const AI_MARK = <img className="me-ai" src="/assets/mora-entry/ai-assistant-mark.svg" alt="" width="20" height="20"/>;

function Answer({text, say, bare = false}) {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(!!reduce);
  useEffect(() => {
    if (reduce) return undefined;
    const timer = setTimeout(() => setReady(true), THINK_MS);
    return () => clearTimeout(timer);
  }, [reduce]);
  return <div className="me-answer" role="status" aria-live="polite">
    {!bare && <MoraSignature working={!ready}/>}
    {ready ? <MoraWords text={text} animate={!reduce}/> : <MoraThinking text={say('Revisando o anúncio…', 'Revisando el anuncio…')}/>}
  </div>;
}

export function MoraEntry({id, title, questions = [], qa = [], say, className = '', onClose, variant = 'default'}) {
  const [asked, setAsked] = useState(null);
  const [run, setRun] = useState(0);
  const answered = qa.length ? qa.find(item => asked && item.question === asked) : null;
  const chips = qa.length ? qa.map(item => item.question) : questions;
  const [channel, setChannel] = useState(false);
  // Card variant: each question tapped leaves its answer card in a stack (oldest first) and leaves the chip row.
  const [stack, setStack] = useState([]);
  const stacked = qa.filter(item => stack.includes(item.question));
  const subtitle = say('Continue a conversa com a Bianca no WhatsApp.', 'Sigue la conversación con Bianca en WhatsApp.');
  const where = channel === 'app' ? say('o app', 'la app') : say('o WhatsApp', 'WhatsApp');
  const pick = item => { setAsked(asked === item ? null : item); setRun(count => count + 1); };
  const note = <p className="me-note" role="status">{channel
    ? `${asked ? say(`Sua pergunta: “${say(...asked)}”. `, `Tu pregunta: “${say(...asked)}”. `) : ''}${say(`Atalho simulado: no protótipo a conversa não abre ${where} e nada é enviado.`, `Atajo simulado: en el prototipo la conversación no abre ${where} y no se envía nada.`)}`
    : ''}</p>;
  // Listing page (Figma 13239:742055), without the side mark: the title and the question chips above; below a rule, the line that
  // continues with Mora and the two shortcuts. Same simulated behavior: nothing opens and nothing is sent.
  if (variant === 'card') return <div className={`me me-card ${className}`.trim()}>
    <div className="me-main">
      <div className="me-top">
        <h2 className="me-title" id={id} style={{'--me-n': title.split(/\s+/).filter(Boolean).length}}>{AI_MARK}<span>{words(title, 0)}</span></h2>
        {stacked.length > 0 && <div className="me-stack">
          {stacked.map(item => <div key={item.id} className="me-qa">
            <p className="me-qa-q">{say(...item.question)}</p>
            <Answer text={item.answer} say={say} bare/>
          </div>)}
        </div>}
        {chips.some(item => !stack.includes(item)) && <div className="me-chips" role="group" aria-labelledby={id}>
          {chips.filter(item => !stack.includes(item)).map(item => <button key={item[1]} type="button" className="me-chip" onClick={() => { setStack(list => [...list, item]); setAsked(item); }}>{say(...item)}</button>)}
        </div>}
      </div>
      <div className="me-foot">
        <p className="me-more">{say('Quer saber mais? Fale com a Bianca.', '¿Quieres saber más? Habla con Bianca.')}</p>
        <div className="me-actions">
          <button type="button" className="me-button me-whatsapp" onClick={() => setChannel('whatsapp')}><img src="/assets/mora-entry/whatsapp.svg" alt="" width="20" height="20"/>WhatsApp</button>
        </div>
      </div>
      {note}
    </div>
  </div>;
  return <div className={`me ${onClose ? 'is-closable ' : ''}${className}`.trim()}>
    <span className="me-mark"><img src="/assets/mora-entry/ai-assistant.svg" alt="" width="54" height="54"/></span>
    <div className="me-body">
      <h2 className="me-title" id={id} style={{'--me-n': `${title} ${subtitle}`.split(/\s+/).filter(Boolean).length}}>{[title, subtitle].map((line, row, lines) => <span key={row}>{words(line, lines.slice(0, row).join(' ').split(/\s+/).filter(Boolean).length)}</span>)}</h2>
      <div className="me-actions">
        <button type="button" className="me-button me-whatsapp" onClick={() => setChannel('whatsapp')}><img src="/assets/mora-entry/whatsapp.svg" alt="" width="20" height="20"/>WhatsApp</button>
      </div>
      {chips.length > 0 && <div className="me-chips" role="group" aria-labelledby={id}>
        {chips.map(item => <button key={item[1]} type="button" className="me-chip" aria-pressed={asked === item} onClick={() => pick(item)}>{say(...item)}</button>)}
      </div>}
      {answered && <Answer key={`${answered.id}-${run}`} text={answered.answer} say={say}/>}
      {note}
    </div>
    {onClose && <button type="button" className="me-close" aria-label={say('Fechar', 'Cerrar')} onClick={onClose}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>}
  </div>;
}
