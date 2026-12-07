import React,{Suspense,lazy,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {SearchBar} from './SearchBar';
import {HouseCard} from './Home';
import {NeighborhoodRail} from './NeighborhoodRail.jsx';
import {NearbyResults} from './NearbyResults.jsx';
import {PriceInsights} from './PriceInsights.jsx';
import {RegionInsights} from './RegionInsights.jsx';
import {SearchFaq} from './SearchFaq.jsx';
import {MoraEntry} from './MoraEntry.jsx';
import {moraSearchDismissed,setMoraSearchDismissed,subscribeMoraSearch} from './moraSearchEntry.js';
import {HomeInternalLinks} from './HomeInternalLinks.jsx';
import {Icon} from './App';
import {useLanguage} from './i18n';
import {matchingHomes,selectedAreas} from './journey';
import {homes,listingPrice} from './data';
import {PROPERTY_TYPES} from './homeSearchModel';
import {installHomeMotion} from './homeMotion';
import {playHomeTransition} from './searchFlowMotion';
import {HomePopover} from './HomeSearch';
import {SORTS,canonicalSort,sortLabel,sortResults,sortSignal} from './resultSort';
import {ResultsPager} from './ResultsPager.jsx';
import {padResultPages, resultsBlockSize, resultsPageSize} from './resultsPager.js';
import {allowsVisitScheduling, marketplaceOnTop, mixVisitListings, orderPagesByTier, sortByTier, TOP_MARKET_ROWS, withMarketExtras} from './listingServices.js';
import {useMarketplace} from './marketplace.js';
import {VisitCarousel} from './VisitCarousel.jsx';


const MapFloat=lazy(()=>import('./MapFloat.jsx'));
const ResultsMap=lazy(()=>import('./ResultsMap.jsx'));

function mapAreaLabel(search, say) {
  const areas=selectedAreas(search).filter(area=>area!=='Ambas zonas');
  if (!areas.length && search.address) return `${search.address}, CDMX`;
  if (!areas.length) return say('Cidade do México','Ciudad de México');
  return areas.length===1 ? `${areas[0]}, CDMX` : `${areas[0]} +${areas.length-1}`;
}

const viewportWidth=()=>typeof window === 'undefined' ? 1512 : document.documentElement.clientWidth;

function gridColumns(width) {
  if (width <= 700) return 1;
  if (width <= 950) return 2;
  if (width <= 1200) return 3;
  return 4;
}

function resultsHeading(search, say, language) {
  const pt = language === 'pt-BR';
  const typeId = search.propertyType || 'apartment';
  const type = PROPERTY_TYPES.find(([id]) => id === typeId) || PROPERTY_TYPES[0];
  const operation = {rent:['Aluguel','Renta'], development:['Empreendimentos','Desarrollos'], auction:['Leilão','Remate']}[search.mode] || ['Venda','Venta'];
  const areas = selectedAreas(search).filter(area => area !== 'Ambas zonas');
  const city = say('Cidade do México','Ciudad de México');
  const place = areas.length === 1 ? areas[0] : areas.length > 1 ? `${areas[0]} +${areas.length - 1}` : '';
  const beds = search.beds || 1;
  const rooms = pt ? `${beds} ${beds === 1 ? 'quarto' : 'quartos'}` : `${beds} ${beds === 1 ? 'recámara' : 'recámaras'}`;
  const crumbs = [say(operation[0], operation[1]), say(type[1], type[2]), city, ...(place ? [place] : []), ...(search.address ? [search.address] : []), rooms];
  const titled = areas.length === 1 ? areas[0] : city;
  const plural = {apartment:['Apartamentos','Departamentos'], house:['Casas','Casas'], land:['Terrenos','Terrenos'], office:['Escritórios','Oficinas'], commercial:['Imóveis comerciais','Locales comerciales']}[typeId] || [type[1], type[2]];
  const opWord = {rent:['para alugar','en renta'], development:['em lançamento','en preventa'], auction:['em leilão','en remate']}[search.mode] || ['à venda','en venta'];
  const subtitle = say(`com ${rooms} ${opWord[0]} em ${place || titled}`, `con ${rooms} ${opWord[1]} en ${place || titled}`);
  return {crumbs, title:say(`Imóveis em ${titled}`, `Inmuebles en ${titled}`), short:say(plural[0], plural[1]), subtitle};
}

/** Homes outside the current search, preferring other neighborhoods. The carousel stays local and simulated. */
function nearbyListings(search, visible) {
  const shown = new Set(visible.map(home => home.id));
  const areas = new Set(selectedAreas(search).filter(area => area && area !== 'Ambas zonas'));
  const mode = search.mode === 'rent' || search.mode === 'buy' ? search.mode : null;
  const fresh = homes.filter(home => !home.development && !shown.has(home.id));
  // Every results page keeps this carousel: widen the pool (other operation, then already-shown homes) before giving up.
  const sameMode = fresh.filter(home => !mode || home.mode === mode);
  const pool = sameMode.length >= 4 ? sameMode : fresh.length >= 4 ? fresh : homes.filter(home => !home.development && (!mode || home.mode === mode));
  const outside = areas.size ? pool.filter(home => home.area && !areas.has(home.area)) : [];
  const list = outside.length >= 4 ? outside : pool;
  return list.slice().sort((a, b) => listingPrice(b) - listingPrice(a) || String(a.street).localeCompare(String(b.street), 'es')).slice(0, 12);
}

/** Results order, in the bar's filter style. Favorites are reached from the heart, the toast and the avatar. */
function SortControl({sort,onSort,language,say}) {
  const anchor=useRef(null),[open,setOpen]=useState(false),[menuMotion,setMenuMotion]=useState(true);
  const close=(restore=false,animate=true)=>{setMenuMotion(animate);setOpen(false);if(restore)anchor.current?.focus({preventScroll:true});};
  const label=sortLabel(sort,language);
  return <>
    <button ref={anchor} type="button" className="mora-filter flow-sort" aria-haspopup="listbox" aria-expanded={open} aria-label={`${say('Ordenar por','Ordenar por')}: ${label}`}
      onClick={event=>{setMenuMotion(event.detail>0);setOpen(current=>!current);}} onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();setMenuMotion(false);setOpen(true);}}}>
      <span className="flow-sort-label">{label}</span><img className="mora-chevron" src="/assets/search-flow/chevron.svg" alt=""/><svg className="flow-sort-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/></svg>
    </button>
    <HomePopover open={open} animate={menuMotion} anchor={anchor.current} label={say('Ordenar resultados','Ordenar resultados')} kind="list" variant="sort" onClose={close}>
      {SORTS.map(key=><button type="button" role="option" className="home-option" aria-selected={key===sort} key={key} onClick={event=>{onSort(key);close(true,event.detail>0);}}>{sortLabel(key,language)}</button>)}
    </HomePopover>
  </>;
}

