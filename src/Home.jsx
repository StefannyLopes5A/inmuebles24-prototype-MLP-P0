import React, {useEffect, useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AccountMenu,AccountList,AccountLogout} from './Account';
import {FavoriteHeart} from './FavoriteHeart';
import {listingPrice,areaLabel, propertyPhoto, inspirationCollections, homes} from './data';
import {demoRecentIdeaCards, ideaCardsFromHistory, ideaSuggestionCards} from './searchHistory.js';
import {advertiserFor} from './listingAdvertiser';
import {listingDetails} from './listingPresentation';
import {Icon} from './App';
import {HomeSearch} from './HomeSearch.jsx';
import {NeighborhoodRail} from './NeighborhoodRail.jsx';
import {HomePopularCities} from './HomePopularCities.jsx';
import {HomeBlog} from './HomeBlog.jsx';
import {HomeSupport} from './HomeSupport.jsx';
import {Notifications} from './Notifications.jsx';
import {HomeCityGuide} from './HomeCityGuide.jsx';
import {HomeBrokers} from './HomeBrokers.jsx';
import {HomeInternalLinks} from './HomeInternalLinks.jsx';
import {RailHeading, useRailScroll} from './DiscoveryRail.jsx';
import {hasChosenLocation} from './homeSearchModel.js';
import {areas} from './data';
import {DEMO_MXN_PER_USD} from './i18n';
import {describeHomeQuery} from './searchCriteria.js';
import {headerMenus, padMenuColumns} from './headerMenuData.js';
import {useLanguage,roomCount,bathCount} from './i18n';
import {installHomeMotion} from './homeMotion.js';
import {PropertyPreview, previewPhotoProps, usePropertyPreview} from './ideaPreview.jsx';
import {useHoverIntent} from './listingPreload';
import {listingCardTags} from './listingCardTags';
import {HighlightPill, HighlightTip, ListingAgencyLogo, ListingTagList} from './ListingCardChrome';
import {highlightCopy, listingAge, listingHighlights, listingSeo} from './listingHighlights.js';
import {useIsNewArrival} from './newArrivals.js';
import {allowsVisitScheduling, propertyTypeLabel} from './listingServices.js';
import {isReturningVisitor} from './seekerVisit.js';
import {markViewed, wasViewed} from './viewedListings.js';

const asset = name => `/assets/figma-home/${name}`;

/** Page offset where the second row of result cards ends; beyond it the header stays away and only the filter bar is sticky. */
function resultsHeaderGate(){
  const items=[...document.querySelectorAll('.flow-listings>.flow-grid:first-child .flow-result-item')];
  if(!items.length)return Infinity;
  const tops=[...new Set(items.map(item=>Math.round(item.getBoundingClientRect().top+window.scrollY)))].sort((a,b)=>a-b);
  const secondTop=tops[Math.min(1,tops.length-1)];
  const row=items.find(item=>Math.round(item.getBoundingClientRect().top+window.scrollY)===secondTop);
  return secondTop+(row?row.offsetHeight:0);
}

