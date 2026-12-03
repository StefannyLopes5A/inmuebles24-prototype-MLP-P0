import test from 'node:test';
import assert from 'node:assert/strict';
import {homes} from '../src/data.js';
import {allowsVisitScheduling, tierTag, propertyTypeLabel, listingTier, sortByTier, orderPagesByTier, mixVisitListings, marketplaceOnTop, withMarketExtras, visitDays, visitDayLabel, visitDayAvailable, visitDayParts, visitMessage, VISIT_TIMES} from '../src/listingServices.js';
import {prototypeResults, normalizeSearch} from '../src/journey.js';
import {resultsPageSize} from '../src/resultsPager.js';

const say = (br, es) => es;
const catalog = homes.filter(home => !home.development);

test('visit scheduling and placement are stable per listing', () => {
  for (const home of catalog) {
    assert.equal(allowsVisitScheduling(home), allowsVisitScheduling({...home}));
    assert.deepEqual(listingTier(home), listingTier({...home}));
  }
  assert.ok(catalog.some(allowsVisitScheduling) && catalog.some(home => !allowsVisitScheduling(home)));
});

test('developments never offer online scheduling or paid placement', () => {
  for (const home of homes.filter(item => item.development)) {
    assert.equal(allowsVisitScheduling(home), false);
    assert.equal(listingTier(home).rank, 4);
    assert.equal(listingTier(home).super || listingTier(home).premier, false);
  }
});

test('placement tags: Superdestacado or Destacado, the crown for Premiere, none for Simples', () => {
  const kinds = new Set();
  for (const home of catalog) {
    const tag = tierTag(home, say);
    const tier = listingTier(home);
    if (tier.simple) { assert.equal(tag, null, home.id); kinds.add('simple'); continue; }
    kinds.add(tag.kind);
    assert.equal(tag.label, tier.super ? 'Superdestacado' : 'Destacado', home.id);
    assert.equal(tag.crown, tier.premier);
  }
  assert.deepEqual([...kinds].sort(), ['featured', 'premier-featured', 'premier-super', 'simple', 'super']);
});

test('the line above the price is the property type, never the tier or the operation', () => {
  for (const home of catalog) {
    const label = propertyTypeLabel(home, say);
    assert.ok(['Departamento', 'Penthouse', 'Loft', 'Casa'].includes(label), home.id);
  }
});

test('tier hierarchy: Superdestacado premiere, Superdestacado, Destacado premiere, Destacado, Simples', () => {
  const ranks = {};
  for (const home of catalog) {
    const tier = listingTier(home);
    assert.equal(tier.rank, tier.super ? (tier.premier ? 1 : 2) : tier.featured ? (tier.premier ? 3 : 4) : 5);
    assert.ok(!tier.premier || tier.super || tier.featured, 'Premiere never sits on a Simples');
    ranks[tier.rank] = true;
  }
  assert.deepEqual(Object.keys(ranks), ['1', '2', '3', '4', '5']);
  const sorted = sortByTier(catalog);
  assert.deepEqual(sorted.map(home => listingTier(home).rank), sorted.map(home => listingTier(home).rank).sort((a, b) => a - b));
  // Stable inside a tier.
  const sameTier = sorted.filter(home => listingTier(home).rank === 4).map(home => home.id);
  assert.deepEqual(sameTier, catalog.filter(home => listingTier(home).rank === 4).map(home => home.id));
});

test('each results page is ordered by tier, so a Destacado never sits above a Súper destacado on its page', () => {
  const items = sortByTier(prototypeResults(normalizeSearch({mode:'buy'})));
  const mixed = orderPagesByTier(mixVisitListings(sortByTier(withMarketExtras(items, {mode:'buy'})), 32, 0.2), 32);
  for (let start = 0; start < mixed.length; start += 32) {
    const ranks = mixed.slice(start, start + 32).map(home => listingTier(home).rank);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  }
});

test('the first page holds 40% of listings with visit scheduling and keeps every listing once', () => {
  for (const columns of [1, 2, 3, 4]) {
    const size = resultsPageSize(columns);
    const items = prototypeResults(normalizeSearch({mode:'buy'}));
    const mixed = mixVisitListings(items, size);
    assert.equal(mixed.length, items.length);
    assert.equal(new Set(mixed.map(home => home.id)).size, items.length);
    const page = mixed.slice(0, size);
    const target = Math.round(Math.min(size, items.length) * 0.4);
    const available = items.filter(allowsVisitScheduling).length;
    if (available >= target) assert.ok(page.filter(allowsVisitScheduling).length >= target, `${columns} columns`);
  }
});

