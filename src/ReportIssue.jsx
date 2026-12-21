import React, {useId, useState} from 'react';
import {AnimatePresence} from 'motion/react';
import {Icon} from './App';
import {ModalShell} from './ModalShell';

const FlagIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>;

function ReportDialog({home, say, onClose}) {
  const titleId = useId();
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const rent = home.mode === 'rent';
  const reasons = [
    ['gone', rent ? say('O imóvel já foi alugado ou reservado', 'El inmueble ya está alquilado o reservado') : say('O imóvel já foi vendido ou reservado', 'El inmueble ya está vendido o reservado')],
    ['contact', say('Não consigo entrar em contato', 'No me puedo contactar')],
    ['price', say('O preço ou os dados não conferem', 'El precio o los datos no coinciden')],
    ['other', say('Outros motivos', 'Otros motivos')],
  ];
  return <ModalShell labelledBy={titleId} panelClassName="report-panel" onClose={onClose}>{close => <>
    <header className="folder-panel-header">
      <span aria-hidden="true"/>
      <h2 id={titleId}>{say('Reportar um problema', 'Reportar un problema')}</h2>
      <button type="button" className="folder-icon-button" onClick={close} aria-label={say('Fechar', 'Cerrar')}><Icon name="close" size={16}/></button>
    </header>
    {sent
      ? <div className="folder-panel-body report-body">
        <p className="report-thanks">{say('Obrigado pelo aviso', 'Gracias por avisarnos')}</p>
        <p className="report-hint">{say('Vamos revisar este anúncio. Você não precisa fazer mais nada.', 'Vamos a revisar este aviso. No necesitas hacer nada más.')}</p>
        <button type="button" className="folder-primary is-wide" onClick={close} data-autofocus>{say('Fechar', 'Cerrar')}</button>
      </div>
      : <form className="folder-panel-body report-body" onSubmit={event => {event.preventDefault(); if (reason) setSent(true);}}>
        <fieldset className="report-options">
          <legend className="report-hint">{say('O que está acontecendo com este anúncio?', '¿Qué pasa con este aviso?')}</legend>
          {reasons.map(([id, label], index) => <label key={id} className="report-option">
            <input type="radio" name="report-reason" value={id} checked={reason === id} onChange={() => setReason(id)} data-autofocus={index === 0 || undefined}/>
            <span>{label}</span>
          </label>)}
        </fieldset>
        {reason === 'other' && <textarea className="report-text" rows={4} maxLength={500} value={details} onChange={event => setDetails(event.target.value)} aria-label={say('Descreva o problema', 'Describe el problema')} placeholder={say('Descreva o problema', 'Describe el problema')} data-autofocus/>}
        <button type="submit" className="folder-primary is-wide" disabled={!reason}>{say('Enviar', 'Enviar')}</button>
      </form>}
  </>}</ModalShell>;
}

/** The smallest way to report a listing: a quiet text button that opens a dialog with the reasons. Simulated, nothing leaves the page. */
export function ReportIssue({home, say}) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="pp-report" onClick={() => setOpen(true)}><FlagIcon/>{say('Reportar um problema', 'Reportar un problema')}</button>
    <AnimatePresence>{open && <ReportDialog key="report" home={home} say={say} onClose={() => setOpen(false)}/>}</AnimatePresence>
  </>;
}
