// Draws one frame of a narrated video at time t. DATA (from build-video.js) holds
// the narration timing: DATA.lines = [{start, end, words:[[text, start, end]]}].
const W = innerWidth, H = innerHeight, tall = H > W, L = DATA.lines, END = DATA.duration;
const st = document.getElementById('s').style; st.setProperty('--hs', (tall ? 122 : 128) + 'px'); st.setProperty('--ps', (tall ? 42 : 40) + 'px');
const C = { sky: '#7CCBF5', pink: '#FF9DB0', green: '#8BE3AE', amber: '#FFC94A', lav: '#CDB8FF', violet: '#5B21B6' };
const cl = (x) => Math.max(0, Math.min(1, x)), out = (x) => 1 - Math.pow(1 - cl(x), 4);
const io = (x) => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = cl(x); return 1 + 2.5 * Math.pow(x - 1, 3) + 1.5 * Math.pow(x - 1, 2); }, mix = (a, b, t) => a + (b - a) * t;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
// when a word is spoken; f is the fallback position inside the line
const at = (i, word, n = 1, f = .4) => { let k = 0; for (const [w, a] of L[i].words) if (norm(w).startsWith(word) && ++k === n) return a; return mix(L[i].start, L[i].end, f); };

// ---- the app, drawn from real screenshots (524x744 app pixels; bar 84x733, panel 440x744) ----
// Reel: bar on the left, clear of Facebook's buttons bottom right. YouTube: bar on the right.
const Y0 = tall ? 590 : 22, S = (tall ? 985 : H - 44) / 744, RW = 84 * S, PW = 440 * S, RX = tall ? 4 : W - RW - 4, PX = tall ? RX + RW + 2 : RX - PW - 2;
const el = (cls, css, html = '') => `<div class="${cls}" style="${css}">${html}</div>`;
const im = (n, x, y, w, css = '') => `<img decoding="sync" src="shots/${n}.png" style="left:${x}px;top:${y}px;width:${w}px;${css}">`;
const bar = (n, x = RX, y = Y0) => n === 'rail' ? im('rail', x, y + 5 * S, RW) : el('w', `left:${x}px;top:${y}px;width:${RW}px;height:${744 * S}px`, im(n, -440 * S, 0, 524 * S));
const panel = (n, o) => o <= 0 ? '' : el('w', `left:${PX}px;top:${Y0}px;width:${442 * S}px;height:${744 * S}px`, im(n, (tall ? -1 : 1) * (1 - o) * (PW + 20), 0, 524 * S));
const spot = (y) => [RX + RW / 2, Y0 + y * S]; // a point on the bar
const cur = (x, y, press = 0) => `<svg class="cur" viewBox="0 0 24 24" style="left:${x - 13}px;top:${y - 5}px;width:${tall ? 66 : 60}px;transform-origin:0 0;transform:scale(${1 - .2 * cl(press)})"><path d="M5 2l14 11-6.3.8 3.6 7-2.900 1.400-3.500-7L5 19.500z" fill="#fff" stroke="#1B1030" stroke-width="1.4"/></svg>`;
const press = (t, k) => 1 - Math.abs(t - k) / .14;
const HX = tall ? 72 : 84, HW = tall ? 940 : 960;
const head = (txt, u, y, css = '', w = HW) => { const a = out(u / .5); return el('h', `left:${HX}px;top:${y ?? (tall ? 236 : 76)}px;width:${w}px;opacity:${cl(a * 1.6)};transform:translateY(${(1 - a) * 44}px);${css}`, txt); };
const sub = (txt, u, y, css = '', w = 760) => { const a = out(u / .5); return u < 0 ? '' : el('sub', `left:${HX + 4}px;top:${y}px;width:${w}px;opacity:${a};transform:translateY(${(1 - a) * 26}px);${css}`, txt); };