export function HomeHeader({onHome,onAction,onLogin,onAccount,onNotification,feedbackHome,feedbackSentAt,onOpenListing,signedIn=false,name='',inert=false,results=false}) {
  const [currencyInfo,setCurrencyInfo]=useState(false);
  const [openMenu,setOpenMenu]=useState(null);
  const [mobileOpen,setMobileOpen]=useState(false);
  const [mobileSection,setMobileSection]=useState(null);
  const [headerHidden,setHeaderHidden]=useState(false);
  const currencyControl=useRef(null);
  const headerRef=useRef(null);
  const closeMenuTimer=useRef(null);
  const lastScrollY=useRef(typeof window!=='undefined'?window.scrollY:0);
  const panelId=useId();
  const {t,currency,setCurrency}=useLanguage();
  const activeMenu=headerMenus.find(menu=>menu.id===openMenu) || null;

  useEffect(()=>()=>{clearTimeout(closeMenuTimer.current)},[]);

  useEffect(()=>{
    lastScrollY.current=window.scrollY;
    const onScroll=()=>{
      const y=window.scrollY;
      const delta=y-lastScrollY.current;
      // The listing panel scrolls the page to fit itself; the header keeps whatever state it had.
      if(document.documentElement.dataset.listingPanel!=null){
        lastScrollY.current=y;
        return;
      }
      // Results page: past the second row of cards only the filter bar stays; the header does not come back on a scroll up.
      if(results&&y>resultsHeaderGate()){
        setHeaderHidden(true);
        setOpenMenu(null);
        lastScrollY.current=y;
        return;
      }
      if(y<=8){
        setHeaderHidden(false);
      }else if(delta>6){
        setHeaderHidden(true);
        setOpenMenu(null);
        setMobileOpen(false);
        setCurrencyInfo(false);
      }else if(delta<-2){
        setHeaderHidden(false);
      }
      lastScrollY.current=y;
    };
    window.addEventListener('scroll',onScroll,{passive:true});
    return()=>window.removeEventListener('scroll',onScroll);
  },[results]);

  useEffect(()=>{
    if(!currencyInfo)return;
    const close=e=>{if(e.type==='keydown'&&e.key==='Escape'){setCurrencyInfo(false);currencyControl.current?.querySelector('button')?.focus();}else if(e.type!=='keydown'&&!currencyControl.current?.contains(e.target))setCurrencyInfo(false)};
    document.addEventListener('pointerdown',close);document.addEventListener('focusin',close);document.addEventListener('keydown',close);
    return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('focusin',close);document.removeEventListener('keydown',close)};
  },[currencyInfo]);

  useEffect(()=>{
    if(!signedIn)setMobileOpen(false);
  },[signedIn]);

  useEffect(()=>{
    if(!mobileOpen)return;
    const close=e=>{if(e.key==='Escape'){setMobileOpen(false);headerRef.current?.querySelector('.header-burger')?.focus();}};
    document.addEventListener('keydown',close);
    const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.removeEventListener('keydown',close);document.body.style.overflow=overflow};
  },[mobileOpen]);

  useEffect(()=>{
    if(!openMenu)return;
    const close=e=>{
      if(e.type==='keydown'&&e.key==='Escape'){
        setOpenMenu(null);
        headerRef.current?.querySelector(`[data-menu-trigger="${openMenu}"]`)?.focus();
        return;
      }
      if(e.type!=='keydown'&&headerRef.current&&!headerRef.current.contains(e.target))setOpenMenu(null);
    };
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',close);
    return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close)};
  },[openMenu]);

  function fineHover(){
    return typeof window!=='undefined'&&window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  }
  function cancelCloseMenu(){
    clearTimeout(closeMenuTimer.current);
  }
  function openFromHover(id){
    if(!fineHover())return;
    cancelCloseMenu();
    setOpenMenu(id);
  }
  function closeFromHover(){
    if(!fineHover())return;
    cancelCloseMenu();
    closeMenuTimer.current=setTimeout(()=>setOpenMenu(null),60);
  }
  function leaveMenuZone(event){
    if(!fineHover())return;
    const next=event.relatedTarget;
    if(next instanceof Element&&(next.closest('.header-menu-item')||next.closest('.header-mega')))return;
    closeFromHover();
  }
  function ignoreSeoLink(event){
    event.preventDefault();
  }

  return <header
    ref={headerRef}
    className={'site-header home-header'+(results?' results-header':'')+(openMenu?' has-mega-menu':'')+(headerHidden?' is-header-hidden':'')}
    inert={inert}
    onMouseLeave={closeFromHover}
  >
    <div className="home-header-bar">
      <button className="brand" onClick={onHome} onMouseEnter={closeFromHover} aria-label={t('Inmuebles24, inicio')}><img src={asset('d0d59.svg')} alt="Inmuebles24"/></button>
      <nav className="figma-header-links" aria-label={t('Navegación principal')}>
        <div className="figma-header-nav">
          {headerMenus.map(menu=>{
            const expanded=openMenu===menu.id;
            return <div
              key={menu.id}
              className={'header-menu-item'+(expanded?' is-open':'')}
              onMouseEnter={()=>openFromHover(menu.id)}
              onMouseLeave={leaveMenuZone}
            >
              <button
                type="button"
                className="header-menu-trigger"
                data-menu-trigger={menu.id}
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={()=>setOpenMenu(expanded?null:menu.id)}
              >
                <span>{t(menu.labelKey)}</span>
                <img className="header-menu-chevron" src="/assets/figma-results/currency-chevron.svg" alt="" />
              </button>
            </div>;
          })}
          <a href="#imobiliarias" onMouseEnter={closeFromHover} onClick={event=>{event.preventDefault();onAction?.('agencies');}}>{t('Buscar imobiliárias')}</a>
        </div>
        <div className={'figma-header-actions'+(signedIn?' is-signed-in':'')} onMouseEnter={closeFromHover}>
          {signedIn && <div className="header-currency" ref={currencyControl}><button type="button" aria-expanded={currencyInfo} aria-label={`${t('Moneda de visualización')}: ${currency}`} onClick={()=>setCurrencyInfo(!currencyInfo)}>${currency}<img src="/assets/figma-results/currency-chevron.svg" alt=""/></button>{currencyInfo&&<div className="currency-info"><strong>{t('Moneda de visualización')}</strong><div className="currency-options" role="group" aria-label={t('Moneda de visualización')}>{['MXN','USD'].map(code=><button key={code} type="button" aria-pressed={currency===code} onClick={()=>{setCurrency(code);setCurrencyInfo(false)}}>${code}</button>)}</div>{currency==='USD'&&<p>{t('Conversión ilustrativa: 1 USD = 20 MXN. Confirma el precio en el anuncio original.')}</p>}</div>}</div>}
          {!signedIn && <a className="figma-publish" href="#publicar" onClick={event=>{event.preventDefault();onAction?.('publish');}}>{t('Anunciar')}</a>}
          {signedIn
            ? <><Notifications onResults={onNotification} feedbackHome={feedbackHome} feedbackSentAt={feedbackSentAt} onOpenListing={onOpenListing}/><AccountMenu onSelect={action=>onAccount?.(action)}/></>
            : <a className="figma-login" href="#entrar" onClick={event=>{event.preventDefault();onLogin?.();}}>{t('Entrar')}</a>}
          <button type="button" className="header-burger" aria-expanded={mobileOpen} aria-controls={`${panelId}-mobile`} aria-label={t('Menú')} onClick={()=>setMobileOpen(!mobileOpen)}><span aria-hidden="true"/></button>
        </div>
      </nav>
    </div>
    {createPortal(<>
      <div className={'header-drawer-backdrop'+(mobileOpen?' is-open':'')} onClick={()=>setMobileOpen(false)} aria-hidden="true"/>
      <aside className={'header-drawer'+(mobileOpen?' is-open':'')} id={`${panelId}-mobile`} role="dialog" aria-modal="true" aria-label={t('Navegación principal')} inert={!mobileOpen||undefined}>
        <div className="header-drawer-top"><button type="button" className="header-drawer-close" aria-label={t('Cerrar')} onClick={()=>{setMobileOpen(false);headerRef.current?.querySelector('.header-burger')?.focus();}}><Icon name="close" size={20}/></button></div>
        <div className="header-drawer-body">
          {signedIn
            ? <AccountList name={name} onSelect={action=>onAccount?.(action)} onDone={()=>setMobileOpen(false)}/>
            : <div className="header-drawer-guest"><div className="account-list-head header-drawer-guest-head"><img src="/assets/account/guest-avatar.png" alt="" width="48" height="48"/><span><b>{t('Hola, bienvenido')}</b><small>{t('Accede a tu cuenta')}</small></span></div><button type="button" className="figma-login" onClick={()=>{setMobileOpen(false);onLogin?.();}}>{t('Entrar')}</button><button type="button" className="figma-publish" onClick={()=>{setMobileOpen(false);onAction?.('publish');}}>{t('Anunciar')}</button></div>}
          {signedIn&&<div className="header-drawer-currency" role="group" aria-label={t('Moneda de visualización')}>
            <div className="header-drawer-currency-options">
              {['MXN','USD'].map(code=><button key={code} type="button" aria-pressed={currency===code} onClick={()=>setCurrency(code)}>${code}</button>)}
            </div>
            {currency==='USD'&&<p>{t('Conversión ilustrativa: 1 USD = 20 MXN. Confirma el precio en el anuncio original.')}</p>}
          </div>}
          <ul className="header-drawer-nav">
            {headerMenus.map(menu=>{
              const expanded=mobileSection===menu.id;
              return <li key={menu.id}>
                <button type="button" className="header-mobile-trigger" aria-expanded={expanded} onClick={()=>setMobileSection(expanded?null:menu.id)}>
                  <span>{t(menu.labelKey)}</span>
                  <img className="header-menu-chevron" src="/assets/figma-results/currency-chevron.svg" alt=""/>
                </button>
                {expanded&&<div className="header-mobile-columns">
                  {menu.columns.map(column=><div key={column.titleKey}>
                    <p>{t(column.titleKey)}</p>
                    <ul>{column.items.map(item=><li key={item}><a href="#seo" onClick={ignoreSeoLink}>{t(item)}</a></li>)}</ul>
                  </div>)}
                </div>}
              </li>;
            })}
            <li><a className="header-mobile-link" href="#imobiliarias" onClick={event=>{event.preventDefault();setMobileOpen(false);onAction?.('agencies');}}>{t('Buscar imobiliárias')}</a></li>
          </ul>
          {signedIn&&<AccountLogout onSelect={action=>onAccount?.(action)} onDone={()=>setMobileOpen(false)}/>}
        </div>
      </aside>
    </>,document.body)}
    {activeMenu&&<div className="header-mega" id={panelId} role="region" aria-label={t(activeMenu.labelKey)} onMouseEnter={()=>openFromHover(activeMenu.id)} onMouseLeave={leaveMenuZone}>
      <div className="header-mega-grid">
        {padMenuColumns(activeMenu.columns).map((column,index)=>column
          ? <div className="header-mega-column" key={`${activeMenu.id}-${column.titleKey}`}>
              <p className="header-mega-title">{t(column.titleKey)}</p>
              <ul>
                {column.items.map(item=><li key={item}><a href="#seo" onClick={ignoreSeoLink}>{t(item)}</a></li>)}
              </ul>
            </div>
          : <div className="header-mega-column is-empty" key={`${activeMenu.id}-empty-${index}`} aria-hidden="true" />)}
      </div>
    </div>}
  </header>;
}

