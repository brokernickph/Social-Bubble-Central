'use strict';

/* global LOGOS, catalogByType */

// One place that draws service + chat icons, shared by the rail, panel header,
// catalog cards and floating bubbles.
//
//   service: brand logo (bundled, see logos.js) on the service colour
//            → falls back to the site's favicon, fitted to the bubble (see
//            iconFit) → falls back to a letter
//   chat:    the chat's initials on the service colour, with a small
//            service-logo badge in the corner

const SVG_NS = 'http://www.w3.org/2000/svg';

// White glyph on dark brand colours, near-black on light ones (e.g. Snapchat yellow).
function glyphColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return '#fff';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.6 ? '#111318' : '#fff';
}

function initials(name) {
  const words = String(name || '?').trim().replace(/^[#@]/, '').split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const a = words[0][0] || '?';
  const b = words.length > 1 ? words[words.length - 1][0] : '';
  return (a + b).toUpperCase();
}

function logoSvg(type, fill) {
  const logo = typeof LOGOS !== 'undefined' && LOGOS[type];
  if (!logo) return null;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('logo');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', logo.path);
  p.setAttribute('fill', fill);
  svg.appendChild(p);
  return svg;
}

function faviconUrl(svc) {
  const cat = catalogByType(svc.type);
  let domain = cat && cat.domain;
  if (!domain) {
    try { domain = new URL(svc.url).hostname; } catch { domain = null; }
  }
  return domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : null;
}

// How to draw a downloaded icon so it follows the bubble's shape, from its pixels
// (RGBA). Returns { kind, color, box: [x, y, w, h] }:
//   tile   a solid badge with its own outline (LinkedIn): fill the bubble with the
//          badge's colour and draw only what's on it, the size of a bundled logo
//   cover  any other solid picture: let it fill the bubble
//   glyph  a loose symbol (Slack): keep it whole, on a plain bubble
function iconFit(data, w, h) {
  const at = (x, y) => (y * w + x) * 4;
  const solid = (x, y) => data[at(x, y) + 3] > 200;
  let x0 = w, y0 = h, x1 = -1, y1 = -1, filled = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) {
    filled++;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (!filled) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const whole = [x0, y0, bw, bh];
  const rgb = (x, y) => { const i = at(x, y); return [data[i], data[i + 1], data[i + 2]]; };
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 40;
  const squarish = Math.min(bw, bh) / Math.max(bw, bh) > 0.9;
  if (!squarish || filled / (bw * bh) < 0.74) {         // a circle fills 0.785 of its box
    let light = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 200 && Math.min(data[i], data[i + 1], data[i + 2]) > 200) light++;
    }
    return { kind: 'glyph', color: light / filled > 0.6 ? null : '#ffffff', box: whole };
  }

  // colours just inside the outline, all the way round
  const k = Math.max(1, Math.round(Math.max(bw, bh) * 0.05));
  const edge = [];
  for (let y = y0 + k; y <= y1 - k; y++) {
    let a = x0, b = x1;
    while (a < b && !solid(a, y)) a++;
    while (b > a && !solid(b, y)) b--;
    if (b - a > 2 * k) edge.push(rgb(a + k, y), rgb(b - k, y));
  }
  for (let x = x0 + k; x <= x1 - k; x++) {
    let a = y0, b = y1;
    while (a < b && !solid(x, a)) a++;
    while (b > a && !solid(x, b)) b--;
    if (b - a > 2 * k) edge.push(rgb(x, a + k), rgb(x, b - k));
  }
  if (!edge.length) return { kind: 'cover', color: '#ffffff', box: whole };
  const mid = [0, 1, 2].map((c) => edge.map((e) => e[c]).sort((p, q) => p - q)[edge.length >> 1]);
  const color = '#' + mid.map((v) => v.toString(16).padStart(2, '0')).join('');
  if (edge.filter((e) => far(e, mid)).length / edge.length < 0.08) {
    // what's drawn on the badge, leaving out its outline
    let gx0 = w, gy0 = h, gx1 = -1, gy1 = -1;
    for (let y = y0 + k; y <= y1 - k; y++) for (let x = x0 + k; x <= x1 - k; x++) {
      if (!solid(x, y) || !far(rgb(x, y), mid)) continue;
      if (!solid(x - k, y) || !solid(x + k, y) || !solid(x, y - k) || !solid(x, y + k)) continue;
      if (x < gx0) gx0 = x;
      if (x > gx1) gx1 = x;
      if (y < gy0) gy0 = y;
      if (y > gy1) gy1 = y;
    }
    const gw = gx1 - gx0 + 1, gh = gy1 - gy0 + 1;
    const big = Math.max(gw, gh) / Math.max(bw, bh);
    if (gx1 >= 0 && big > 0.25 && big < 0.86) return { kind: 'tile', color, box: [gx0, gy0, gw, gh] };
  }
  return { kind: 'cover', color, box: whole };
}

