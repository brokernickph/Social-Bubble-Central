'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeBar, barThickness, peekPx, barVars, barServices, BAR_DEFAULTS } = require('../renderer/barlayout.js');

test('missing or broken bar settings fall back to the defaults', () => {
  for (const v of [undefined, null, 'x', 42, {}]) assert.deepEqual(normalizeBar(v), BAR_DEFAULTS);
  const b = normalizeBar({ size: 'huge', spacing: 3, badges: 'stars', style: 'neon', peek: '', show: 'all' });
  assert.deepEqual(b, BAR_DEFAULTS);
});

test('only "false" hides a bar item; unknown items are dropped', () => {
  const b = normalizeBar({ show: { add: false, ghost: 0, settings: null, junk: true } });
  assert.equal(b.show.add, false);
  assert.equal(b.show.ghost, true);
  assert.equal(b.show.settings, true);
  assert.equal('junk' in b.show, false);
});

test('medium keeps the original 84px rail; sizes grow the bar', () => {
  assert.equal(barThickness(null), 84);
  assert.equal(barThickness({ size: 'small' }), 74);
  assert.equal(barThickness({ size: 'xl' }), 104);
  assert.equal(peekPx({ peek: 'thin' }), 6);
  assert.equal(peekPx({}), 12);
});

test('bar CSS variables follow the size and spacing', () => {
  const v = barVars({ size: 'large', spacing: 'roomy' });
  assert.equal(v['--rail-w'], '94px');
  assert.equal(v['--bubble-size'], '58px');
  assert.equal(v['--bar-gap'], '16px');
});

test('services hidden from the bar are left out of it', () => {
  const s = [{ id: 'a' }, { id: 'b', hideFromBar: true }, { id: 'c' }];
  assert.deepEqual(barServices(s).map((x) => x.id), ['a', 'c']);
  assert.deepEqual(barServices(undefined), []);
});