function canPlayHoverVideo() {
  return matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches;
}

function ListingPhotos({home}) {
  const photos = listingDetails(home).gallery.slice(0, 8);
  if (photos.length < 2) return <img src={photos[0] || propertyPhoto(home)} alt={home.imageAlt} loading="lazy"/>;
  return <span className="discovery-slides">{photos.map((src, index) => <img className="discovery-slide" key={src} src={src} alt={index ? '' : home.imageAlt} loading="lazy"/>)}</span>;
}

export function RailListingCopy({home:h, videoRef, detailed=false, pills=true, type}) {
  const {t,language,money,currency}=useLanguage();
  const say=(br,es)=>language==='pt-BR'?br:es;
  const advertiser=advertiserFor(h);
  const propertyType=propertyTypeLabel(h,say,type);
  const facts=[t(areaLabel(h)),roomCount(h.beds,language),bathCount(h.baths,language)];
  const copy=detailed&&pills?highlightCopy(listingHighlights(h),{say,money}):{};
  const dotted=items=>items.flatMap((item,index)=>index?[<span key={`dot-${index}`} className="discovery-separator" aria-hidden="true">•</span>,<span key={item}>{item}</span>]:[<span key={item}>{item}</span>]);
  return <>
    <span className={"discovery-media"+(h.video?" has-video":"")}><ListingPhotos home={h}/>{h.video&&<video ref={videoRef} className="discovery-video" src={h.video} muted loop playsInline preload="none" aria-hidden="true" onPlaying={e=>e.currentTarget.parentElement.classList.add('is-playing')} onPause={e=>e.currentTarget.parentElement.classList.remove('is-playing')}/>}<span className="discovery-copy"><span className="discovery-kind">{propertyType}</span><span className="discovery-price-row"><strong>{money(listingPrice(h))} <small>{currency}{h.mode==='rent'?' / '+t('mes'):''}</small></strong>{copy.drop&&<HighlightPill kind="drop" copy={copy.drop}/>}</span></span></span>
    {detailed&&<span className="discovery-seo">{listingSeo(h,language,type)}</span>}
    <span className="discovery-meta"><span className="discovery-meta-copy"><b title={`${h.street} · ${h.area}`}>{h.street} · {h.area}</b><span className="discovery-facts">{dotted(facts)}</span></span><ListingAgencyLogo home={h} say={say} alt={h.brokerLogo?h.broker:(advertiser.logo?advertiser.name:'')}/></span>
    {copy.demand&&<HighlightPill kind="demand" copy={copy.demand}/>}
  </>;
}

