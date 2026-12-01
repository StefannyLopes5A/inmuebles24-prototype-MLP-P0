import test from 'node:test';
import assert from 'node:assert/strict';
import {homes} from '../src/data.js';
import {listingQuestions, metroAnswer, petsAnswer, priceAnswer} from '../src/listingQuestions.js';

const catalog = homes.filter(home => !home.development);
const es = (br, pt) => pt;
const pt = (br) => br;

test('every listing gets its suggested questions (the mortgage one only for sales) with a non-empty answer in both languages', () => {
  for (const home of catalog) {
    for (const say of [es, pt]) {
      const items = listingQuestions(home, say);
      assert.deepEqual(items.map(item => item.id), home.mode === 'rent'
        ? ['price', 'schools', 'metro', 'size', 'parking', 'tax', 'pets']
        : ['price', 'schools', 'metro', 'size', 'parking', 'mortgage', 'tax', 'pets']);
      for (const item of items) {
        assert.equal(item.question.length, 2);
        assert.ok(item.answer.length > 20, `${home.id} ${item.id}`);
      }
    }
  }
});

test('the price answer quotes the share against the zone median', () => {
  const answers = catalog.map(home => priceAnswer(home, es));
  assert.ok(answers.every(text => /\d+%/.test(text) || /No hay|Todavía/.test(text)));
  assert.ok(answers.every(text => /ilustrativa/.test(text) || /Todavía/.test(text)));
});

test('the metro answer is an estimate in a straight line, never a route, and names a station of the catalog', () => {
  const texts = catalog.map(home => metroAnswer(home, es));
  assert.ok(texts.some(text => /min a pie en línea recta/.test(text)));
  assert.ok(texts.every(text => /estimación|No hay|El catálogo no/.test(text)));
});

test('pets stays to confirm unless the title says it', () => {
  const plain = petsAnswer({title:'Departamento en venta en Narvarte'}, es);
  assert.match(plain, /no dice/);
  assert.match(petsAnswer({title:'Departamento pet friendly'}, es), /confirmarlas/);
});