const names = ['Inbox (3)', 'Chat', 'Messages', '(5) Messages', 'Direct', 'Web client', 'Channels', '(1) Inbox', 'New tab', 'Chat (2)'];
const tabs = (t, a, z) => names.map((n, k) => {
  const u = t - a - k * .16; if (u < 0) return '';
  const p = back(u / .4), o = io((t - z - k * .03) / .6), x = HX + [.02, .42, .12, .55, 0, .48, .16, .58, .05, .5][k] * (tall ? 480 : 1050), y = (tall ? 640 : 380) + k * (tall ? 92 : 58);
  return el('tab', `left:${x}px;top:${y}px;width:${tall ? 440 : 470}px;transform:translate(${(tall ? 1 : -1) * o * 1900}px,${(1 - p) * -90}px) rotate(${[-5, 4, 2, -6, 7, -3, -8, 5, 3, -4][k] * p}deg)`, `<b></b>${n}<u>×</u>`);
}).join('');
const grid = (t, a, z) => {
  const cols = tall ? 6 : 7, b = tall ? 118 : 104, gx = tall ? RX + RW + 50 : HX, gw = tall ? 860 : 960, gy = tall ? 610 : 270;
  return BUBBLES.map((h, k) => { const s = back((t - a - k * .035) / .35) * (1 - io((t - z) / .3)); return s <= 0 ? '' : el('', `left:${gx + (k % cols) * (gw - b) / (cols - 1)}px;top:${gy + Math.floor(k / cols) * (b + (tall ? 40 : 26))}px;transform:scale(${s})`, h.replace(/SIZE/g, b).replace(/FONT/g, b * .42)); }).join('');
};
const page = (p) => p <= 0 ? '' : el('', `left:${tall ? RX + RW + 40 : 0}px;top:${H - (tall ? 1000 : 640) * p}px;width:${tall ? W : RX - 40}px;height:1100px;background:#fff;border-radius:${tall ? '34px 0 0 0' : '0 34px 0 0'};padding:64px 70px;position:absolute`,
  [44, 92, 84, 95, 60, 0, 88, 93, 74, 90, 50, 0, 91, 86].map((w, i) => `<div style="height:${i ? 18 : 42}px;width:${w}%;background:${i ? '#DDD7E8' : '#1B1030'};border-radius:9px;margin-bottom:30px"></div>`).join(''));
// a pinned chat dragged off the bar, then opening as a floating chat
const floater = (t, a, z) => {
  const FW = tall ? 640 : 470, fx = tall ? 330 : 560, fy = tall ? 640 : 300, hw = 76 / 400 * FW, [bx, by] = spot(296);
  const d = io((t - a) / .95), g = 1 - io((t - z) / .3), x = mix(bx - hw / 2, fx + FW - hw, d), y = mix(by - hw / 2, fy, d), f = back((t - a - 1.1) / .4), c = io((t - a + .55) / .45);
  return (t > a ? im('head-mom', x, y, hw, `opacity:${g}`) : '') + (t > a + 1.1 ? im('float', fx, fy, FW, `opacity:${cl((t - a - 1.1) / .12) * g};transform-origin:91% 6%;transform:scale(${.3 + .7 * f})`) : '')
    + (t < a + 2 && t > a - .55 ? cur(t < a ? mix(W * .5, bx, c) : x + hw / 2, t < a ? mix(H * .85, by, c) : y + hw / 2, t > a - .05 && t < a + 1 ? 1 : 0) : '');
};
const THEMES = ['midnight', 'ocean', 'sunset', 'forest', 'daylight', 'paper', 'graphite'];
const themeAt = (t, a, z) => THEMES[Math.max(0, Math.min(6, Math.floor((t - a) / (z - a) * 7)))];
// cursor goes to a bubble, clicks at k1 (open) and k2 (close)
const clicker = (t, y, k1, k2, leave) => { const [x, yy] = spot(y), a = io((t - k1 + .75) / .65) - io((t - leave) / .5); return t < k1 - .75 || t > leave + .5 ? '' : cur(mix(W * .5, x, a), mix(H * .82, yy, a), Math.max(press(t, k1), press(t, k2))); };
const openAt = (t, k1, k2 = 1e9) => io((t - k1) / .4) - io((t - k2) / .4);
const endCard = (t, s) => { const u = t - s, a = back((u - .15) / .55), ix = tall ? RX + RW + 50 : HX - 10, x = tall ? RX + RW + 60 : HX, y = tall ? 250 : 40, i = tall ? 430 : 400;
  return im('icon', ix, y, i, `transform:scale(${Math.max(0, a)})`) + head('Social Bubble Central', u - .2, y + i + (tall ? 50 : 26), `left:${x}px;color:#fff`, tall ? 840 : 1300)
    + sub('All your chats. One quiet bar.<br>For Windows 10 and 11.', u - .7, y + i + (tall ? 330 : 178), `left:${x + 4}px;color:#fff`); };