test('visit slots start tomorrow, span a week and read as local dates', () => {
  const days = visitDays(new Date(2027, 0, 30, 23, 30));
  assert.equal(days.length, 7);
  assert.equal(days[0], '2027-01-31');
  assert.equal(days[1], '2027-02-01');
  assert.match(visitDayLabel('2027-02-01', 'es-MX'), /1/);
  assert.equal(VISIT_TIMES[0], '08:00');
  assert.equal(VISIT_TIMES[1], '08:15');
  assert.equal(VISIT_TIMES.at(-1), '18:00');
  assert.ok(VISIT_TIMES.every(time => /^\d\d:(00|15|30|45)$/.test(time)));
  assert.equal(visitDayAvailable('2027-02-06'), false, 'saturday');
  assert.equal(visitDayAvailable('2027-02-07'), false, 'sunday');
  assert.equal(visitDayAvailable('2027-02-08'), true, 'monday');
  assert.deepEqual(visitDayParts('2027-02-02', 'pt-BR'), {weekday:'Ter', day:'2', month:'Fev'});
});

test('the scheduling message carries the slot and passes contact validation', async () => {
  const {contactValidation} = await import('../src/contactFlow.js');
  const home = catalog[0];
  const message = visitMessage({home, date:'2027-02-01', time:'10:00', language:'pt-BR'});
  assert.match(message, /10:00/);
  assert.match(message, new RegExp(home.listingId));
  assert.deepEqual(contactValidation({profile:{name:'Teste', phone:'+52 55 1234 5678'}, channel:'whatsapp', message}), {});
});

test('the marketplace share holds at 20%, 40% and 60% of the first page', () => {
  for (const share of [0.2, 0.4, 0.6]) {
    const items = prototypeResults(normalizeSearch({mode:'buy'}));
    const size = resultsPageSize(4);
    const mixed = mixVisitListings(withMarketExtras(items, {mode:'buy'}), size, share);
    assert.equal(new Set(mixed.map(home => home.id)).size, mixed.length);
    const onPage = mixed.slice(0, size).filter(allowsVisitScheduling).length;
    assert.equal(onPage, Math.round(size * share), `${share}`);
  }
});

test('only-with-visit search keeps just listings that allow scheduling', () => {
  const all = prototypeResults(normalizeSearch({mode:'buy'}));
  const only = prototypeResults(normalizeSearch({mode:'buy', visit:'only'}));
  assert.ok(only.length > 0 && only.length < all.length + 1);
  assert.ok(only.every(allowsVisitScheduling));
  assert.equal(normalizeSearch({visit:'any'}).visit, undefined);
});

test('marketplace on top fills the first two rows with scheduling listings and keeps every listing once', () => {
  for (const columns of [1, 2, 3, 4]) {
    const items = prototypeResults(normalizeSearch({mode:'buy'}));
    const ordered = marketplaceOnTop(items, columns);
    assert.equal(ordered.length, items.length);
    assert.equal(new Set(ordered.map(home => home.id)).size, items.length);
    const top = ordered.slice(0, columns * 2);
    assert.ok(top.every(allowsVisitScheduling), `${columns} columns: top rows`);
    const common = items.filter(home => !allowsVisitScheduling(home)).length;
    assert.ok(ordered.slice(columns * 2, columns * 2 + common).every(home => !allowsVisitScheduling(home)), `${columns} columns: rows after`);
  }
});

test('online visit scheduling exists only on Súper destacados, and not on all of them', () => {
  for (const home of catalog) {
    if (allowsVisitScheduling(home)) assert.equal(listingTier(home).super, true, home.id);
  }
  for (const mode of ['buy', 'rent']) {
    const group = catalog.filter(home => home.mode === mode);
    const supers = group.filter(home => listingTier(home).super);
    assert.equal(supers.length, Math.round(group.length * 0.6), `${mode} supers`);
    assert.equal(group.filter(allowsVisitScheduling).length, Math.round(group.length * 0.44), `${mode} with visit`);
    assert.ok(supers.some(allowsVisitScheduling) && supers.some(home => !allowsVisitScheduling(home)), `${mode}: some supers have it and some do not`);
  }
});

test('the 20, 40 and 60% pages mix Súper destacados with and without scheduling', () => {
  for (const share of [0.2, 0.4, 0.6]) {
    const items = sortByTier(prototypeResults(normalizeSearch({mode:'buy'})));
    const page = orderPagesByTier(mixVisitListings(sortByTier(withMarketExtras(items, {mode:'buy'})), 32, share), 32).slice(0, 32);
    const supers = page.filter(home => listingTier(home).super);
    assert.ok(supers.some(allowsVisitScheduling) && supers.some(home => !allowsVisitScheduling(home)), `${share}`);
  }
});

test('within a tier the pages interleave Súper destacados with and without scheduling from the first rows', () => {
  for (const share of [0.4, 0.6]) {
    const items = sortByTier(prototypeResults(normalizeSearch({mode:'buy'})));
    const page = orderPagesByTier(mixVisitListings(sortByTier(withMarketExtras(items, {mode:'buy'})), 32, share), 32).slice(0, 32);
    const supers = page.filter(home => listingTier(home).rank === 2);
    const firstRow = supers.slice(0, 4);
    assert.ok(firstRow.some(allowsVisitScheduling) && firstRow.some(home => !allowsVisitScheduling(home)), `${share}`);
  }
});
