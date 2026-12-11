import React, {Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useLanguage} from './i18n.jsx';
import {homes, listingPrice} from './data';
import {HouseCard} from './Home.jsx';
import {Stepper} from './AllFilters.jsx';
import {BudgetPicker, BUDGET_BAR_HEIGHTS} from './HomeSearch.jsx';
import {allowsVisitScheduling} from './listingServices.js';
import {priceDistribution} from './homeSearchModel.js';
import {compactPrice} from './mapLocations.js';
import {placeFeature} from './coloniaPolygons.js';

const RegionMap = lazy(() => import('./RegionMap.jsx'));

/** Teaser of the home. Intro: the gradient rectangle loads, a vertical phone rises into it, then ONE load of the prototype's real elements floats around it while two 10 s clips (parte1, parte2) play back to back as four 5 s scenes and loop: budget and bedrooms on the left, the open map with a listing card on the right, notifications in the middle (one per scene). A fake cursor driven by the video clock picks the bedrooms, saves the listing and taps "Agendar visita"; pausing the video pauses the script. Everything is local and decorative: nothing here sends data. Design space of the overlays: 1200x456 desktop, 360x440 compact; `--k` converts it to the real stage width. */
const BASE = '/assets/home-support/';
const PARTS = [`${BASE}parte1.mp4`, `${BASE}parte2.mp4`];
const POSTER = `${BASE}teaser/poster.jpg`;
const SCENE_SECONDS = 5;
const LAST_SCENE = 4;
const COMPACT_BELOW = 640;
const INTRO_MS = 2000;
/** The phone swap lasts 1500 ms and is out of sight from 450 to 675 ms: the scene changes in that window. */
const SWAP_DOWN_MS = 560;

const Play = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>;
const Pause = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>;
const Restart = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/></svg>;
const Sound = ({on}) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>{on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/> : <path d="m16 9.5 5 5m0-5-5 5"/>}</svg>;

const noop = () => {};
const TEASER_SEARCH = {mode: 'buy', area: 'Roma Norte', areas: ['Roma Norte'], propertyType: 'apartment', beds: 1, criteria: []};
// Same distribution the home budget picker draws (sale listings with 1+ bedrooms); the selected range is centered on its peak.
const BUDGET_BINS = priceDistribution(homes.filter(home => home.beds >= 1), 'buy', BUDGET_BAR_HEIGHTS.length);
const roundTo = (value, step) => Math.round(value / step) * step;
const BUDGET_SEARCH = {mode: 'buy', areas: [], beds: 1, propertyType: 'apartment',
  minBudget: roundTo(BUDGET_BINS.ceiling * .28, BUDGET_BINS.step), budget: roundTo(BUDGET_BINS.ceiling * .62, BUDGET_BINS.step)};

/** The colonia with the most sale listings that also has an outline on the map; its listings come first (their pins fall inside the map). */
const SALE = homes.filter(home => home.mode === 'buy' && !home.development);
const COUNTS = SALE.reduce((acc, home) => { if (placeFeature(home.area)) acc[home.area] = (acc[home.area] || 0) + 1; return acc; }, {});
const AREA = Object.keys(COUNTS).sort((a, b) => COUNTS[b] - COUNTS[a])[0] || 'Roma Norte';
const NEAR = SALE.filter(home => home.area === AREA);
const ORDERED = [...NEAR, ...SALE.filter(home => !NEAR.includes(home))];
// Pins sit inside the colonia's outline: sample points of a grid over its bounding box that are well inside the polygon (locations are decorative and approximate).
const PIN_COUNT = 11;
const inside = (point, ring) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > point[1]) !== (yj > point[1]) && point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi) hit = !hit; } return hit; };
const PIN_SPOTS = (() => {
  const geometry = placeFeature(AREA)?.geometry;
  const ring = geometry ? (geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates[0][0]) : null;
  if (!ring) return [];
  const xs = ring.map(c => c[0]), ys = ring.map(c => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Approximate position of a point in the 280x468 map frame (outline fitted with 36 px padding, Mercator y), to keep pins out from under the listing card (frame x < 126, y 98-370).
  const cosLat = Math.cos(((y0 + y1) / 2) * Math.PI / 180), fit = Math.min(208 / (x1 - x0), 396 / ((y1 - y0) / cosLat));
  const frame = ([lng, lat]) => [140 + (lng - (x0 + x1) / 2) * fit, 234 - (lat - (y0 + y1) / 2) / cosLat * fit];
  const clear = spot => { const [fx, fy] = frame(spot); return fx >= 166 || fy < 82 || fy > 392; };
  const dx = (x1 - x0) / 16, dy = (y1 - y0) / 28, spots = [];
  for (let r = 1; r < 28; r++) for (let c = 1; c < 16; c++) {
    const point = [x0 + c * dx, y0 + r * dy + (c % 2 ? dy * .25 : -dy * .25)];
    if (clear(point) && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([ox, oy]) => inside([point[0] + ox * dx * .45, point[1] + oy * dy * .45], ring))) spots.push(point);
  }
  // Greedy pick with a minimum gap (in map-frame px: a pill is about 64x28) so price pills never overlap, top to bottom.
  const picked = [];
  spots.sort((a, b) => b[1] - a[1]).forEach(spot => {
    const at = frame(spot);
    if (picked.length < PIN_COUNT && picked.every(other => { const to = frame(other); return Math.abs(to[1] - at[1]) >= 38 || Math.abs(to[0] - at[0]) >= 74; })) picked.push(spot);
  });
  return picked;
})();
const PIN_HOMES = ORDERED.slice(0, PIN_COUNT);
const PINS = PIN_SPOTS.map((coordinates, i) => ({id: PIN_HOMES[i % PIN_HOMES.length].id, coordinates, label: compactPrice(listingPrice(PIN_HOMES[i % PIN_HOMES.length]))}));

