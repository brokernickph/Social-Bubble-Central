'use strict';

// Appearance themes for Social Bubble Central's own UI (rail, panel, settings, floating bubbles).
// The chat sites inside keep their own look.
//
// Each theme sets the CSS variables the stylesheets use. "system" follows the
// OS light/dark setting (Daylight when light, Midnight when dark). An optional
// accent override recolours buttons, rings and highlights in any theme.
//
// Loaded as a plain <script> in the renderers and required by main.js / tests.

const DARK_BASE = {
  '--danger': '#ff4d5e',
  '--on-accent': '#ffffff',
  '--bg-soft': 'rgba(255, 255, 255, 0.06)',
  '--bg-softer': 'rgba(255, 255, 255, 0.1)',
  '--stroke': 'rgba(255, 255, 255, 0.09)',
  '--header-tint': 'rgba(255, 255, 255, 0.03)',
  '--shadow': 'rgba(0, 0, 0, 0.5)',
  '--scrim': 'rgba(10, 11, 18, 0.55)',
  '--scrollbar': 'rgba(255, 255, 255, 0.14)'
};

const LIGHT_BASE = {
  '--danger': '#e5384b',
  '--on-accent': '#ffffff',
  '--bg-soft': 'rgba(15, 23, 42, 0.05)',
  '--bg-softer': 'rgba(15, 23, 42, 0.09)',
  '--stroke': 'rgba(15, 23, 42, 0.11)',
  '--header-tint': 'rgba(15, 23, 42, 0.025)',
  '--shadow': 'rgba(15, 23, 42, 0.2)',
  '--scrim': 'rgba(15, 23, 42, 0.28)',
  '--scrollbar': 'rgba(15, 23, 42, 0.2)'
};

// solid = opaque version of the surface (dialogs, toasts, contrast checks)
// ring  = border drawn around badges so they separate from the bubble
const THEMES = [
  {
    id: 'midnight', name: 'Midnight', dark: true,
    vars: { ...DARK_BASE, '--accent': '#7c5cff', '--accent-2': '#4dc9ff', '--accent-end': '#6247d9',
      '--bg': 'rgba(17, 18, 26, 0.92)', '--surface': '#23243a', '--solid': '#11121a', '--ring': '#14151f',
      '--text': '#eceaf6', '--text-dim': '#9a97ad' }
  },
  {
    id: 'graphite', name: 'Graphite', dark: true,
    vars: { ...DARK_BASE, '--accent': '#3b82f6', '--accent-2': '#22d3ee', '--accent-end': '#2563eb',
      '--bg': 'rgba(28, 29, 32, 0.94)', '--surface': '#2e3035', '--solid': '#1c1d20', '--ring': '#1c1d20',
      '--text': '#ececee', '--text-dim': '#a0a1a8' }
  },
  {
    id: 'ocean', name: 'Ocean', dark: true,
    vars: { ...DARK_BASE, '--accent': '#0d9488', '--accent-2': '#38bdf8', '--accent-end': '#0f766e',
      '--bg': 'rgba(10, 25, 41, 0.93)', '--surface': '#16365a', '--solid': '#0a1929', '--ring': '#0a1929',
      '--text': '#e3f2fd', '--text-dim': '#8fb3cf' }
  },
  {
    id: 'sunset', name: 'Sunset', dark: true,
    vars: { ...DARK_BASE, '--accent': '#f43f5e', '--accent-2': '#fbbf24', '--accent-end': '#f97316',
      '--bg': 'rgba(36, 18, 34, 0.93)', '--surface': '#43233d', '--solid': '#241222', '--ring': '#241222',
      '--text': '#fdeef4', '--text-dim': '#c79bb0' }
  },
  {
    id: 'forest', name: 'Forest', dark: true,
    vars: { ...DARK_BASE, '--accent': '#16a34a', '--accent-2': '#a3e635', '--accent-end': '#15803d',
      '--bg': 'rgba(14, 26, 20, 0.93)', '--surface': '#213a2d', '--solid': '#0e1a14', '--ring': '#0e1a14',
      '--text': '#e6f4ea', '--text-dim': '#93b5a0' }
  },
  {
    id: 'daylight', name: 'Daylight', dark: false,
    vars: { ...LIGHT_BASE, '--accent': '#6d4aff', '--accent-2': '#0284c7', '--accent-end': '#5b3ae0',
      '--bg': 'rgba(248, 248, 251, 0.95)', '--surface': '#ffffff', '--solid': '#f8f8fb', '--ring': '#ffffff',
      '--text': '#1d1e26', '--text-dim': '#5f6170' }
  },
  {
    id: 'paper', name: 'Paper', dark: false,
    vars: { ...LIGHT_BASE, '--accent': '#c2410c', '--accent-2': '#0f766e', '--accent-end': '#9a3412',
      '--bg': 'rgba(250, 246, 240, 0.96)', '--surface': '#fffdf9', '--solid': '#faf6f0', '--ring': '#fffdf9',
      '--text': '#2b2420', '--text-dim': '#6b5f56',
      '--bg-soft': 'rgba(60, 40, 20, 0.05)', '--bg-softer': 'rgba(60, 40, 20, 0.09)', '--stroke': 'rgba(60, 40, 20, 0.12)' }
  }
];