// ---- the two storyboards: [narration line, field colour, draw(t, sceneStart, nextStart)] ----
const REEL = [
  [0, C.pink, (t, s, n) => head('Which tab was that message in?', t - s + .2) + tabs(t, s + .15, n)],
  [1, C.pink, (t, s) => tabs(t, -9, s) + head('Every chat on one bar.', t - s) + page(out((t - s - .5) / .7)) + bar('rail', mix(-RW - 20, RX, back((t - s - .35) / .6)))],
  [2, C.lav, (t, s) => { const o = at(2, 'click', 1, .05) + .25, c = at(2, 'click', 2, .6) + .3; return head(t < c - .15 ? 'Click. It opens.' : 'Click. It\'s gone.', t < c - .15 ? t - s : t - c + .15) + page(1) + panel('panel', openAt(t, o, c)) + bar('rail') + clicker(t, 250, o, c, c + .7); }],
  [3, C.sky, (t, s, n) => head('31 chat services built in', t - s) + grid(t, s + .3, n - .1) + bar('rail')],
  [4, C.amber, (t, s, n) => head('Pull a chat out while you work.', t - s) + page(out((t - s - .2) / .6)) + bar('rail') + floater(t, Math.max(s + .7, at(4, 'drag', 1, .15)), n - .15)],
  [5, C.green, (t, s, n) => { const k = themeAt(t, s + .5, n - .15); return head('Seven themes. Or your own.', t - s) + panel('theme-' + k, openAt(t, s + .1)) + bar('theme-' + k); }],
  [6, C.violet, (t, s) => endCard(t, s) + bar('rail')]];