/** Overlay slot: `at` is the position in the design space, `s` the scale of the real component there, `compact` [x, y, scale] on phones, `exit` when it leaves (s after mount). */
function Spot({at, s = 1, compact, delay = 0, exit = 4.5, from = 'up', className = '', children}) {
  const [cx, cy, cs] = compact || [0, 0, 1];
  return <div className={`tz-o ${className}`} data-from={from} data-hide-compact={compact ? undefined : 'true'}
    style={{'--x': at[0], '--y': at[1], '--s': s, '--cx': cx, '--cy': cy, '--cs': cs, '--d': `${delay}s`, '--o': `${exit}s`}}>{children}</div>;
}

/** Drives timed steps from the video clock (seconds into the scene): pausing the video pauses the script. */
function useScript(clock, steps) {
  const ref = useRef(steps);
  ref.current = steps;
  useEffect(() => {
    let raf = 0, next = 0;
    const tick = () => {
      const now = clock();
      while (next < ref.current.length && now >= ref.current[next].at) ref.current[next++].run();
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [clock]);
}

/** The circle is the visitor's own pointer (it follows their mouse while it is over the section). The script never moves it: its "clicks" are taps that ripple on the element itself, so it is clear what is happening without a second pointer. */
function useCursor() {
  const ref = useRef(null);
  const tap = useCallback((target, anchor = [.5, .5]) => {
    const slot = ref.current?.parentElement;
    if (!slot || !target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = slot.getBoundingClientRect(), rect = target.getBoundingClientRect();
    if (!rect.width) return;
    const mark = document.createElement('i');
    mark.className = 'tz-tap';
    mark.style.left = `${rect.left - box.left + rect.width * anchor[0]}px`;
    mark.style.top = `${rect.top - box.top + rect.height * anchor[1]}px`;
    slot.appendChild(mark);
    window.setTimeout(() => mark.remove(), 700); // never left behind, whatever the animation does (paused clip, reduced motion)
  }, []);
  const click = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    node.classList.remove('is-click');
    void node.offsetWidth;
    node.classList.add('is-click');
  }, []);
  const follow = useCallback((clientX, clientY) => {
    const node = ref.current, layer = node?.parentElement;
    if (!node || !layer) return;
    const box = layer.getBoundingClientRect();
    node.style.opacity = '1';
    node.style.transform = `translate(${clientX - box.left}px,${clientY - box.top}px)`;
  }, []);
  const hide = useCallback(() => { if (ref.current) ref.current.style.opacity = '0'; }, []);
  return useMemo(() => ({ref, tap, click, follow, hide}), [tap, click, follow, hide]);
}
const Cursor = ({cursor}) => <div className="tz-cursor" ref={cursor.ref} aria-hidden="true"><i/></div>;
const visible = (root, selector) => [...root.querySelectorAll(selector)].filter(node => node.getBoundingClientRect().width > 0);

function Card({home, search, saved = false, onLike = noop}) {
  return <HouseCard home={home} search={search} saved={saved} onLike={onLike} onOpen={noop} contacted={false} visitLabel="Solicitar visita"/>;
}

/** Notifications that follow the four scenes (one per scene). */
const NOTES = [
  {title: 'Nuevos inmuebles para tu búsqueda', body: 'Encontramos opciones que coinciden con tu presupuesto.'},
  {title: 'Inmueble guardado en tu carpeta de favoritos', body: 'Lo encuentras cuando quieras en Favoritos.'},
  {title: 'Visita solicitada', body: 'Enviamos tu solicitud a la inmobiliaria.'},
  {title: 'Propuesta aceptada', body: 'La inmobiliaria aceptó tu propuesta.'},
];

/** The pointer's script over the whole 20 s cycle (both clips). Each step is an absolute state, so seeking to any scene lands on the right one. */
/** Time the white pins need to come in after the map is drawn (their delay plus stagger plus the pop). */
const PINS_IN_MS = 1000 + PIN_COUNT * 110 + 450;
const IDLE = {beds: 1, pin: false, card: false, saved: false, visit: false};
const SCRIPT = [
  [0, {}, null],
  [2.6, {pin: true}, null],
  [3.2, {card: true}, null],
  [4.1, {beds: 2}, 'beds', true],
  [4.6, {beds: 3}, 'beds', true],
  [6.3, {saved: true}, 'heart', true],
  [11.2, {visit: true}, 'visit', true],
].reduce((list, [at, patch, target, click]) => {
  const state = {...(list.length ? list[list.length - 1].state : IDLE), ...patch};
  return [...list, {at, state, target, click}];
}, []);
const SETTLED = SCRIPT[SCRIPT.length - 1].state;

/** One load of floating elements that stays through both clips: price and bedrooms on the left, the open map with the listing card on the right, notifications in the middle. */
function Floating({say, list, search, clock, reduced, compact = false}) {
  const layer = useRef(null);
  const cursor = useCursor();
  const [state, setState] = useState(reduced ? SETTLED : IDLE);
  // What the visitor changes with their own mouse (budget, bedrooms, favorites, which pin is open); it wins over the script while the mouse is over the section and is dropped when it leaves.
  const [over, setOver] = useState({});
  // The map draws its pins only after its first frame (tiles included): the black pin and the card wait for the white pins to be in, however long the map takes.
  const [gate, setGate] = useState({pin: false, card: false});
  const readyAt = useRef(0);
  const home = PIN_HOMES.find(allowsVisitScheduling) || list[0];
  const shown = (over.pin && PIN_HOMES.find(item => item.id === over.pin)) || home;
  const showCard = (state.card && gate.card) || !!over.pin;
  const beds = over.beds ?? state.beds;
  const likedNow = over.saved && shown.id in over.saved ? over.saved[shown.id] : shown.id === home.id && state.saved;
  const like = item => setOver(current => ({...current, saved: {...current.saved, [item.id]: !(current.saved && item.id in current.saved ? current.saved[item.id] : item.id === home.id && state.saved)}}));
  const find = key => {
    const root = layer.current;
    if (!root) return null;
    if (key === 'beds') return root.querySelector('.tz-beds .room-stepper-controls button:last-child');
    if (key === 'heart') return visible(root, '.tz-listing .discovery-like')[0];
    return visible(root, '.tz-listing .discovery-visit')[0];
  };
  // Mouse over the section: the circle follows the visitor's pointer (and ripples on their clicks); the native arrow is hidden meanwhile.
  useEffect(() => {
    const stage = layer.current?.closest('.tz-stage'), figure = layer.current?.closest('.home-teaser');
    if (!stage || !figure) return undefined;
    const inertLayer = stage.querySelector('.tz-floating-layer');
    const move = event => { if (event.pointerType !== 'mouse') return; figure.dataset.user = 'true'; inertLayer?.removeAttribute('inert'); cursor.follow(event.clientX, event.clientY); };
    const leave = () => { delete figure.dataset.user; inertLayer?.setAttribute('inert', ''); cursor.hide(); setOver({}); };
    const down = event => { if (event.pointerType === 'mouse') cursor.click(); };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerleave', leave);
    document.documentElement.addEventListener('mouseleave', leave); // the mouse left the window
    window.addEventListener('blur', leave);
    stage.addEventListener('pointerdown', down);
    return () => { stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerleave', leave); document.documentElement.removeEventListener('mouseleave', leave); window.removeEventListener('blur', leave); stage.removeEventListener('pointerdown', down); delete figure.dataset.user; };
  }, [cursor]);
  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0, last = -1;
    const tick = () => {
      const now = clock();
      if (!readyAt.current && layer.current?.querySelector('.region-map[data-ready]')) readyAt.current = performance.now();
      const age = readyAt.current ? performance.now() - readyAt.current : -1;
      const open = {pin: age >= PINS_IN_MS, card: age >= PINS_IN_MS + 600};
      setGate(current => (current.pin === open.pin && current.card === open.card ? current : open));
      let index = 0;
      while (index + 1 < SCRIPT.length && now >= SCRIPT[index + 1].at) index++;
      if (index !== last) {
        const step = SCRIPT[index];
        const natural = index === last + 1;
        last = index;
        setState(step.state);
        // A scripted click only shows when the clip plays through it (not when seeking to a scene).
        if (step.click && natural) raf = requestAnimationFrame(() => {
          const target = find(step.target);
          cursor.tap(target, step.target === 'visit' ? [.9, .5] : undefined);
          if (step.target === 'visit') { target?.classList.remove('is-press'); void target?.offsetWidth; target?.classList.add('is-press'); }
        });
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [clock, reduced]);
  return <div className="tz-scene" ref={layer}>
    {!compact && <>
    <Spot at={[28, 100]} s={.58} compact={[-118, 90, .34]} from="left" delay={.3} exit={3600} className="tz-budget">
      <div className="tz-pop"><BudgetPicker search={{...BUDGET_SEARCH, ...over.budget}} onChange={values => setOver(current => ({...current, budget: {...current.budget, ...values}}))} say={say}/></div>
    </Spot>
    <Spot at={[28, 286]} s={.58} compact={[-118, 198, .34]} from="left" delay={.6} exit={3600} className="tz-beds">
      <div className="tz-pop tz-beds-pop"><Stepper label={say('Quartos', 'Recámaras')} value={beds} min={1} max={10} decrease={say('Reduzir quartos', 'Reducir recámaras')} increase={say('Aumentar quartos', 'Aumentar recámaras')} onChange={value => setOver(current => ({...current, beds: value}))}/></div>
    </Spot>
    <Spot at={[927, 0]} s={.975} compact={[290, 40, .5]} from="right" delay={.2} exit={3600} className="tz-map-spot">
      <div className="tz-glass"><div className="tz-map"><Suspense fallback={null}><RegionMap area={AREA} language="es-MX" padding={36} pins={PINS} activePin={over.pin || (state.pin && gate.pin ? home?.id : null)} onPinClick={id => setOver(current => ({...current, pin: id}))}/></Suspense></div></div>
    </Spot>
    {showCard && shown && <Spot key={`card-${shown.id}`} at={[872, 96]} s={.6} compact={[290, 72, .38]} from="up" exit={3600} className="tz-listing tz-pop-in"><Card home={shown} search={search} saved={!!likedNow} onLike={like}/></Spot>}
    </>}
    <div className="tz-cursor-slot"><Cursor cursor={cursor}/></div>
  </div>;
}

/** Confetti burst behind the phone on the last scene: fixed (seeded) pieces so every replay looks the same. Distances are in the 1200x456 design space. */
const CONFETTI_COLORS = ['#ff553b', '#07358f', '#ff8fb1', '#ffc533', '#2fbf8f', '#8a6bff'];
const CONFETTI = (() => {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({length: 56}, (_, i) => {
    const angle = (-170 + rand() * 160) * Math.PI / 180, reach = 190 + rand() * 330;
    return {dx: Math.round(Math.cos(angle) * reach * 1.15), dy: Math.round(Math.sin(angle) * reach * .8), fall: Math.round(110 + rand() * 170), rot: Math.round(180 + rand() * 540) * (i % 2 ? 1 : -1),
      delay: Math.round(rand() * 180), size: Math.round(7 + rand() * 7), round: i % 3 === 0, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]};
  });
})();
function Confetti() {
  return <div className="tz-confetti" aria-hidden="true">
    {CONFETTI.map((piece, i) => <i key={i} style={{'--dx': piece.dx, '--dy': piece.dy, '--fall': piece.fall, '--rot': `${piece.rot}deg`, '--cd': `${piece.delay}ms`, '--cs': piece.size, '--cc': piece.color, borderRadius: piece.round ? '50%' : '2px'}}/>)}
  </div>;
}

/** The notifications are the scene selector: tapping one jumps to its scene. */
// Distance of each note from the active one (same wheel as the guest benefits of the home): active (0), next (1), next-next (2), previous (-1).
const wheelOffset = (index, active) => [0, 1, 2, -1][(index - active + NOTES.length) % NOTES.length];
// Before the first pass through the flow the list is linear (nothing above the first note, nothing below the last); it only becomes endless afterwards.
const linearOffset = (index, active) => { const d = index - active; return d >= 2 ? 2 : d <= -2 ? -2 : d; };
function Notices({t, scene, reduced, onSelect}) {
  const note = reduced ? 0 : scene - 1;
  const previous = useRef({});
  const lastScene = useRef(scene);
  const looped = useRef(false);
  if (lastScene.current === LAST_SCENE && scene !== LAST_SCENE) looped.current = true;
  useEffect(() => { lastScene.current = scene; }, [scene]);
  const offsetOf = looped.current ? wheelOffset : linearOffset;
  const root = useRef(null);
  const live = useRef({scene, onSelect});
  live.current = {scene, onSelect};
  // Scrolling the wheel/trackpad over the notifications steps through the scenes instead of scrolling the page; throttled so one flick moves one step (as the benefits wheel of the home). Dragging a finger vertically does the same on touch screens.
  useEffect(() => {
    const node = root.current;
    if (!node) return undefined;
    const step = dir => { const next = live.current.scene + dir; if (next < 1 || next > NOTES.length) { if (looped.current) live.current.onSelect(next < 1 ? NOTES.length : 1); return; } live.current.onSelect(next); };
    let last = 0, sum = 0, startY = null, moved = false;
    const onWheel = event => {
      if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
      const edge = event.deltaY > 0 ? live.current.scene >= NOTES.length : live.current.scene <= 1;
      if (edge && !looped.current) return; // first pass: at the ends the page scrolls again
      event.preventDefault();
      sum += event.deltaY;
      const now = performance.now();
      if (Math.abs(sum) < 24 || now - last < 420) return;
      const dir = sum > 0 ? 1 : -1;
      sum = 0; last = now;
      step(dir);
    };
    const down = event => { if (event.pointerType === 'mouse') return; startY = event.clientY; moved = false; };
    const move = event => {
      if (startY === null) return;
      const dy = event.clientY - startY;
      if (Math.abs(dy) < 36) return;
      moved = true; startY = event.clientY;
      step(dy < 0 ? 1 : -1);
    };
    const up = () => { startY = null; };
    const click = event => { if (moved) { event.stopPropagation(); event.preventDefault(); moved = false; } };
    node.addEventListener('wheel', onWheel, {passive: false});
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    node.addEventListener('click', click, true);
    return () => {
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      node.removeEventListener('click', click, true);
    };
  }, []);
  // A note that wraps from the top of the wheel to the bottom jumps and fades in instead of sweeping across the others.
  const wrapped = {};
  NOTES.forEach((item, index) => { const was = previous.current[item.title]; wrapped[item.title] = was !== undefined && Math.abs(offsetOf(index, note) - was) > 2; });
  useEffect(() => { NOTES.forEach((item, index) => { previous.current[item.title] = offsetOf(index, note); }); }, [note]);
  return <div className="tz-scene tz-notes-layer">
    <Spot at={[469, 397]} s={.75} compact={[54, 270, .72]} from="up" delay={2.4} exit={3600} className="tz-notice">
      <div className="tz-notes" ref={root}>
        {NOTES.map((item, i) => {
          const offset = offsetOf(i, note);
          return <button type="button" key={item.title} className="tz-note" data-offset={offset} data-wrap={wrapped[item.title] || undefined} aria-label={t(item.title)} aria-current={offset === 0 ? 'step' : undefined} tabIndex={offset === 0 || Math.abs(offset) === 1 ? undefined : -1} onClick={() => onSelect(i + 1)}>
            <span className="tz-notif-logo"><img src="/assets/home-support/teaser/note-key.svg" alt="" width="40" height="40"/></span>
            <span className="tz-notif-body"><b>{t(item.title)}</b><p>{t(item.body)}</p></span>
          </button>;
        })}
      </div>
    </Spot>
  </div>;
}

export function HomeTeaser() {
  const {t, language} = useLanguage();
  const say = (pt, es) => (language === 'pt-BR' ? pt : es);
  const list = ORDERED;
  const search = TEASER_SEARCH;
  const frame = useRef(null);
  const videos = useRef([null, null]);
  const introTimer = useRef(null);
  const manualPause = useRef(false);
  const enteredRef = useRef(false);
  const readyRef = useRef(false);
  const focusRef = useRef(false);
  const [scene, setScene] = useState(1);
  const [swap, setSwap] = useState(null);
  const [part, setPart] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [entered, setEntered] = useState(false);
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(true);
  const [reduced, setReduced] = useState(false);
  const reducedRef = useRef(false);
  reducedRef.current = reduced;
  const [metrics, setMetrics] = useState({k: 1, compact: false});
  const live = useRef({part: 0, scene: 1});
  live.current = {part, scene};
  // The phone goes down carrying the scene that ends and comes back up carrying the new one: the change itself happens while the phone is out of sight (alternating the animation name restarts it).
  const triggerSwap = useCallback(() => setSwap(current => (current === 'a' ? 'b' : 'a')), []);
  const jumpTimer = useRef(0);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Reduced motion: no intro and no autoplay; the first scene is shown as it ends.
  useEffect(() => {
    if (!reduced) return;
    enteredRef.current = true; readyRef.current = true;
    setEntered(true); setReady(true);
  }, [reduced]);

  useEffect(() => {
    const node = frame.current;
    if (!node) return undefined;
    const measure = () => {
      const width = node.clientWidth || 1200;
      const compact = width < COMPACT_BELOW;
      setMetrics({k: compact ? Math.min(width / 360, 1.2) : width / 1200, compact});
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

    const startPart = useCallback((index, fromStart = true) => {
    const video = videos.current[index];
    if (!video) return;
    if (fromStart) video.currentTime = 0;
    setPart(index);
    setPlaying(true);
    video.muted = muted;
    const attempt = video.play();
    if (attempt && attempt.catch) attempt.catch(() => setPlaying(false));
  }, [muted]);

  const play = useCallback(() => {
    manualPause.current = false;
    setPlaying(true);
    const video = videos.current[part];
    if (video) { video.muted = muted; const attempt = video.play(); if (attempt && attempt.catch) attempt.catch(() => setPlaying(false)); }
  }, [muted, part]);

  const pause = useCallback(() => {
    setPlaying(false);
    videos.current.forEach(video => video && video.pause());
  }, []);

  /** First time at least 40% is on screen: the rectangle loads, the phone rises, then the clips start. After that it plays while visible. */
  useEffect(() => {
    const node = frame.current;
    if (!node || reduced) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= .4) {
        if (!enteredRef.current) {
          enteredRef.current = true;
          setEntered(true);
          introTimer.current = window.setTimeout(() => { readyRef.current = true; setReady(true); if (!manualPause.current) play(); }, INTRO_MS);
        } else if (readyRef.current && !manualPause.current) play();
      } else if (readyRef.current) pause();
    }, {threshold: [0, .4, .7]});
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced, play, pause]);

  useEffect(() => () => window.clearTimeout(introTimer.current), []);

  /** Seconds into the current scene, from the video itself. */
  const clock = useCallback(() => {
    const {part: p} = live.current;
    const video = videos.current[p];
    return video ? p * SCENE_SECONDS * 2 + video.currentTime : 0;
  }, []);

  /** Jump to a scene (1-5): scenes 1-2 are the first clip, 3-4 the second, 5 the closing card. */
  const goTo = useCallback(n => {
    const apply = () => {
      const index = n <= 2 ? 0 : 1;
      videos.current.forEach((video, i) => { if (video && i !== index) video.pause(); });
      const video = videos.current[index];
      if (!video) return;
      video.currentTime = n % 2 === 0 ? SCENE_SECONDS : 0;
      setPart(index);
      setScene(n);
      if (!manualPause.current) {
        setPlaying(true);
        video.muted = muted;
        const attempt = video.play();
        if (attempt && attempt.catch) attempt.catch(() => setPlaying(false));
      }
    };
    if (n === live.current.scene || !readyRef.current || reducedRef.current) { apply(); return; }
    window.clearTimeout(jumpTimer.current);
    triggerSwap();
    jumpTimer.current = window.setTimeout(apply, SWAP_DOWN_MS);
  }, [muted, triggerSwap]);

  // Scenes change on the clip's clock (every 5 s): the phone starts going down just before the boundary so it is out of sight exactly when the scene changes.
  useEffect(() => {
    let raf = 0, fired = -1;
    const tick = () => {
      const video = videos.current[live.current.part];
      if (readyRef.current && video && !video.paused) {
        const t = clock();
        if (t < 1) fired = -1;
        const boundary = (Math.floor(t / SCENE_SECONDS) + 1) * SCENE_SECONDS;
        if (boundary - t <= SWAP_DOWN_MS / 1000 && fired !== boundary) { fired = boundary; triggerSwap(); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, triggerSwap]);
  useEffect(() => () => window.clearTimeout(jumpTimer.current), []);

  function onTime(index) {
    const video = videos.current[index];
    if (!video || index !== part) return;
    const next = index * 2 + (video.currentTime >= SCENE_SECONDS ? 2 : 1);
    setScene(prev => (prev === next ? prev : next));
  }

  function onEnded(index) {
    if (index === 0) { setScene(3); startPart(1); }
    else { setScene(1); setCycle(n => n + 1); startPart(0); }
  }

  function restartAll() {
    manualPause.current = false;
    setCycle(n => n + 1);
    goTo(1);
  }

  function togglePlay() {
    if (playing) { manualPause.current = true; pause(); }
    else play();
  }

  function toggleMuted() {
    const next = !muted;
    setMuted(next);
    videos.current.forEach(video => { if (video) video.muted = next; });
  }

  const activeScene = scene;

  /** The highlighted notification toggles pause/play; any other one jumps to its scene. */
  function selectNote(n) {
    if (n === activeScene && !reduced) togglePlay();
    else goTo(n);
  }

  return <figure className="home-teaser" ref={frame}
    data-compact={metrics.compact ? 'true' : undefined} data-playing={playing ? 'true' : 'false'} data-reduced={reduced ? 'true' : undefined}
    data-swap={swap || undefined} data-entered={entered ? 'true' : 'false'} data-ready={ready ? 'true' : 'false'} data-scene={activeScene}>
    <div className="tz-stage" style={{'--k': metrics.k}} role="group" aria-label={t('Video: tu búsqueda, de la primera idea a las llaves')}>
      {activeScene === LAST_SCENE && ready && !reduced && <Confetti key={`confetti-${cycle}-${activeScene}`}/>}
      <div className="tz-phone" aria-hidden="true">
        <div className="tz-screen">
          {PARTS.map((src, index) => <video key={src} ref={node => { videos.current[index] = node; }} src={src} poster={index === 0 ? POSTER : undefined}
            data-active={part === index ? 'true' : 'false'} muted={muted} playsInline preload="auto"
            onTimeUpdate={() => onTime(index)} onEnded={() => onEnded(index)} tabIndex={-1}/>)}
        </div>
      </div>
      <div className="tz-fade" aria-hidden="true"/>
      <div className="tz-layer tz-floating-layer" aria-hidden="true" inert>
        {ready && <Floating key={cycle} say={say} list={list} search={search} clock={clock} reduced={reduced} compact={metrics.compact}/>}
      </div>
      <div className="tz-layer">
        {ready && <Notices key={cycle} t={t} scene={activeScene} reduced={reduced} onSelect={selectNote}/>}
      </div>
    </div>
    <div className="tz-controls">
      <button type="button" onClick={restartAll} aria-label={t('Reiniciar video')}><Restart/></button>
      <button type="button" onClick={togglePlay} aria-label={playing ? t('Pausar video') : t('Reproducir video')}>{playing ? <Pause/> : <Play/>}</button>
      <button type="button" onClick={toggleMuted} aria-label={muted ? t('Activar sonido') : t('Silenciar video')} aria-pressed={!muted}><Sound on={!muted}/></button>
    </div>
    <figcaption className="tz-sr">{t('Defines presupuesto y recámaras, guardas un inmueble en el mapa, pides una visita y recibes la confirmación.')}</figcaption>
  </figure>;
}