// Accent overrides offered in Settings (null = the theme's own accent).
const ACCENTS = [
  { id: 'violet', hex: '#7c5cff', end: '#6247d9' },
  { id: 'blue', hex: '#3b82f6', end: '#2563eb' },
  { id: 'teal', hex: '#0d9488', end: '#0f766e' },
  { id: 'green', hex: '#16a34a', end: '#15803d' },
  { id: 'amber', hex: '#d97706', end: '#b45309' },
  { id: 'rose', hex: '#f43f5e', end: '#e11d48' },
  { id: 'pink', hex: '#db2777', end: '#be185d' },
  { id: 'slate', hex: '#64748b', end: '#475569' }
];

const SYSTEM_THEME = { id: 'system', name: 'Match system' };

// Bubble outline: how round the service/chat bubbles and the floating head are.
const BUBBLE_SHAPES = [
  { id: 'circle', name: 'Circle', radius: '50%' },
  { id: 'rounded', name: 'Rounded', radius: '30%' },
  { id: 'square', name: 'Square', radius: '16%' }
];

// Everything the Appearance settings control, with defaults.
//   theme      theme id or 'system'
//   accent     ACCENTS id, or null for the theme's own accent
//   roundness  corner roundness of panels, cards and buttons, 0–160 (%)
//   shape      BUBBLE_SHAPES id
//   opacity    rail/panel background opacity, 60–100 (%), or null = theme default
// Fonts that ship with Windows (with look-alike fallbacks elsewhere).
const FONTS = [
  { id: 'system', name: 'Segoe UI (Windows default)', css: "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif" },
  { id: 'bahnschrift', name: 'Bahnschrift', css: "Bahnschrift, 'DIN Alternate', 'Segoe UI', sans-serif" },
  { id: 'calibri', name: 'Calibri', css: "Calibri, Carlito, 'Segoe UI', sans-serif" },
  { id: 'arial', name: 'Arial', css: "Arial, 'Liberation Sans', Helvetica, sans-serif" },
  { id: 'verdana', name: 'Verdana', css: "Verdana, 'DejaVu Sans', sans-serif" },
  { id: 'tahoma', name: 'Tahoma', css: "Tahoma, 'DejaVu Sans', sans-serif" },
  { id: 'trebuchet', name: 'Trebuchet MS', css: "'Trebuchet MS', 'Segoe UI', sans-serif" },
  { id: 'georgia', name: 'Georgia (serif)', css: "Georgia, 'DejaVu Serif', serif" },
  { id: 'cambria', name: 'Cambria (serif)', css: "Cambria, Caladea, Georgia, serif" },
  { id: 'consolas', name: 'Consolas (monospace)', css: "Consolas, 'Cascadia Mono', 'DejaVu Sans Mono', monospace" },
  { id: 'comic', name: 'Comic Sans MS', css: "'Comic Sans MS', 'Comic Neue', cursive" }
];

// Colours of the Custom theme; everything else is worked out from these.
const CUSTOM_DEFAULTS = { bg: '#11121a', surface: '#23243a', text: '#eceaf6', accent: '#7c5cff', accent2: '#4dc9ff' };
const CUSTOM_KEYS = Object.keys(CUSTOM_DEFAULTS);

const APPEARANCE_DEFAULTS = {
  theme: 'midnight', accent: null, roundness: 100, shape: 'circle', opacity: null,
  font: 'system', textScale: 100, chatBrightness: 100, customColors: null
};

