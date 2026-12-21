import React, {useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useLanguage} from './i18n';
import {IconButton} from './IconButton.jsx';
import {HouseCard} from './Home';
import {savedCountLabel} from './favorites.js';
import {readListingNote, writeListingNote} from './listingNotes.js';
import './listing-port.css';

/** A flat list of saved listings with personal notes. No folders, comparison or sharing. */
export function FavoritesPage({homes, onLike, onOpen, receipts = [], search, onBack}) {
  const {language} = useLanguage();
  const say = (es, br) => language === 'pt-BR' ? br : es;
  const title = useRef(null);
  const [notes, setNotes] = useState(() => {
    const initial = {};
    for (const home of homes) initial[home.id] = readListingNote(home.id);
    return initial;
  });
  const [editingHome, setEditingHome] = useState(null);
  const [draft, setDraft] = useState('');

  useLayoutEffect(() => {title.current?.focus({preventScroll:true});}, []);

  const openNote = home => {
    const current = notes[home.id] ?? readListingNote(home.id);
    setEditingHome(home);
    setDraft(current);
  };

  const saveNote = text => {
    if (!editingHome) return;
    const clean = text.trim();
    writeListingNote(editingHome.id, clean);
    setNotes(prev => ({...prev, [editingHome.id]: clean}));
    setEditingHome(null);
  };

  return <article className="favorites-page">
    <header className="favorites-header">
      <IconButton icon="back" className="compare-back" onClick={onBack} label={say('Volver a la búsqueda', 'Voltar à busca')}/>
      <div className="favorites-heading">
        <h1 ref={title} tabIndex={-1}>{say('Favoritos', 'Favoritos')}</h1>
        {homes.length > 0 && <p className="favorites-count">{savedCountLabel(homes.length, language)}</p>}
      </div>
    </header>
    {homes.length ? <ul className="favorites-list">
      {homes.map(home => {
        const note = notes[home.id] ?? readListingNote(home.id);
        return <li key={home.id} className="favorites-item">
          <HouseCard home={home} search={search} saved onLike={onLike} onOpen={onOpen} contacted={receipts.some(receipt => receipt.propertyId === home.id)}/>
          <div className="fav-note-box">
            <p className={`fav-note-text${note ? '' : ' is-empty'}`}>{note || say('Sin notas', 'Sem notas')}</p>
            <button type="button" className="fav-note-action" onClick={() => openNote(home)}>
              {note ? say('Editar', 'Editar') : say('Agregar nota', 'Adicionar nota')}
            </button>
          </div>
        </li>;
      })}
    </ul> : <div className="favorites-empty">
      <h2>{say('Aún no tienes favoritos', 'Você ainda não tem favoritos')}</h2>
      <p>{say('Toca el corazón de un inmueble para guardarlo aquí.', 'Toque no coração de um imóvel para salvá-lo aqui.')}</p>
    </div>}
    {editingHome && typeof document !== 'undefined' && createPortal(
      <div className="pp-note-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) setEditingHome(null); }}>
        <div className="pp-note-dialog" role="dialog" aria-modal="true" aria-labelledby="fav-note-title">
          <div className="pp-note-head">
            <h2 id="fav-note-title">{say('Nota sobre este inmueble', 'Nota sobre este imóvel')}</h2>
            <button type="button" className="pp-note-close" aria-label={say('Cerrar', 'Fechar')} onClick={() => setEditingHome(null)}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
          </div>
          <textarea
            className="pp-note-input"
            rows={4}
            maxLength={250}
            autoFocus
            value={draft}
            onChange={event => setDraft(event.target.value)}
            placeholder={say('Ej.: confirmar luz natural, cuota de mantenimiento o horario de visita…', 'Ex.: confirmar incidência de sol, valor do condomínio ou horário da visita…')}
          />
          <p className="pp-note-counter">{draft.length}/250 {say('caracteres', 'caracteres')}</p>
          <div className="pp-note-actions">
            <button type="button" className="pp-note-clean" disabled={!draft} onClick={() => setDraft('')}>
              {say('Limpiar', 'Limpar')}
            </button>
            <button type="button" className="pp-note-save" onClick={() => saveNote(draft)}>
              {say('Guardar', 'Salvar')}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}
  </article>;
}
