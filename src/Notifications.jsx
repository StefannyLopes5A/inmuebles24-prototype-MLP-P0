import React, {useEffect, useId, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {Icon} from './App';
import {homes, propertyPhoto} from './data';
import {ContactFeedbackModal, shortDate, useFeedbackState} from './MessagesPage.jsx';
import {useLanguage} from './i18n';
import {EASE_OUT, useMediaQuery} from './favoriteMotion';
import {FEED, isNotificationUnread, markNotificationRead, notificationTitles, updateNotifications, useNotificationState} from './notificationsStore.js';

/**
 * Simulated notification center. The bell opens a popover (a full page on phones); the account menu opens the page.
 * Each notification is one link: the follow-up opens the contact feedback dialog, the others open the results.
 */
export const notificationPhoto = (item, feedbackHome) => item.kind === 'feedback' && feedbackHome ? feedbackHome : homes[item.photo % homes.length];

/** The follow-up dialog, shared by the bell and the page; its answers are kept in the notification store. */
export function NotificationFeedback({home, sentAt, onOpen, onClose}) {
  const {money, language} = useLanguage();
  const say = (es, br) => language === 'pt-BR' ? br : es;
  const titleId = useId();
  const store = useNotificationState();
  const [feedback, change] = useFeedbackState(store.feedback);
  useEffect(() => {updateNotifications({feedback});}, [feedback]);
  return <ContactFeedbackModal home={home} titleId={titleId} feedback={feedback} onChange={change} onClose={onClose} onOpen={onOpen} money={money} say={say}
    sentLabel={say(`Contacto enviado el ${sentAt ? shortDate(sentAt) : '10/12/26'}`, `Contato enviado em ${sentAt ? shortDate(sentAt) : '10/12/26'}`)}/>;
}

export function Notifications({onResults, feedbackHome, feedbackSentAt, onOpenListing}) {
  const {language} = useLanguage();
  const pt = language === 'pt-BR';
  const say = (es, br) => pt ? br : es;
  const reduce = useReducedMotion();
  const phone = useMediaQuery('(max-width: 700px)');
  const panelId = useId();
  const titleId = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const [open, setOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const store = useNotificationState();
  const home = feedbackHome || homes[0];
  const unread = FEED.filter(item => isNotificationUnread(store, item.id)).length;
  const close = (refocus = true) => {setOpen(false); if (refocus) trigger.current?.focus();};
  const titles = notificationTitles(say);

  useEffect(() => {
    if (!open) return undefined;
    const outside = event => {if (!phone && !root.current?.contains(event.target)) setOpen(false);};
    const key = event => {if (event.key === 'Escape' && !feedbackOpen) {event.stopPropagation(); close();}};
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key);};
  }, [open, phone, feedbackOpen]);

  // A full page owns the screen: keep the page behind it from scrolling.
  useEffect(() => {
    if (!open || !phone) return undefined;
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {document.documentElement.style.overflow = before;};
  }, [open, phone]);

  function choose(item) {
    if (item.kind === 'feedback') {setFeedbackOpen(true); close(false); return;}
    markNotificationRead(item.id);
    close(false);
    onResults?.(item.kind, item.count);
  }

  const hidden = phone ? {opacity:0, transform:'translateY(12px)'} : reduce ? {opacity:0} : {opacity:0, transform:'translateY(-6px) scale(0.98)'};
  const shown = phone ? {opacity:1, transform:'translateY(0px)'} : {opacity:1, transform:'translateY(0px) scale(1)'};

  const panel = <motion.div id={panelId} role="dialog" aria-modal={phone || undefined} aria-labelledby={titleId} className={'notif-panel' + (phone ? ' is-page' : '')}
    initial={reduce ? {opacity:0} : hidden} animate={shown} exit={reduce ? {opacity:0} : hidden} transition={{duration:reduce ? 0.15 : 0.2, ease:EASE_OUT}}>
    <div className="notif-head">
      {phone && <button type="button" className="notif-back" onClick={() => close()} aria-label={say('Cerrar notificaciones', 'Fechar notificações')} autoFocus><Icon name="close" size={20}/></button>}
      <h2 id={titleId} className="notif-title">{say('Notificaciones', 'Notificações')}</h2>
    </div>
    <ul className="notif-list">
      {FEED.map(item => <li key={item.id}>
        <button type="button" className="notif-item" onClick={() => choose(item)} aria-haspopup={item.kind === 'feedback' ? 'dialog' : undefined}>
          <img className="notif-photo" src={propertyPhoto(notificationPhoto(item, home))} alt="" width="160" height="112" loading="lazy"/>
          <span className="notif-body">
            <span className="notif-date">{pt ? item.date[1] : item.date[0]}</span>
            <span className="notif-text">{titles[item.kind]}</span>
          </span>
          {isNotificationUnread(store, item.id) && <span className="notif-unread" role="img" aria-label={say('Sin leer', 'Não lida')}/>}
        </button>
      </li>)}
    </ul>
  </motion.div>;

  return <div className="notif-root" ref={root}>
    <button ref={trigger} type="button" className="notif-button" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined}
      aria-label={unread ? say(`Notificaciones: ${unread} sin leer`, `Notificações: ${unread} não lidas`) : say('Notificaciones', 'Notificações')}
      onClick={() => setOpen(value => !value)}>
      <Icon name="bell" size={22}/>
      {unread > 0 && <span className="notif-dot" aria-hidden="true"/>}
    </button>
    {phone ? createPortal(<AnimatePresence>{open && panel}</AnimatePresence>, document.body) : <AnimatePresence>{open && panel}</AnimatePresence>}
    {feedbackOpen && <NotificationFeedback home={home} sentAt={feedbackSentAt} onOpen={onOpenListing} onClose={() => {setFeedbackOpen(false); trigger.current?.focus();}}/>}
  </div>;
}