const HEX = /^#[0-9a-f]{6}$/i;
function luminance(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
    .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrastRatio(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// A full theme from the five Custom colours.
function customTheme(colors) {
  const c = { ...CUSTOM_DEFAULTS, ...(colors || {}) };
  const dark = luminance(c.bg) < 0.3;
  const tint = (pct) => `color-mix(in srgb, ${c.text} ${pct}%, transparent)`;
  return {
    id: 'custom', name: 'Custom', dark,
    vars: {
      ...(dark ? DARK_BASE : LIGHT_BASE),
      '--accent': c.accent,
      '--accent-2': c.accent2,
      '--accent-end': `color-mix(in srgb, ${c.accent} 78%, black)`,
      '--on-accent': luminance(c.accent) > 0.6 ? '#111318' : '#ffffff',
      '--bg': `color-mix(in srgb, ${c.bg} 93%, transparent)`,
      '--surface': c.surface,
      '--solid': c.bg,
      '--ring': c.bg,
      '--text': c.text,
      '--text-dim': `color-mix(in srgb, ${c.text} 62%, ${c.bg})`,
      '--bg-soft': tint(6),
      '--bg-softer': tint(11),
      '--stroke': tint(11),
      '--header-tint': tint(3),
      '--scrollbar': tint(20)
    }
  };
}

const clampNum = (v, lo, hi, dflt) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : dflt);

function normalizeCustomColors(colors) {
  if (!colors || typeof colors !== 'object') return null;
  const out = {};
  for (const k of CUSTOM_KEYS) out[k] = HEX.test(colors[k] || '') ? colors[k].toLowerCase() : CUSTOM_DEFAULTS[k];
  return out;
}

function normalizeAppearance(a = {}) {
  return {
    theme: a.theme === 'system' || a.theme === 'custom' || THEMES.some((t) => t.id === a.theme) ? a.theme : APPEARANCE_DEFAULTS.theme,
    accent: ACCENTS.some((x) => x.id === a.accent) ? a.accent : null,
    roundness: clampNum(a.roundness, 0, 160, APPEARANCE_DEFAULTS.roundness),
    shape: BUBBLE_SHAPES.some((x) => x.id === a.shape) ? a.shape : APPEARANCE_DEFAULTS.shape,
    opacity: a.opacity == null ? null : clampNum(a.opacity, 60, 100, null),
    font: FONTS.some((f) => f.id === a.font) ? a.font : 'system',
    textScale: clampNum(a.textScale, 85, 130, 100),
    chatBrightness: clampNum(a.chatBrightness, 50, 110, 100),
    customColors: normalizeCustomColors(a.customColors)
  };
}

function themeById(id) {
  return THEMES.find((t) => t.id === id) || null;
}

// The concrete theme + CSS variables for an appearance.
//   prefersDark: whether the OS is in dark mode (only used for "system")
// (Also accepts the older (themeId, accentId, prefersDark) form.)
function resolveTheme(appearanceOrTheme, accentOrDark, maybeDark) {
  const a = typeof appearanceOrTheme === 'object' && appearanceOrTheme !== null
    ? normalizeAppearance(appearanceOrTheme)
    : normalizeAppearance({ theme: appearanceOrTheme, accent: accentOrDark });
  const prefersDark = typeof appearanceOrTheme === 'object' ? accentOrDark : maybeDark;

  let theme = a.theme === 'custom' ? customTheme(a.customColors) : themeById(a.theme);
  if (!theme) theme = prefersDark === false ? themeById('daylight') : themeById('midnight');
  const vars = { ...theme.vars };
  const accent = ACCENTS.find((x) => x.id === a.accent);
  if (accent) {
    vars['--accent'] = accent.hex;
    vars['--accent-end'] = accent.end;
  }
  if (a.opacity != null) {
    vars['--bg'] = `color-mix(in srgb, ${vars['--solid']} ${a.opacity}%, transparent)`;
  }
  vars['--round'] = String(a.roundness / 100);
  vars['--bubble-radius'] = BUBBLE_SHAPES.find((x) => x.id === a.shape).radius;
  vars['--font-family'] = FONTS.find((f) => f.id === a.font).css;
  vars['--text-scale'] = String(a.textScale / 100);
  vars['--chat-brightness'] = String(a.chatBrightness / 100);
  return { theme, vars, appearance: a };
}

// Apply to a document: CSS variables on :root plus light/dark for native controls.
function applyTheme(doc, appearance) {
  const prefersDark = typeof matchMedia === 'function'
    ? matchMedia('(prefers-color-scheme: dark)').matches
    : true;
  const { theme, vars } = resolveTheme(appearance || {}, prefersDark);
  const root = doc.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  root.dataset.theme = theme.id;
  root.dataset.dark = theme.dark ? '1' : '0';
  return theme;
}

// Re-apply when the OS switches light/dark (matters for "Match system").
function onSystemThemeChange(cb) {
  if (typeof matchMedia !== 'function') return;
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', cb);
}

if (typeof module !== 'undefined') {
  module.exports = {
    THEMES, ACCENTS, SYSTEM_THEME, BUBBLE_SHAPES, APPEARANCE_DEFAULTS, FONTS, CUSTOM_DEFAULTS,
    themeById, resolveTheme, normalizeAppearance, customTheme, contrastRatio
  };
}