export function HouseCard({home, saved, onLike, onOpen, contacted=false, search, pref='none', signal=null, pills=true, visitFirst=false, visitLabel=null}) {
  const {t,language,money}=useLanguage();
  const videoRef=useRef(null);
  const [viewed,setViewed]=useState(()=>wasViewed(home.id));
  const fresh=useIsNewArrival(home.id);
  const tags=useMemo(()=>listingCardTags(home,{search,pref,language,contacted,signal,viewed,visitFirst,fresh,returning:isReturningVisitor()}),[home,search,pref,language,contacted,signal,viewed,visitFirst,fresh]);
  const openListing=event=>{markViewed(home.id);setTimeout(()=>setViewed(true),900);onOpen(home,event);};
  const highlights=useMemo(()=>pills?highlightCopy(listingHighlights(home),{say:(br,es)=>language==='pt-BR'?br:es,money}):{},[home,language,money,pills]);
  const intent=useHoverIntent(home);
  const videoDelay=useRef(null);
  useEffect(()=>()=>clearTimeout(videoDelay.current),[]);
  function playVideo(event) {
    if (event?.pointerType==='touch' || !home.video || !canPlayHoverVideo()) return;
    const start=()=>{const el=videoRef.current;if (el?.paused) el.play()?.catch(()=>{});};
    start();
  }
  function stopVideo() {
    clearTimeout(videoDelay.current);
    const el=videoRef.current;
    if (!el) return;
    el.pause();
    try { el.currentTime=0; } catch { /* The file can still be loading. */ }
  }
  return <article className={'discovery-item'+(allowsVisitScheduling(home)?' has-visit':'')} data-listing-id={home.listingId} data-home-id={home.id}>
    <div className="discovery-card" onPointerEnter={event=>{playVideo(event);intent.onPointerEnter(event);}} onPointerLeave={event=>{intent.onPointerLeave();if (event.pointerType!=='touch') stopVideo();}} onFocus={()=>{playVideo();intent.onFocus();}} onBlur={event=>{if (!event.currentTarget.contains(event.relatedTarget)) stopVideo();}}>
      <button className="discovery-open" onClick={openListing} aria-label={t('Explorar ')+home.street}><RailListingCopy home={home} videoRef={videoRef} detailed pills={pills} type={search?.propertyType}/></button>
      {(highlights.drop||highlights.demand)&&<>
        {highlights.drop&&<span className="discovery-tips" aria-hidden="true"><HighlightTip kind="drop" copy={highlights.drop}/></span>}
        {highlights.demand&&<HighlightTip kind="demand" copy={highlights.demand}/>}
      </>}
      {(tags.length>0||contacted)&&<span className="discovery-tags">
        {contacted&&<span className="discovery-tag is-contacted"><Icon name="check" size={12}/>{language==='pt-BR'?'Contato enviado':'Contacto enviado'}</span>}
        <ListingTagList tags={tags}/>
      </span>}
      {allowsVisitScheduling(home)&&<button type="button" className="discovery-visit" onClick={openListing}>{visitLabel||'Agendar visita'}<Icon name="arrow" size={20}/></button>}
      {!allowsVisitScheduling(home)&&<button type="button" className="discovery-chat" onClick={openListing}><img src="/assets/mora-entry/whatsapp.svg" alt="" width="20" height="20"/>{language==='pt-BR'?'Falar com a imobiliária':'Hablar con inmobiliaria'}</button>}
      <button className={'discovery-like '+(saved?'is-liked':'')} aria-label={t(saved?'Quitar de favoritos ':'Me gusta ')+home.street} aria-pressed={saved} onClick={()=>onLike(home)}>
        <FavoriteHeart/>
      </button>
    </div>
  </article>;
}

