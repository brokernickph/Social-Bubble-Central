'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { glyphColor, initials, iconFit } = require('../renderer/svc-icon.js');
const { LOGOS } = require('../renderer/logos.js');
const { CATALOG } = require('../renderer/catalog.js');

test('bundled logos cover the catalog (except brands simple-icons lacks)', () => {
  const missing = CATALOG.map((c) => c.type).filter((t) => !LOGOS[t]);
  // brands simple-icons doesn't carry use the downloaded favicon instead
  assert.deepEqual(missing.sort(), ['dingtalk', 'googlevoice', 'linkedin', 'slack', 'teams', 'teamslive']);
  for (const [type, logo] of Object.entries(LOGOS)) {
    assert.match(logo.path, /^[Mm]/, `${type} path`);
  }
});

test('glyphColor picks a readable glyph colour', () => {
  assert.equal(glyphColor('#FFFC00'), '#111318');   // Snapchat yellow → dark glyph
  assert.equal(glyphColor('#5865F2'), '#fff');      // Discord blurple → white
  assert.equal(glyphColor('#25D366'), '#fff');
  assert.equal(glyphColor('nope'), '#fff');
});

test('initials', () => {
  assert.equal(initials('Sam'), 'S');
  assert.equal(initials('Priya Shah'), 'PS');
  assert.equal(initials('#design team'), 'DT');
  assert.equal(initials('  '), '?');
});

// ---- downloaded icons, fitted to the bubble ----
const canvas = (size, paint) => {
  const d = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = paint(x, y);
    if (c) d.set([...c, 255], (y * size + x) * 4);
  }
  return [d, size, size];
};
const BLUE = [0, 119, 181], WHITE = [255, 255, 255];
const inBox = (x, y, a, b) => x >= a && x < b && y >= a && y < b;

test('a badge with its own square or round outline gives up its shape (LinkedIn, DingTalk)', () => {
  const square = iconFit(...canvas(64, (x, y) => (inBox(x, y, 20, 44) ? WHITE : inBox(x, y, 4, 60) ? BLUE : null)));
  assert.deepEqual(square, { kind: 'tile', color: '#0077b5', box: [20, 20, 24, 24] });
  const round = iconFit(...canvas(64, (x, y) => (inBox(x, y, 20, 44) ? WHITE : Math.hypot(x - 31.5, y - 31.5) < 32 ? BLUE : null)));
  assert.deepEqual(round, { kind: 'tile', color: '#0077b5', box: [20, 20, 24, 24] });
});

test('a solid picture without a plain outline fills the bubble', () => {
  const r = iconFit(...canvas(32, (x, y) => (x < 16 ? BLUE : y < 16 ? WHITE : [200, 30, 30])));
  assert.equal(r.kind, 'cover');
  assert.deepEqual(r.box, [0, 0, 32, 32]);
  assert.equal(iconFit(...canvas(32, () => BLUE)).kind, 'cover');      // nothing drawn on it
});

test('a loose symbol stays whole, on a bubble it shows up against', () => {
  const plus = (c) => canvas(32, (x, y) => ((x > 11 && x < 20) || (y > 11 && y < 20) ? c : null));
  assert.deepEqual(iconFit(...plus(BLUE)), { kind: 'glyph', color: '#ffffff', box: [0, 0, 32, 32] });
  assert.equal(iconFit(...plus(WHITE)).color, null);                   // white on white: use the service colour
  assert.equal(iconFit(...canvas(16, () => null)), null);              // empty image
});
