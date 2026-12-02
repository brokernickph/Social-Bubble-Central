'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  THEMES, ACCENTS, BUBBLE_SHAPES, APPEARANCE_DEFAULTS, resolveTheme, normalizeAppearance
} = require('../renderer/themes.js');

// WCAG relative luminance / contrast ratio for #rrggbb colours.
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const REQUIRED = ['--accent', '--accent-2', '--accent-end', '--on-accent', '--danger', '--bg', '--surface', '--solid',
  '--ring', '--bg-soft', '--bg-softer', '--stroke', '--header-tint', '--shadow', '--scrim', '--scrollbar', '--text', '--text-dim'];

test('every theme defines every colour', () => {
  for (const t of THEMES) for (const k of REQUIRED) assert.ok(t.vars[k], `${t.id} is missing ${k}`);
});

test('text stays readable on every theme', () => {
  for (const t of THEMES) {
    for (const bg of ['--solid', '--surface']) {
      assert.ok(contrast(t.vars['--text'], t.vars[bg]) >= 7, `${t.id}: text on ${bg}`);
      assert.ok(contrast(t.vars['--text-dim'], t.vars[bg]) >= 4.5, `${t.id}: dim text on ${bg}`);
    }
  }
});

test('white labels stay readable on every accent', () => {
  for (const t of THEMES) assert.ok(contrast('#ffffff', t.vars['--accent']) >= 3, `${t.id} accent`);
  for (const a of ACCENTS) assert.ok(contrast('#ffffff', a.hex) >= 3, `accent ${a.id}`);
});

test('normalizeAppearance fills defaults and clamps', () => {
  assert.deepEqual(normalizeAppearance({}), APPEARANCE_DEFAULTS);
  const a = normalizeAppearance({ theme: 'nope', accent: 'nope', roundness: 999, shape: 'blob', opacity: 10 });
  assert.equal(a.theme, 'midnight');
  assert.equal(a.accent, null);
  assert.equal(a.roundness, 160);
  assert.equal(a.shape, 'circle');
  assert.equal(a.opacity, 60);
  assert.equal(normalizeAppearance({ theme: 'system' }).theme, 'system');
});

test('resolveTheme applies system, accent, roundness, shape and opacity', () => {
  assert.equal(resolveTheme({ theme: 'system' }, false).theme.id, 'daylight');
  assert.equal(resolveTheme({ theme: 'system' }, true).theme.id, 'midnight');
  const r = resolveTheme({ theme: 'ocean', accent: 'amber', roundness: 40, shape: 'square', opacity: 80 }, true);
  assert.equal(r.vars['--accent'], ACCENTS.find((x) => x.id === 'amber').hex);
  assert.equal(r.vars['--round'], '0.4');
  assert.equal(r.vars['--bubble-radius'], BUBBLE_SHAPES.find((x) => x.id === 'square').radius);
  assert.match(r.vars['--bg'], /color-mix\(in srgb, #0a1929 80%, transparent\)/);
  // older call form still works
  assert.equal(resolveTheme('graphite', null, true).theme.id, 'graphite');
});