function InspirationRail({title,subtitle,titleValues,items,saved,onLike,onOpen,receipts=[],compact=false,search,pref='none'}) {
  const {t}=useLanguage();
  const heading=t(title,titleValues);
  const {rail,position,measure,move}=useRailScroll([items.length,items[0]?.id]);
  return <section className={'discovery-section '+(compact?'compact-rail':'')} aria-label={heading}>
    <RailHeading title={heading} subtitle={t(subtitle)} prevLabel={t('Anterior: ')+heading} nextLabel={t('Siguiente: ')+heading} position={position} onMove={move} nextDisabled={items.length<2}/>
    <div className="discovery-rail" ref={rail} onScroll={measure}>{items.map(h=><HouseCard key={h.id} home={h} search={search} pref={pref} contacted={receipts.some(r=>r.propertyId===h.id)} saved={saved.includes(h.id)} onLike={onLike} onOpen={onOpen}/>)}</div>
  </section>;
}

function IdeaCards({cards,heading,onRunSearch,onOpen,saved,onLike,variant='suggestions',infiniteLoop=false}) {
  const {t}=useLanguage();
  const {rail,position,measure,move}=useRailScroll([cards.length,variant]);
  const previewApi=usePropertyPreview();
  const {preview,dismissPreview}=previewApi;
  function cycleWidth(){const el=rail.current;return el?.children[cards.length]?.offsetLeft-el?.children[0]?.offsetLeft||0;}
  function runCard(card){dismissPreview(false,false);onRunSearch(card);}
  function cardActivate(event,card){if(event.target.closest('.idea-photo'))return;runCard(card);}
  function loopScroll(){if(!infiniteLoop)return;const el=rail.current;const width=cycleWidth();if(!el||!width)return;if(el.scrollLeft<width/2)el.scrollLeft+=width;else if(el.scrollLeft>width*1.5)el.scrollLeft-=width;}
  useEffect(()=>{
    const el=rail.current;if(!el)return;
    const alignStart=()=>{
      el.scrollLeft=infiniteLoop?cycleWidth():0;
      const items=[...el.children].map(card=>({card,box:card.getBoundingClientRect()}));
      const first=items.find(({box})=>box.right>0)?.box.left||0;
      items.forEach(({card,box})=>card.style.setProperty('--intro-card-delay',`${Math.max(0,Math.min(4,Math.round((box.left-first)/(box.width+16))))*65}ms`));
    };
    alignStart();const observer=new ResizeObserver(alignStart);observer.observe(el);
    return()=>observer.disconnect();
  },[cards.length,infiniteLoop]);
  const railCards=infiniteLoop?[0,1,2].flatMap(copy=>cards.map(card=>({card,key:`${copy}-${card.id}`}))):cards.map(card=>({card,key:card.id}));
  return <section className="idea-section" data-idea-variant={variant} aria-label={heading}><div className="idea-heading"><h2>{heading}</h2>{variant==='suggestions'&&<div className="rail-controls"><button type="button" className="icon-button" aria-label={t('Anterior: ')+heading} disabled={position.start} onClick={()=>move(-1)}><Icon name="back"/></button><button type="button" className="icon-button" aria-label={t('Siguiente: ')+heading} disabled={position.end||cards.length<2} onClick={()=>move(1)}><Icon name="arrow"/></button></div>}</div><div className={`idea-rail${variant==='recent'?' idea-rail--static':infiniteLoop?'':' idea-rail--scroll'}`} ref={rail} tabIndex={variant==='recent'?undefined:0} aria-label={heading} onScroll={infiniteLoop?loopScroll:variant==='recent'?undefined:measure}>{railCards.map(({card,key})=><article className="idea-card" data-clickable key={key} tabIndex={0} aria-label={t(card.queryLead)} onClick={event=>cardActivate(event,card)} onKeyDown={event=>{if(event.target.closest('.idea-photo'))return;if(event.key==='Enter'||event.key===' '){event.preventDefault();runCard(card);}}}>{card.recent&&<span className="idea-recent-mark" aria-hidden="true"><Icon name="history" size={18}/></span>}<div className="idea-bottom"><div className="photo-stack">{card.previewItems.map(h=><button type="button" className="idea-photo" key={h.id} aria-label={t('Vista previa de ')+h.street} {...previewPhotoProps(h,previewApi)}><img src={propertyPhoto(h)} alt={h.imageAlt} loading="lazy"/></button>)}</div></div><span className="idea-title">{t(card.queryLead)}</span></article>)}</div><PropertyPreview api={previewApi} saved={saved} onLike={onLike} onOpen={onOpen}/></section>;
}