const ICON_SIZE = { tile: 0.56, cover: 1, glyph: 0.58 };   // share of the bubble
const fittedIcons = new Map();                             // favicon url -> { kind, color, src }

// Cut out the part of a downloaded icon that gets drawn, centred on a square.
function fitIcon(img) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const fit = iconFit(cx.getImageData(0, 0, w, h).data, w, h);   // throws if the browser won't share the pixels
  if (!fit) return null;
  const [x, y, bw, bh] = fit.box;
  const side = Math.max(bw, bh);
  const out = document.createElement('canvas');
  out.width = out.height = side;
  out.getContext('2d').drawImage(cv, x, y, bw, bh, (side - bw) / 2, (side - bh) / 2, bw, bh);
  return { kind: fit.kind, color: fit.color, src: out.toDataURL() };
}

function showFitted(el, img, fit, svc) {
  const size = `${ICON_SIZE[fit.kind] * 100}%`;
  el.style.background = fit.color || svc.color || '#666';
  el.classList.add('has-fit');
  Object.assign(img.style, { width: size, height: size, borderRadius: '0' });
  img.src = fit.src;
}

// Fill `el` (a circle) with the service's icon.
function fillServiceIcon(el, svc) {
  el.textContent = '';
  el.classList.remove('has-img', 'has-logo', 'has-fit');
  const color = svc.color || '#666';
  el.style.background = color;

  const svg = logoSvg(svc.type, glyphColor(color));
  if (svg) {
    el.classList.add('has-logo');
    el.appendChild(svg);
    return el;
  }
  const letter = () => { el.textContent = (svc.name || '?')[0].toUpperCase(); };
  const url = faviconUrl(svc);
  if (!url) { letter(); return el; }
  const img = document.createElement('img');
  img.alt = '';
  el.appendChild(img);
  if (fittedIcons.has(url)) { showFitted(el, img, fittedIcons.get(url), svc); return el; }
  img.crossOrigin = 'anonymous';     // lets us read its pixels (main.js allows it for these icons)
  img.addEventListener('load', () => {
    let fit = null;
    try { fit = fitIcon(img); } catch { /* show it as it is */ }
    if (!fit) { el.classList.add('has-img'); return; }
    fittedIcons.set(url, fit);
    showFitted(el, img, fit, svc);
  }, { once: true });
  img.addEventListener('error', () => { img.remove(); letter(); });
  img.src = url;
  return el;
}

// Fill `el` with a pinned chat's icon: initials + a small service badge.
function fillChatIcon(el, chat, svc) {
  el.textContent = '';
  el.classList.remove('has-img', 'has-logo', 'has-fit');
  const color = svc.color || '#666';
  el.style.background = color;
  el.style.color = glyphColor(color);
  const txt = document.createElement('span');
  txt.className = 'initials';
  txt.textContent = initials(chat.name);
  el.appendChild(txt);

  const mini = document.createElement('span');
  mini.className = 'svc-mini';
  fillServiceIcon(mini, svc);
  el.appendChild(mini);
  return el;
}

function newIcon(cls, fill) {
  const el = document.createElement('div');
  el.className = cls;
  fill(el);
  return el;
}

if (typeof module !== 'undefined') module.exports = { glyphColor, initials, iconFit };