export function ResultsFlowPage({search,onChange,visible,saved,onSave,onOpen,receipts,assistantProps,onOpenMap,mapOpen=false,onCloseMap,onOpenFromMap,sort:rawSort,onSort,alert}) {
  const {language,t}=useLanguage(),pt=language==='pt-BR',say=(br,es)=>pt?br:es;
  const sort=canonicalSort(rawSort);
  const root=useRef(null),[updating,setUpdating]=useState(false);
  const [width,setWidth]=useState(viewportWidth);
  const [gridKey]=useState(0);
  const [page,setPage]=useState(1);
  const [moraState,setMoraState]=useState(()=>moraSearchDismissed()?'gone':'open');
  useEffect(()=>subscribeMoraSearch(()=>{if(!moraSearchDismissed())setMoraState('open');}),[]);
  const columns=gridColumns(width);
  // The sort is part of the signature, so reordering the same set of cards plays the skeleton and the cascade again.
  const market=useMarketplace();
  const signature=JSON.stringify([search,sort,market.share,market.layout]),prior=useRef(signature),refresh=useRef(null);
  const heading=resultsHeading(search, say, language);
  const pageSize=resultsPageSize(columns);
  // Marketplace = listings with online visit scheduling. Mixed layout: `market.share` of the first page (recommended order
  // only; price sort keeps its strict order). Carousel layout: all of them move to a row above, and the results keep the rest.
  const base=sort==='recommended'
    ?sortByTier(visible)
    :sortResults(visible, sort, new Set(matchingHomes(search).map(home=>home.id)));
  // Carousel layout: listings with visit scheduling leave the rows and live only in the carousel (unless the visit filter is on).
  const carouselMode=market.layout==='carousel'&&search.visit!=='only';
  const listed=carouselMode?base.filter(home=>!allowsVisitScheduling(home)):base;
  const topMode=market.layout==='top'&&search.visit!=='only';
  const mixing=sort==='recommended'&&!topMode&&!carouselMode&&search.visit!=='only';
  const withExtras=()=>{const pool=withMarketExtras(listed,{mode:search.mode,visit:search.visit});return sort==='recommended'?sortByTier(pool):pool;};
  const ordered=topMode?marketplaceOnTop(withExtras(), columns):mixing?orderPagesByTier(mixVisitListings(withExtras(), pageSize, market.share), pageSize):listed;
  const hasResults=ordered.length>0;
  const firstPage=ordered.slice(0,pageSize);
  const topSlots=Math.min(ordered.length,columns*TOP_MARKET_ROWS);
  const marketCount=topMode?ordered.slice(0,topSlots).filter(allowsVisitScheduling).length:firstPage.filter(allowsVisitScheduling).length;
  const [spot,setSpot]=useState(false);
  // A change made from the guide outlines the marketplace cards and fades the rest for a few seconds.
  useEffect(()=>{
    if(!market.pulse||Date.now()-market.pulse>2500)return;
    setSpot(true);
    const timer=setTimeout(()=>setSpot(false),6500);
    return()=>clearTimeout(timer);
  },[market.pulse]);
  useEffect(()=>{
    const root=document.documentElement;
    if(spot)root.dataset.marketHighlight='';else delete root.dataset.marketHighlight;
    return()=>{delete root.dataset.marketHighlight;};
  },[spot]);
  const sameMode=homes.filter(home=>!home.development&&home.mode===(search.mode==='rent'?'rent':'buy')&&!((carouselMode||topMode)&&allowsVisitScheduling(home)));
  const pageable=padResultPages(ordered, sameMode, pageSize);
  const pageCount=Math.max(1, Math.ceil(pageable.length / pageSize));
  const safePage=Math.min(page, pageCount);
  const pageItems=pageable.slice((safePage - 1) * pageSize, safePage * pageSize);
  const blockSize=resultsBlockSize(columns);
  const firstBlock=pageItems.slice(0, blockSize), secondBlock=pageItems.slice(blockSize);
  // The neighborhood price rail closes the results block. A carousel of listings with visit scheduling sits between the
  // two blocks of rows, without repeating the ones already on this page. Marketplace on top keeps the rows alone, with no carousel.
  const showNeighborhoods=hasResults;
  // Every layout except the carousel one puts the city price rail between the two blocks of four rows; the carousel layout keeps it at the end.
  const railInside=!carouselMode&&secondBlock.length>0;
  const onPage=new Set(pageItems.map(home=>home.id));
  const scheduled=topMode||search.visit==='only'?[]:base.filter(home=>allowsVisitScheduling(home)&&!onPage.has(home.id)).slice(0,12);
  // "See all" card of the carousels: every listing with visit scheduling in this search, in a results page with only those.
  const visitTotal=base.filter(allowsVisitScheduling).length;
  const visitPlace=mapAreaLabel(search,say).replace(/, CDMX$/,'');
  const seeAllVisits=()=>{onChange({...search,visit:'only'});window.scrollTo({top:0});};
  const pagerSlots=width < 640 ? 3 : 5;
  const nearby=nearbyListings(search, ordered).filter(home=>!(carouselMode||topMode)||!allowsVisitScheduling(home));
  useEffect(()=>{
    const onResize=()=>setWidth(viewportWidth());
    window.addEventListener('resize',onResize);
    return()=>window.removeEventListener('resize',onResize);
  },[]);
  useLayoutEffect(()=>installHomeMotion(root.current),[]);
  useLayoutEffect(()=>playHomeTransition(root.current),[]);
  useLayoutEffect(()=>{
    if(prior.current===signature)return;prior.current=signature;
    setPage(1);
    clearTimeout(refresh.current);
    if(matchMedia('(prefers-reduced-motion:reduce)').matches){setUpdating(false);return;}
    setUpdating(true);refresh.current=setTimeout(()=>setUpdating(false),320);
    return()=>clearTimeout(refresh.current);
  },[signature]);
  function goToPage(next) {
    const target=Math.min(pageCount, Math.max(1, next));
    if(target===safePage)return;
    setPage(target);
    const title=root.current?.querySelector('.flow-results-heading h1');
    if(!title)return;
    const behavior=matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
    const bar=root.current.querySelector('.mora-bar')?.getBoundingClientRect().height||0;
    const top=title.getBoundingClientRect().top+window.scrollY-bar-16;
    title.focus({preventScroll:true});
    window.scrollTo({top:Math.max(0, top),behavior});
  }
  function renderGrid(items,part='a'){
    if(!items.length)return null;
    // A row with no visit-scheduling card keeps the button slot such a row has below its tag, so the gap to the next row matches.
    const visitRows=new Set(items.flatMap((home,index)=>allowsVisitScheduling(home)?[Math.floor(index/columns)]:[]));
    return <div key={`${gridKey}-${safePage}-${part}`} className={`results-grid flow-grid ${updating?'is-updating':''}`} aria-busy={updating}>
      {items.map((home,index)=><div className={'flow-result-item'+(!visitRows.has(Math.floor(index/columns))?' is-visitless-row':'')} key={`${home.id}-${safePage}`} style={{'--result-order':Math.min(index,7)}}><HouseCard home={home} search={search} pref={assistantProps.pref} signal={sortSignal(home,sort,language)} contacted={receipts.some(receipt=>receipt.propertyId===home.id)} saved={saved.includes(home.id)} onLike={onSave} onOpen={onOpen}/></div>)}
    </div>;
  }
  return <div ref={root} className="search-flow-page home-evolution">
    <SearchBar search={search} onChange={onChange} alert={alert}/>
    {mapOpen
      ? <Suspense fallback={<div className="rm-page" aria-busy="true"/>}><ResultsMap homes={visible} search={search} saved={saved} onSave={onSave} onOpen={onOpenFromMap} onClose={onCloseMap} alert={alert}/></Suspense>
      : <>
    {hasResults&&moraState!=='gone'&&<div className={'mora-entry-search'+(moraState==='closing'?' is-closing':'')} onAnimationEnd={event=>{if(event.currentTarget===event.target&&moraState==='closing'){setMoraState('gone');setMoraSearchDismissed(true);}}}>
      <div className="mora-entry-search-inner"><MoraEntry id="mora-entry-search-title" title={say('Ficou com dúvidas sobre a sua busca?','¿Te quedaron dudas sobre tu búsqueda?')} say={say} onClose={()=>{if(matchMedia('(prefers-reduced-motion:reduce)').matches){setMoraState('gone');setMoraSearchDismissed(true);}else{setMoraState('closing');setMoraSearchDismissed(true);}}}/></div>
    </div>}
    <div className="flow-results-content">
      <div className="flow-results-heading">
        <div className="flow-results-title">
          <nav className="flow-results-crumbs is-top" aria-label={say('Caminho da busca','Ruta de la búsqueda')}>{heading.crumbs.map((crumb, index) => <span key={`${crumb}-${index}`}>{crumb}{index < heading.crumbs.length - 1 && <span className="flow-results-crumb-sep" aria-hidden="true">&gt;</span>}</span>)}</nav>
          <h1 tabIndex={-1}><span className="flow-title-full">{new Intl.NumberFormat(language).format(visible.length)} {heading.title}</span><span className="flow-title-short">{new Intl.NumberFormat(language).format(visible.length)} {heading.short}</span></h1>
          <p className="flow-results-subtitle">{heading.subtitle}</p>
        </div>
        <SortControl sort={sort} onSort={onSort} language={language} say={say}/>
      </div>
      <div className={'flow-results-workspace'}><section className="flow-listings" aria-label={t('Todos los resultados')}>
        {carouselMode&&scheduled.length>1&&<VisitCarousel top homes={scheduled} total={visitTotal} place={visitPlace} onSeeAll={seeAllVisits} saved={saved} onLike={onSave} onOpen={onOpen} receipts={receipts} search={search} pref={assistantProps.pref}/>}
        {renderGrid(firstBlock,'a')}
        {showNeighborhoods&&railInside&&<NeighborhoodRail
          onSelect={(area,mode)=>onChange({...search,mode,area,areas:[area],address:'',...(mode==='rent'?{budget:28000}:mode!==search.mode?{budget:7500000}:{})})}
        />}
        {scheduled.length>1&&<VisitCarousel homes={scheduled} total={visitTotal} place={visitPlace} onSeeAll={seeAllVisits} saved={saved} onLike={onSave} onOpen={onOpen} receipts={receipts} search={search} pref={assistantProps.pref}/>}
        {renderGrid(secondBlock,'b')}
        <div className="flow-crumbs-bottom"><nav className="flow-results-crumbs is-bottom" aria-label={say('Caminho da busca','Ruta de la búsqueda')}>{heading.crumbs.map((crumb, index) => <span key={`${crumb}-${index}`}>{crumb}{index < heading.crumbs.length - 1 && <span className="flow-results-crumb-sep" aria-hidden="true">&gt;</span>}</span>)}</nav></div>
        <ResultsPager page={safePage} pages={pageCount} slots={pagerSlots} onPage={goToPage} say={say}/>
        {showNeighborhoods&&!railInside&&<NeighborhoodRail
          onSelect={(area,mode)=>onChange({...search,mode,area,areas:[area],address:'',...(mode==='rent'?{budget:28000}:mode!==search.mode?{budget:7500000}:{})})}
        />}
        <NearbyResults homes={nearby} saved={saved} onLike={onSave} onOpen={onOpen} receipts={receipts} search={search} pref={assistantProps.pref}/>
        {hasResults&&<RegionInsights search={search} onChange={onChange} onOpen={onOpen} saved={saved} onLike={onSave}/>}
        {hasResults&&<PriceInsights search={search} onChange={onChange}/>}
        {hasResults&&<SearchFaq search={search}/>}
        {hasResults&&<HomeInternalLinks variant="results" search={search} onSearch={onChange} onOpen={onOpen}/>}
      </section></div>
    </div>
    {(spot||(search.visit==='only'&&market.pulse>0))&&<div className="market-meter" role="status">{search.visit==='only'
      ?say(`Filtro Visita online ativo · os ${ordered.length} imóveis têm agendamento, por isso o Marketplace não muda a lista`,`Filtro Visita en línea activo · los ${ordered.length} inmuebles tienen agendamiento, por eso el Marketplace no cambia la lista`)
      :carouselMode
      ?say('Marketplace em carrossel · os imóveis com agendamento aparecem só no carrossel','Marketplace en carrusel · los inmuebles con agendamiento aparecen solo en el carrusel')
      :topMode
      ?say(`Marketplace no topo · ${marketCount} de ${topSlots} imóveis das duas primeiras linhas têm agendamento`,`Marketplace arriba · ${marketCount} de ${topSlots} inmuebles de las dos primeras filas tienen agendamiento`)
      :say(`Marketplace ${Math.round(market.share*100)}% · ${marketCount} de ${firstPage.length} imóveis com agendamento na primeira página`,`Marketplace ${Math.round(market.share*100)}% · ${marketCount} de ${firstPage.length} inmuebles con agendamiento en la primera página`)}</div>}
    <Suspense fallback={null}><MapFloat homes={visible} search={search} label={mapAreaLabel(search,say)} onOpen={onOpenMap} alert={alert}/></Suspense>
      </>}
  </div>;
}