export function Home({search,setSearch,onSearch,saved,onLike,onOpen,receipts=[],signedIn=false,searchHistory=[],recent=[],onLogin}) {
  const {t,currency,language}=useLanguage();
  const say=(pt,es)=>language==='pt-BR'?pt:es;
  const motionRoot=useRef(null);
  useLayoutEffect(()=>installHomeMotion(motionRoot.current),[]);
  const stage=3,animate=false;
  const mode=search.mode==='rent'?'rent':'buy';
  const collections=inspirationCollections(mode);
  const byId=Object.fromEntries(collections.map(collection=>[collection.id,collection]));
  const city='Ciudad de México';
  const seen=recent.map(entry=>homes.find(home=>home.id===(entry.id||entry))).filter(home=>home&&home.mode===mode);
  const mostSearched={...byId.routine,title:'Propiedades más buscadas en {city}',subtitle:'Casas y apartamentos en venta que están generando más interés en {city}.',titleValues:{city}};
  const justPublished={...byId.city,title:'Propiedades recién publicadas en {city}',subtitle:'Casas y apartamentos que acaban de llegar a la zona que buscas',titleValues:{city}};
  const guestRails={
    recommended:{...byId.discover,title:'Recomendaciones para ti',subtitle:'Propiedades que podrían interesarte'},
    viewed:{...byId.space,title:'Propiedades más consultadas esta semana',subtitle:'Las opciones en venta que más interesan a otras personas en {city}',titleValues:{city}},
  };
  const memberRails={
    recommended:{...byId.discover,title:'Recomendaciones para ti',subtitle:'Propiedades seleccionadas según tus búsquedas'},
    viewed:{...byId.space,title:'Propiedades que consultaste recientemente',subtitle:'Continúa donde lo dejaste y agenda tu visita',items:seen.length?seen:byId.space.items},
  };
  const rails=signedIn?memberRails:guestRails;
  const suggestionCards=useMemo(()=>ideaSuggestionCards(mode, value=>t(value)),[mode,language]);
  const recentCards=useMemo(()=>{
    const saved=ideaCardsFromHistory(searchHistory,mode);
    if (saved.length) return saved;
    return signedIn ? demoRecentIdeaCards(mode) : [];
  },[searchHistory,mode,signedIn]);
  const ideaCards=signedIn?recentCards:suggestionCards;
  const ideaHeading=signedIn?say('Retome sua busca','Retoma tu búsqueda'):t('Búsquedas sugeridas para ti');
  const common={saved,onLike,onOpen,receipts};
  function runIdeaSearch(card){onSearch({...card.search,fromIdea:!!card.search.fromIdea});}
  function openNeighborhood(area,nextMode){onSearch({...search,mode:nextMode,propertyType:'apartment',criteria:[],minBudget:0,budget:nextMode==='rent'?28000:7500000,area,areas:[area],address:'',fromIdea:false});}
  function submit(){
    if (!Array.isArray(search.places) || !search.places.length) return;
    onSearch({...search, area: search.area || 'Ambas zonas', fromIdea: false});
  }
  return <div ref={motionRoot} className="discovery-home home-evolution" data-home-session={signedIn?'member':'guest'} data-intro-stage={stage} data-intro-animate={animate}>
    <div className="home-firstfold">
    <HomeSearch search={search} setSearch={setSearch} onSubmit={submit}/>
    <div className="home-ideas-reveal" inert={stage<1}>
      <IdeaCards key={`${search.mode}-${signedIn}-${ideaCards[0]?.id||'ideas'}`} cards={ideaCards} heading={ideaHeading} variant={signedIn?'recent':'suggestions'} infiniteLoop={false} saved={saved} onLike={onLike} onOpen={onOpen} onRunSearch={runIdeaSearch}/>
    </div>
    </div>
    <div className="home-discovery-reveal" inert={stage<3}>
      <InspirationRail {...rails.recommended} search={search} {...common}/>
      <HomePopularCities search={search} onSearch={onSearch} signedIn={signedIn}/>
      <NeighborhoodRail onSelect={openNeighborhood}/>
      <InspirationRail {...rails.viewed} compact search={search} {...common}/>
      <InspirationRail {...mostSearched} compact search={search} {...common}/>
      <HomeSupport/>
      <HomeCityGuide search={search} onSearch={onSearch}/>
      <HomeBlog/>
      <InspirationRail {...justPublished} compact search={search} {...common}/>
      <HomeBrokers search={search} onSearch={onSearch}/>
      <HomeInternalLinks search={search} onSearch={onSearch}/>
    </div>
  </div>;
}