const TUBE = [
  [0, C.pink, (t, s, n) => head('Too many chat tabs?', t - s + .2, 76, '', 1500) + tabs(t, s + .3, n)],
  [1, C.lav, (t, s) => { const b = at(1, 'puts', 1, .5), a = back((t - s) / .5), u = t - b; return tabs(t, -9, s) + (u < 0 ? im('icon', HX - 10, 120, 420, `transform:scale(${Math.max(0, a)})`) + head('Social Bubble Central', t - s - .15, 570, '', 1300) + sub('An app for Windows', t - s - .5, 730) : head('All your chats. One small bar.', u)) + (u > 0 ? page(out((u - .3) / .7)) + bar('rail', mix(W + 20, RX, back((u - .2) / .6))) : ''); }],
  [2, C.lav, (t, s) => { const o = at(2, 'click', 1, .35) + .3, c = at(2, 'click', 2, .7) + .4; return head(t < c - .15 ? 'Click. It opens.' : 'Click again. It\'s gone.', t < c - .15 ? t - s : t - c + .15) + page(1) + panel('panel', openAt(t, o, c)) + bar('rail') + clicker(t, 250, o, c, c + .8); }],
  [3, C.sky, (t, s, n) => head('31 services built in', t - s, 76, '', 1200) + sub('Or add any chat website yourself', t - at(3, 'yours', 1, .7), 956, '', 900) + grid(t, s + .3, n - .1) + bar('rail')],
  [4, C.green, (t, s) => { const o = at(4, 'add', 1, .25); return head('Two accounts, side by side.', t - s) + sub('Each one keeps its own login', t - at(4, 'login', 1, .85) + .8, 480) + panel('accounts', openAt(t, o)) + bar(t > o ? 'accounts' : 'rail') + clicker(t, 134, o, o, o + .9); }],
  [5, C.amber, (t, s) => { const [x, y] = spot(272), a = back((t - at(5, 'bubbles', 1, .8) + .3) / .4), r = back((t - s - .5) / .4), pw = PX + 268 * S, py = Y0 + 29 * S; return head('Pin the people you talk to most.', t - s) + sub('Works wherever each chat has its own web address, so not on WhatsApp or Snapchat', t - s - .9, 620, '', 800) + panel('panel', openAt(t, s + .05)) + bar('rail') + (r > 0 ? el('ring', `left:${pw - 42}px;top:${py - 42}px;transform:scale(${r})`) : '') + (a > 0 ? el('', `left:${x - 62}px;top:${y - 82}px;width:124px;height:164px;border:9px solid #FF3B6B;border-radius:62px;transform:scale(${a})`) : ''); }],
  [6, C.sky, (t, s, n) => head('Pull a chat out while you work.', t - s) + page(out((t - s - .2) / .6)) + bar('rail') + floater(t, at(6, 'drag', 1, .35) + .2, n - .15)],
  [7, C.green, (t, s, n) => { const c = at(7, 'change', 1, .45), m = at(7, 'move', 1, .7), k = themeAt(t, s + .7, c - .1);
    if (t < c - .1) return head('Seven themes. Or your own colours.', t - s) + panel('theme-' + k, openAt(t, s + .1)) + bar('theme-' + k);
    if (t < m) return head('Bigger, smaller, or barely there.', t - c + .1) + ['rail-min', 'rail-small', 'rail-clear', 'rail'].map((r, i) => { const w = [84, 74, 84, 84][i] * S * .92; return im(r, W - (4 - i) * 165 + 30, mix(H + 40, 40, back((t - c - i * .12) / .55)), w); }).join('');
    const p = back((t - m - .15) / .6), hs = 1.25; return head('Top, bottom, left or right.', t - m) + im('hpanel', 960, H + 8 - 828 * hs * io((t - m - .8) / .5) - 0, 733 * hs, `clip-path:inset(0 0 ${84 * hs}px 0)`) + im('hbar', 960, mix(H + 10, H - 84 * hs - 4, p), 733 * hs); }],
  [8, C.lav, (t, s) => { const o = at(8, 'plus', 1, .5) + .15, g = at(8, 'sign', 1, .8), q = o - .7; return head(t < q ? 'Run the setup file.' : 'Press + and pick your chats.', t < q ? t - s : t - q) + (t < q ? el('card', `left:${HX}px;top:470px;width:1080px;opacity:${out((t - s - .4) / .4)};transform:translateY(${(1 - out((t - s - .4) / .5)) * 60}px)`, `<b>Social-Bubble-Central-Setup-${DATA.version}.exe</b>Double-click it to install`) : '') + sub('Sign in the way you always do. You stay signed in after a restart.', t - g, 480, '', 820) + panel('add', openAt(t, o)) + bar(t > o ? 'add' : 'rail') + clicker(t, 606, o, o, o + .8); }],
  [9, C.violet, (t, s) => endCard(t, s) + bar('rail')]];
const SC = tall ? REEL : TUBE;
const startOf = (k) => k === 0 ? 0 : k >= SC.length ? END : L[SC[k][0]].start - .3;
window.render = (t) => {
  let k = SC.length - 1; while (startOf(k) > t) k--;
  const s = startOf(k), bg = SC[k][1], prev = k ? SC[k - 1][1] : bg, w = io((t - s) / .5) * 100;
  document.body.style.background = prev === bg || w >= 100 ? bg : `linear-gradient(${tall ? 90 : 270}deg,${bg} ${w}%,${prev} ${w}%)`; // each colour wipes out from the bar
  document.getElementById('s').innerHTML = SC[k][2](t, s, startOf(k + 1));
};
// moments that get a soft sound: [kind, seconds]
window.cues = () => tall
  ? [['whoosh', L[1].start - .1], ['click', at(2, 'click', 1, .05) + .25], ['click', at(2, 'click', 2, .6) + .3], ['pops', startOf(3) + .3], ['whoosh', startOf(5) + .1], ['pop', startOf(6) + .3]]
  : [['pop', startOf(1) + .1], ['whoosh', at(1, 'puts', 1, .5) + .2], ['click', at(2, 'click', 1, .35) + .3], ['click', at(2, 'click', 2, .7) + .4], ['pops', startOf(3) + .3], ['click', at(4, 'add', 1, .25)], ['pop', at(5, 'bubbles', 1, .8) - .2], ['click', at(6, 'drag', 1, .35) + .2], ['pop', at(6, 'drag', 1, .35) + 1.3], ['whoosh', at(7, 'change', 1, .45)], ['whoosh', at(7, 'move', 1, .7) + .15], ['click', at(8, 'plus', 1, .5) + .15], ['pop', startOf(9) + .3]];
