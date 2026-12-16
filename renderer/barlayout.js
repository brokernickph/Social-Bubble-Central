'use strict';

// What the screen-edge bar shows and how big it is ("Settings → Bar").
// Shared by main.js (window size) and the renderer (styles + settings view).

const BAR_SIZES = { small: 38, medium: 48, large: 58, xl: 68 };     // service bubble, px
const BAR_SPACING = { compact: 4, normal: 10, roomy: 16 };          // gap between bubbles, px
const PEEK_SIZES = { thin: 6, normal: 12, wide: 20 };               // sliver left showing, px
const BADGE_STYLES = ['number', 'dot', 'hidden'];
const BAR_STYLES = ['pill', 'clear'];                               // background pill, or none
const BAR_ITEMS = ['grip', 'chats', 'accountTags', 'add', 'ghost', 'settings'];

const BAR_DEFAULTS = {
  size: 'medium',
  spacing: 'normal',
  peek: 'normal',
  peekGlow: true,
  badges: 'number',
  style: 'pill',
  show: { grip: true, chats: true, accountTags: true, add: true, ghost: true, settings: true }
};

const pick = (v, allowed, dflt) => (allowed.includes(v) ? v : dflt);

// Clean up whatever is stored in settings.bar (missing, old or hand-edited).
function normalizeBar(bar) {
  const b = bar && typeof bar === 'object' ? bar : {};
  const show = b.show && typeof b.show === 'object' ? b.show : {};
  const out = {
    size: pick(b.size, Object.keys(BAR_SIZES), BAR_DEFAULTS.size),
    spacing: pick(b.spacing, Object.keys(BAR_SPACING), BAR_DEFAULTS.spacing),
    peek: pick(b.peek, Object.keys(PEEK_SIZES), BAR_DEFAULTS.peek),
    peekGlow: b.peekGlow !== false,
    badges: pick(b.badges, BADGE_STYLES, BAR_DEFAULTS.badges),
    style: pick(b.style, BAR_STYLES, BAR_DEFAULTS.style),
    show: {}
  };
  for (const k of BAR_ITEMS) out.show[k] = show[k] !== false;
  return out;
}

// Thickness of the bar's window: the bubble plus room for the pill, badges and
// the hover zoom. Medium (48px bubbles) keeps the original 84px rail.
function barThickness(bar) {
  return BAR_SIZES[normalizeBar(bar).size] + 36;
}

function peekPx(bar) {
  return PEEK_SIZES[normalizeBar(bar).peek];
}

// CSS variables for the rail.
function barVars(bar) {
  const b = normalizeBar(bar);
  const size = BAR_SIZES[b.size];
  return {
    '--rail-w': barThickness(b) + 'px',
    '--bubble-size': size + 'px',
    '--chat-size': Math.round(size * 0.8) + 'px',
    '--rail-btn': Math.round(size * 0.83) + 'px',
    '--bubble-font': Math.round(size * 0.4) + 'px',
    '--bar-gap': BAR_SPACING[b.spacing] + 'px'
  };
}

// Services shown as bubbles (hidden ones are still tracked and counted).
function barServices(services) {
  return (services || []).filter((s) => !s.hideFromBar);
}

if (typeof module !== 'undefined') {
  module.exports = {
    BAR_SIZES, BAR_SPACING, PEEK_SIZES, BADGE_STYLES, BAR_STYLES, BAR_ITEMS, BAR_DEFAULTS,
    normalizeBar, barThickness, peekPx, barVars, barServices
  };
}
