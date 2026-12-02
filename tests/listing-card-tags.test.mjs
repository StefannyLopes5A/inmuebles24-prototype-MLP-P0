import test from 'node:test';
import assert from 'node:assert/strict';
import {homes} from '../src/data.js';
import {marketFacts} from '../src/moraAnalysis.js';
import {advertiserFor} from '../src/listingAdvertiser.js';
import {allowsVisitScheduling, listingTier} from '../src/listingServices.js';
import {listingCardTags, agencyTopService, LISTING_TAG_LIMIT} from '../src/listingCardTags.js';

test('agency top service starts at 4.7', () => {
  assert.equal(agencyTopService(4.6), false);
  assert.equal(agencyTopService(4.7), true);
});

test('listing card tags respect max two slots', () => {
  const home = homes.find(item => item.video) || homes[0];
  const tags = listingCardTags(home, {language:'pt-BR'});
  assert.ok(tags.length <= LISTING_TAG_LIMIT);
});

test('contacted reserves one tag slot', () => {
  const home = homes[0];
  const full = listingCardTags(home, {language:'pt-BR', contacted:false});
  const withContact = listingCardTags(home, {language:'pt-BR', contacted:true});
  assert.ok(withContact.length <= full.length);
});

test('price drop and high demand have their own pills, not tag slots', () => {
  for (const home of homes.filter(item => !item.development)) {
    const ids = listingCardTags(home, {language:'es-MX', max:9}).map(tag => tag.id);
    assert.ok(!ids.includes('demand') && !ids.includes('drop'), home.id);
  }
});

test('no tag carries a characteristic of the property', () => {
  for (const home of homes) {
    const ids = listingCardTags(home, {language:'es-MX', max:9, returning:true, viewed:true}).map(tag => tag.id);
    assert.ok(ids.every(id => ['match', 'signal', 'viewed', 'visit', 'new', 'tier'].includes(id)), home.id);
  }
});

test('the placement tag is always kept and Simples listings have none', () => {
  for (const home of homes) {
    const tags = listingCardTags(home, {language:'es-MX', returning:true, viewed:true});
    assert.equal(tags.some(tag => tag.id === 'tier'), !listingTier(home).simple, home.id);
    assert.ok(tags.length <= LISTING_TAG_LIMIT);
  }
});

test('Nuevo only for returning visitors, Visualizado only after opening, Visita online only with scheduling', () => {
  const fresh = homes.filter(item => marketFacts(item).days <= 14);
  assert.ok(fresh.length > 0);
  for (const home of fresh) {
    assert.ok(!listingCardTags(home, {language:'es-MX', max:9}).some(tag => tag.id === 'new'), home.id);
    assert.ok(listingCardTags(home, {language:'es-MX', max:9, returning:true}).some(tag => tag.id === 'new'), home.id);
  }
  const home = homes[0];
  assert.ok(!listingCardTags(home, {language:'es-MX', max:9}).some(tag => tag.id === 'viewed'));
  assert.ok(listingCardTags(home, {language:'es-MX', max:9, viewed:true}).some(tag => tag.id === 'viewed'));
  for (const item of homes) {
    assert.equal(listingCardTags(item, {language:'es-MX', max:9}).some(tag => tag.id === 'visit'), allowsVisitScheduling(item), item.id);
  }
});

test('Match perfecto needs every filter met and a top-rated agency', () => {
  for (const home of homes) {
    const ids = listingCardTags(home, {language:'es-MX', max:9, search:{mode:home.mode}}).map(tag => tag.id);
    if (ids.includes('match')) assert.ok(agencyTopService(advertiserFor(home).rating), home.id);
  }
});

test('visitFirst puts Visita online ahead of every other tag, next to the tier', async () => {
  const {homes} = await import('../src/data.js');
  const {allowsVisitScheduling} = await import('../src/listingServices.js');
  const home = homes.find(item => allowsVisitScheduling(item));
  const tags = listingCardTags(home, {search:{mode:home.mode === 'rent' ? 'rent' : 'buy'}, visitFirst:true, signal:'Mejor precio', viewed:true});
  assert.equal(tags[0].id, 'visit');
  assert.ok(tags.length <= 2);
});
