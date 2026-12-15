import React, {useLayoutEffect, useRef, useState} from 'react';
import {IconButton} from './IconButton.jsx';
import {propertyPhoto} from './data';
import {useLanguage} from './i18n';
import {NotificationFeedback, notificationPhoto} from './Notifications.jsx';
import {FEED, isNotificationUnread, markNotificationRead, notificationTitles, useNotificationState} from './notificationsStore.js';

/** Simulated Notificaciones, in the card grid of Mensajes. Each card is one link; nothing is delivered. */
export function NotificationsPage({feedbackHome, feedbackSentAt, onOpenListing, onResults, onBack}) {
  const {language} = useLanguage();
  const say = (es, br) => language === 'pt-BR' ? br : es;
  const title = useRef(null);
  const store = useNotificationState();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  useLayoutEffect(() => { title.current?.focus({preventScroll:true}); }, []);
  const titles = notificationTitles(say);
  const unread = FEED.filter(item => isNotificationUnread(store, item.id)).length;
  const count = unread
    ? say(unread === 1 ? '1 sin leer' : `${unread} sin leer`, unread === 1 ? '1 não lida' : `${unread} não lidas`)
    : say('Todo al día', 'Tudo em dia');

  const readCount = FEED.length - unread;
  const filters = [['all', say('Todas', 'Todas'), FEED.length], ['unread', say('No leídas', 'Não lidas'), unread], ['read', say('Leídas', 'Lidas'), readCount]];
  const visible = FEED.filter(item => filter === 'all' || (filter === 'unread') === isNotificationUnread(store, item.id));

  function choose(item) {
    if (item.kind === 'feedback') {setFeedbackOpen(true); return;}
    markNotificationRead(item.id);
    onResults?.(item.kind, item.count);
  }

  return <article className="favorites-page messages-page notifications-page">
    <header className="favorites-header">
      <IconButton icon="back" className="compare-back" onClick={onBack} label={say('Volver a la búsqueda', 'Voltar à busca')}/>
      <div className="favorites-heading">
        <h1 ref={title} tabIndex={-1}>{say('Notificaciones', 'Notificações')}</h1>
        <p className="favorites-count">{count}</p>
      </div>
    </header>
    <div className="notif-filters" role="group" aria-label={say('Filtrar notificaciones', 'Filtrar notificações')}>
      {filters.map(([key, label, n]) => <button key={key} type="button" className="notif-filter" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}<span className="notif-filter-n">{n}</span></button>)}
    </div>
    {visible.length === 0 && <p className="notif-empty" role="status">{filter === 'unread' ? say('No tienes notificaciones sin leer.', 'Você não tem notificações não lidas.') : say('Aún no hay notificaciones leídas.', 'Ainda não há notificações lidas.')}</p>}
    <ul className="notif-rows">
      {visible.map(item => <li key={item.id}>
        <button type="button" className="notif-card" onClick={() => choose(item)} aria-haspopup={item.kind === 'feedback' ? 'dialog' : undefined}>
          <img className="notif-row-photo" src={propertyPhoto(notificationPhoto(item, feedbackHome))} alt="" loading="lazy"/>
          <span className="notif-row-body">
            <span className="notif-date">{isNotificationUnread(store, item.id) && <span className="notif-card-dot" role="img" aria-label={say('Sin leer', 'Não lida')}/>}{language === 'pt-BR' ? item.date[1] : item.date[0]}</span>
            <span className="notif-text">{titles[item.kind]}</span>
          </span>
        </button>
      </li>)}
    </ul>
    {feedbackOpen && <NotificationFeedback home={notificationPhoto(FEED[0], feedbackHome)} sentAt={feedbackSentAt} onOpen={onOpenListing} onClose={() => setFeedbackOpen(false)}/>}
  </article>;
}
