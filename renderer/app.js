'use strict';

/* global CATALOG, catalogByType, applyTweaks, nextZoom, titleUnread, acceleratorFromEvent, displayAccelerator,
          fillServiceIcon, fillChatIcon, newIcon, chatNameFromTitle, isPinnableChatUrl,
          CATALOG_GROUPS, serverServiceUrl, svcLabel, accountsOf, nextAccountLabel, accountTag,
          serviceLayout, mobileUserAgent, fitToWidth, watchFit,
          THEMES, ACCENTS, SYSTEM_THEME, BUBBLE_SHAPES, APPEARANCE_DEFAULTS, resolveTheme, applyTheme,
          onSystemThemeChange, normalizeAppearance, FONTS, CUSTOM_DEFAULTS, customTheme, contrastRatio,
          normalizeBar, barVars, barServices, BAR_DEFAULTS,
          MEM_TIMES, normalizeSleep, isUnused, nextCheck, checkOutcome, resumeUrl, BUSY_PROBE, formatMB */

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let settings = null;
let expandedState = false;
let activeId = null;         // service id currently shown in the panel
let activeChatId = null;     // pinned chat (of activeId) last opened from its bubble
let currentView = null;      // 'service' | 'settings' | 'add' | 'onboarding' | 'empty'
let windowVisible = true;
let peeking = false;         // slid into the edge, sliver showing
let peekGuard = 0;           // ignore mouse right after sliding away
let popRequested = false;    // a slide-out request is in flight
let lastActivity = Date.now();
let graceUntil = 0;          // no auto-hide until this timestamp (after reveals)

const webviews = new Map();  // id -> <webview>
const titleCounts = new Map();
const probeCounts = new Map();
const unread = new Map();
const baseline = new Map();  // id -> creation ts (ignore "increases" right after load)
const detachedIds = new Set(); // floating bubbles: "<svc id>" or "<svc id>~<chat id>"

// ---------------------------------------------------------------------------
// DOM handles
// ---------------------------------------------------------------------------
const appEl = document.getElementById('app');
const panel = document.getElementById('panel');
const viewsEl = document.getElementById('views');
const bubblesEl = document.getElementById('bubbles');
const panelName = document.getElementById('panel-name');
const panelIcon = document.getElementById('panel-icon');
const toastEl = document.getElementById('toast');

const ICONS = {
  reload: 'M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  external: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
  settings: 'M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94L14.4 2.81a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.61 3.61 0 0 1 8.4 12c0-1.98 1.62-3.6 3.6-3.6s3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  collapse: 'M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z',
  ghost: 'M12 2a7 7 0 0 0-7 7v12l2.5-2 2.5 2 2-2 2 2 2.5-2 2.5 2V9a7 7 0 0 0-7-7z',
  bell: 'M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  detach: 'M21 3H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H3V7h18v12zm-2-2h-6v-4h6v4z',
  pin: 'M16 9V4h1a1 1 0 0 0 0-2H7a1 1 0 0 0 0 2h1v5a3 3 0 0 1-3 3v2h5.97v7l1 1 1-1v-7H19v-2a3 3 0 0 1-3-3z',
  eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'
};

function svg(name) {
  return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="${ICONS[name]}"/></svg>`;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getSvc(id) {
  return settings.services.find((s) => s.id === id) || null;
}

// Service icon: bundled brand logo → favicon → letter (see svc-icon.js).
function iconNode(svc, cls) {
  return newIcon(cls, (el) => fillServiceIcon(el, svc));
}

function getChat(svcId, chatId) {
  const svc = getSvc(svcId);
  return (svc && (svc.chats || []).find((c) => c.id === chatId)) || null;
}

const chatKey = (svcId, chatId) => `${svcId}~${chatId}`;

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
}

function bump() {
  lastActivity = Date.now();
  // hovering the sliver while tucked away slides the rail back out
  if (peeking && !popRequested && Date.now() > peekGuard) {
    popRequested = true;
    window.bubbly.setMode('out');
  }
}

// ---------------------------------------------------------------------------
// Expand / collapse (window physically resizes so it never blocks clicks;
// the panel itself slides in from the edge via CSS for a smooth feel)
// ---------------------------------------------------------------------------
async function setExpanded(v) {
  if (expandedState === v) return;
  expandedState = v;
  bump();
  if (v) {
    await window.bubbly.setExpanded(true);
    appEl.classList.remove('collapsed');
    panel.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('open')));
  } else {
    panel.classList.remove('open');
    await new Promise((r) => setTimeout(r, 200)); // let the slide-out play
    panel.hidden = true;
    appEl.classList.add('collapsed');
    currentView = null;
    renderBubbles();          // drop the active bubble ring
    for (const el of ['rail-settings', 'rail-add', 'btn-settings']) {
      document.getElementById(el).classList.remove('on');
    }
    await window.bubbly.setExpanded(false);
  }
}

function showStaticView(name) {
  for (const el of viewsEl.querySelectorAll('.static-view')) el.hidden = true;
  for (const wv of webviews.values()) wv.classList.add('hidden-view');
  const el = document.getElementById('view-' + name);
  if (el) el.hidden = false;
  currentView = name;
  updateHeader();
}

async function openService(id, { keepChat = false } = {}) {
  const svc = getSvc(id);
  if (!svc) return;
  if (detachedIds.has(id)) { window.bubbly.focusDetached(id); return; }
  await setExpanded(true);
  activeId = id;
  touch(id);
  if (!keepChat) activeChatId = null;
  currentView = 'service';
  for (const el of viewsEl.querySelectorAll('.static-view')) el.hidden = true;
  for (const [sid, wv] of webviews) wv.classList.toggle('hidden-view', sid !== id);
  ensureWebview(svc).classList.remove('hidden-view');
  const refit = fitters.get(id);
  if (refit) refit();                 // make sure what's shown has no sideways scrollbar
  updateHeader();
  renderBubbles();
}

// Open a pinned chat: in the panel, or in its service's / its own floating bubble.
async function openChat(svcId, chatId) {
  const svc = getSvc(svcId);
  const chat = getChat(svcId, chatId);
  if (!svc || !chat) return;
  const key = chatKey(svcId, chatId);
  if (detachedIds.has(key)) { window.bubbly.focusDetached(key); return; }
  if (detachedIds.has(svcId)) { window.bubbly.navigateDetached(svcId, chat.url); return; }

  activeChatId = chatId;
  await openService(svcId, { keepChat: true });
  const wv = webviews.get(svcId);
  if (!wv) return;
  let current = '';
  try { current = wv.getURL(); } catch { /* not loaded yet */ }
  if (current !== chat.url) {
    try { wv.loadURL(chat.url); } catch { wv.src = chat.url; }   // before first load: just set src
  }
  updateHeader();
}

// Pop a pinned chat out as its own floating bubble (shares the service's login).
async function detachChat(svcId, chatId, opts = {}) {
  const chat = getChat(svcId, chatId);
  if (!chat) return;
  const key = chatKey(svcId, chatId);
  if (detachedIds.has(key)) {
    if (opts.at) window.bubbly.detachService(key, opts); else window.bubbly.focusDetached(key);   // move it to the drop point
    return;
  }
  detachedIds.add(key);
  await window.bubbly.detachService(key, opts);
  toast(`${chat.name} popped out as a floating bubble`);
  renderBubbles();
}

// Pop a service out into its own standalone window (shares the same login).
async function detachService(id, opts = {}) {
  const svc = getSvc(id);
  if (!svc) return;
  if (detachedIds.has(id)) {
    if (opts.at) window.bubbly.detachService(id, opts); else window.bubbly.focusDetached(id);   // move it to the drop point
    return;
  }
  detachedIds.add(id);
  const keep = unread.get(id) || 0;   // the bubble reports its own count from here on
  destroyWebview(id);                 // stop the in-panel copy so it isn't running twice
  unread.set(id, keep);
  await window.bubbly.detachService(id, opts);
  toast(`${svcLabel(svc)} popped out as a floating bubble`);

  // leave the panel showing something sensible
  if (activeId === id) {
    const next = settings.services.find((s) => !detachedIds.has(s.id));
    if (next) openService(next.id);
    else setExpanded(false);
  }
  renderBubbles();
}

async function openPanelView(name) {
  await setExpanded(true);
  activeId = null;
  showStaticView(name);
  renderBubbles();
}

function updateHeader() {
  const svc = activeId ? getSvc(activeId) : null;
  const chat = svc && activeChatId ? getChat(svc.id, activeChatId) : null;
  panelIcon.innerHTML = '';
  if (svc) {
    panelName.textContent = chat ? `${chat.name} · ${svcLabel(svc)}` : svcLabel(svc);
    panelIcon.appendChild(newIcon('hdr-icon', (el) => (chat ? fillChatIcon(el, chat, svc) : fillServiceIcon(el, svc))));
  } else {
    const titles = { settings: 'Settings', add: 'Add a service', onboarding: 'Welcome', empty: 'Social Bubble Central' };
    panelName.textContent = titles[currentView] || 'Social Bubble Central';
  }
  document.getElementById('btn-reload').style.display = svc ? '' : 'none';
  document.getElementById('btn-detach').style.display = svc ? '' : 'none';
  document.getElementById('btn-external').style.display = svc ? '' : 'none';
  document.getElementById('btn-pin').style.display = svc ? '' : 'none';
  renderAccountBar(svc);

  // highlight the rail nav item whose view is showing (so it reads as a toggle)
  const open = expandedState ? currentView : null;
  document.getElementById('rail-settings').classList.toggle('on', open === 'settings');
  document.getElementById('rail-add').classList.toggle('on', open === 'add');
  document.getElementById('btn-settings').classList.toggle('on', open === 'settings');
}

// ---------------------------------------------------------------------------
// Webviews
// ---------------------------------------------------------------------------
const fitters = new Map();   // service id -> re-check its fit (see watchFit)
const overflowTipShown = new Set();
const DESKTOP_UA = navigator.userAgent;   // already without the Electron token (main.js)
const MOBILE_UA = mobileUserAgent((navigator.userAgent.match(/Chrome\/([\d.]+)/) || [])[1]);

// forCheck: a quick look at a sleeping chat (it stays asleep); anything else wakes it.
function ensureWebview(svc, { forCheck = false } = {}) {
  const resume = forCheck ? null : wake(svc.id);
  let wv = webviews.get(svc.id);
  if (wv) return wv;

  wv = document.createElement('webview');
  wv.setAttribute('partition', 'persist:' + svc.id);
  wv.setAttribute('allowpopups', '');
  wv.setAttribute('webpreferences', 'backgroundThrottling=false,contextIsolation=true,sandbox=true');
  // Services whose desktop site is too wide for the panel get their phone layout.
  if (serviceLayout(svc) === 'mobile') wv.setAttribute('useragent', MOBILE_UA);
  wv.classList.add('hidden-view');
  wv.src = resume || svc.url;
  viewsEl.appendChild(wv);
  webviews.set(svc.id, wv);
  // Zoom wide pages out until they fit the panel (no sideways scrollbar).
  // Even the smallest readable zoom isn't enough: suggest a fix, once per service.
  wv.addEventListener('fit-overflow', () => {
    const cur = getSvc(svc.id);
    if (!cur || overflowTipShown.has(svc.id) || wv.classList.contains('hidden-view')) return;
    overflowTipShown.add(svc.id);
    toast(serviceLayout(cur) === 'mobile'
      ? `${svcLabel(cur)} is wider than the panel — widen it in Settings → Dock, or pop it out as a floating bubble`
      : `${svcLabel(cur)} is wider than the panel — right-click its bubble → Use mobile layout, or widen the panel`);
  });
  fitters.set(svc.id, watchFit(wv, () => getSvc(svc.id) || svc, () => settings.autoFit !== false,
    () => !wv.classList.contains('hidden-view') && expandedState));
  baseline.set(svc.id, Date.now());

  wv.addEventListener('page-title-updated', (e) => {
    titleCounts.set(svc.id, titleUnread(e.title));
    recomputeUnread(svc.id);
  });

  // Clicking one of this chat's desktop notifications → show Social Bubble Central on that chat.
  wv.addEventListener('ipc-message', (e) => {
    if (e.channel !== 'notification-click') return;
    window.bubbly.showWindow();
    openService(svc.id);
  });

  // Inject per-service layout fixes (e.g. make Discord usable when narrow).
  wv.addEventListener('dom-ready', () => applyTweaks(wv, getSvc(svc.id) || svc));

  wv.addEventListener('did-fail-load', (e) => {
    if (e.errorCode !== -3 && e.isMainFrame && checking !== svc.id) {
      toast(`${svcLabel(svc)} failed to load — right-click its bubble to reload`);
    }
  });

  return wv;
}

// Close a service's page, which frees its memory. Its unread count stays.
function closePage(id) {
  const wv = webviews.get(id);
  if (wv) wv.remove();
  webviews.delete(id);
  fitters.delete(id);
  titleCounts.delete(id);
  probeCounts.delete(id);
  baseline.delete(id);
}

function destroyWebview(id) {
  closePage(id);
  unread.delete(id);
  asleep.delete(id);
  if (checking === id) checking = null;
}

// Stagger-load every service so unread detection works without a burst
// (chats left unused for longer than the memory saver allows start out asleep).
function preloadWebviews() {
  let delay = 400;
  for (const svc of settings.services) {
    if (webviews.has(svc.id) || detachedIds.has(svc.id) || asleep.has(svc.id)) continue;
    if (!usedAt[svc.id]) touch(svc.id);
    if (unusedNow(svc)) {
      asleep.set(svc.id, { url: null, nextCheck: Date.now() + MEM_TIMES.firstCheck, quiet: true });
      markSleep(svc.id);
      continue;
    }
    setTimeout(() => { if (getSvc(svc.id) && !detachedIds.has(svc.id)) ensureWebview(svc); }, delay);
    delay += 2200;
  }
}

// ---------------------------------------------------------------------------
// Memory saver: unused chats sleep (rules in memory.js)
// ---------------------------------------------------------------------------
const asleep = new Map();    // service id -> { url: page to come back to, nextCheck, quiet }
let checking = null;         // sleeping service whose page is open for a quick look
let usedAt = {};             // service id -> when it was last on screen (kept across restarts)
try { usedAt = JSON.parse(localStorage.getItem('usedAt')) || {}; } catch { /* start fresh */ }

function touch(id) {
  usedAt[id] = Date.now();
  try { localStorage.setItem('usedAt', JSON.stringify(usedAt)); } catch { /* only kept for this run */ }
}

const onScreen = (id) => activeId === id && currentView === 'service' && expandedState;
const unusedNow = (svc) => isUnused({
  now: Date.now(), usedAt: usedAt[svc.id], sleepAfter: settings.sleepAfter, keepAwake: svc.keepAwake
});

// Show on the rail whether a chat is asleep.
function markSleep(id) {
  const b = bubblesEl.querySelector(`.bubble.svc[data-id="${id}"]`);
  const svc = getSvc(id);
  if (!b || !svc || detachedIds.has(id)) return;
  b.classList.toggle('asleep', asleep.has(id));
  b.title = bubbleTitle(svc);
}

// Stop treating a chat as asleep. Returns the page it was on, if it was. (Doesn't
// count as using it: chats are also loaded at launch, and that isn't use.)
function wake(id) {
  const z = asleep.get(id);
  if (!z) return null;
  asleep.delete(id);
  markSleep(id);
  if (checking === id) {             // opened in the middle of a check: keep that page
    checking = null;
    recomputeUnread(id);
  }
  return z.url;
}

// Put one chat to sleep, unless that would interrupt something. True if it now sleeps.
async function sleepService(id, popups) {
  const svc = getSvc(id);
  const wv = webviews.get(id);
  if (!svc || !wv || svc.keepAwake || onScreen(id) || popups.includes(id)) return false;
  let busy = true;                   // no answer (still loading, or stuck): leave it alone
  try {
    busy = wv.isCurrentlyAudible() || await Promise.race([
      wv.executeJavaScript(BUSY_PROBE, false),
      new Promise((r) => setTimeout(() => r(true), 3000))
    ]);
  } catch { /* not ready */ }
  // things may have changed while the page was answering
  const cur = getSvc(id);
  if (busy || !cur || cur.keepAwake || webviews.get(id) !== wv || onScreen(id) || checking === id) return false;
  let url = null;
  try { url = resumeUrl(wv.getURL(), svc.url); } catch { /* wake on the service's own page */ }
  closePage(id);
  asleep.set(id, { url, nextCheck: Date.now() + MEM_TIMES.checkEvery, quiet: false });
  markSleep(id);
  return true;
}

// Resolves true once a page being checked has loaded and had time to sync, or
// already shows something new; false if it failed or the check was called off.
function pageSettled(id, wv, before) {
  return new Promise((resolve) => {
    let loaded = false;
    let settleTimer = null;
    const done = (ok) => {
      clearInterval(poll); clearTimeout(settleTimer); clearTimeout(limit);
      resolve(ok);
    };
    wv.addEventListener('did-stop-loading', () => {
      loaded = true;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => done(true), MEM_TIMES.settle);
    });
    wv.addEventListener('did-fail-load', (e) => { if (e.errorCode !== -3 && e.isMainFrame) done(false); });
    const poll = setInterval(() => {
      if (checking !== id) done(false);
      else if ((titleCounts.get(id) || 0) > before) done(true);
    }, 1000);
    const limit = setTimeout(() => done(loaded), MEM_TIMES.checkMax);
  });
}

// Open a sleeping chat's page out of sight, read its unread count, close it again.
async function checkSleeping(id) {
  const svc = getSvc(id);
  const z = asleep.get(id);
  const before = unread.get(id) || 0;
  checking = id;
  const wv = ensureWebview(svc, { forCheck: true });
  const ok = await pageSettled(id, wv, before);
  const cat = catalogByType(svc.type);
  if (ok && cat && cat.probe) {
    const v = await wv.executeJavaScript(cat.probe, false).catch(() => -1);
    if (checking === id && typeof v === 'number') probeCounts.set(id, v);
  }
  if (checking !== id || asleep.get(id) !== z) return;   // opened or removed meanwhile
  const after = Math.max(titleCounts.get(id) || 0, probeCounts.has(id) ? probeCounts.get(id) : 0);
  checking = null;
  if (!ok) {                          // offline or the site is down: keep the old count, try later
    closePage(id);
    z.nextCheck = Date.now() + MEM_TIMES.checkEvery;
    return;
  }
  const r = checkOutcome({ before, after, muted: (getSvc(id) || svc).muted, quiet: z.quiet });
  if (r.wake) {                       // something is going on there: stay live for a while
    wake(id);
    touch(id);
  } else {
    closePage(id);
    z.quiet = false;
    z.nextCheck = Date.now() + MEM_TIMES.checkEvery;
  }
  setUnread(id, r.count, { increased: r.alert });
  if (r.alert) window.bubbly.alertChat(id, r.count);
}

let memoryBusy = false;
async function memoryTick() {
  if (!settings || memoryBusy) return;
  memoryBusy = true;
  try {
    if (activeId && onScreen(activeId)) touch(activeId);
    for (const id of detachedIds) if (!id.includes('~')) touch(id);     // floating bubbles count as used
    for (const id of webviews.keys()) {                                   // listening counts too
      try { if (webviews.get(id).isCurrentlyAudible()) touch(id); } catch { /* not ready */ }
    }
    for (const id of asleep.keys()) if (!getSvc(id)) asleep.delete(id);

    const unused = settings.services.filter((s) => webviews.has(s.id) && unusedNow(s));
    if (unused.length) {
      const { popups } = await window.bubbly.memoryStats();
      for (const svc of unused) await sleepService(svc.id, popups);
    }
    // one check at a time, so a round of checks never adds up to much memory
    let id;
    while (navigator.onLine && (id = nextCheck(asleep, Date.now()))) await checkSleeping(id);
  } finally {
    memoryBusy = false;
  }
}
setInterval(memoryTick, MEM_TIMES.tick);

// "Free up now": every chat that isn't in use sleeps straight away.
async function freeMemoryNow() {
  const before = await window.bubbly.memoryStats();
  let n = 0;
  for (const id of [...webviews.keys()]) if (id !== checking && await sleepService(id, before.popups)) n++;
  await new Promise((r) => setTimeout(r, 1200));      // the closed pages' processes take a moment to end
  const after = await window.bubbly.memoryStats();
  renderMemory(after);
  toast(n
    ? `Freed about ${formatMB(before.total - after.total)} — ${n} chat${n > 1 ? 's' : ''} now asleep`
    : 'Nothing to free: every open chat is in use or kept awake');
}

// Settings → Memory: what each chat is using, and which ones stay awake.
function renderMemory(stats) {
  const list = document.getElementById('mem-list');
  const sleeping = settings.services.filter((s) => asleep.has(s.id)).length;
  const n = settings.services.length;
  document.getElementById('mem-now').textContent = `About ${formatMB(stats.total)}`
    + (n ? ` · ${n - sleeping} chat${n - sleeping === 1 ? '' : 's'} awake, ${sleeping} asleep` : '');
  document.getElementById('mem-head').hidden = !n;
  const key = settings.services.map((s) => `${s.id}:${svcLabel(s)}`).join('|');
  if (list.dataset.key !== key) {     // rebuild only when the list changes, so toggles keep focus
    list.dataset.key = key;
    list.innerHTML = '';
    for (const svc of settings.services) {
      const row = document.createElement('div');
      row.className = 'svc-row';
      row.dataset.id = svc.id;
      row.appendChild(iconNode(svc, 'dot'));
      const name = document.createElement('span');
      name.className = 'svc-name';
      name.textContent = svcLabel(svc);
      const use = document.createElement('span');
      use.className = 'mem-use';
      const tgl = document.createElement('button');
      tgl.className = 'toggle';
      tgl.setAttribute('aria-label', `Keep ${svcLabel(svc)} awake`);
      tgl.addEventListener('click', () => setKeepAwake(svc.id, !getSvc(svc.id).keepAwake));
      row.append(name, use, tgl);
      list.appendChild(row);
    }
  }
  for (const svc of settings.services) {
    const row = list.querySelector(`[data-id="${svc.id}"]`);
    const mb = stats.services[svc.id] || 0;
    row.querySelector('.mem-use').textContent = asleep.has(svc.id) ? 'Asleep' : (mb ? formatMB(mb) : 'Starting…');
    const tgl = row.querySelector('.toggle');
    tgl.classList.toggle('on', !!svc.keepAwake);
    tgl.setAttribute('aria-pressed', String(!!svc.keepAwake));
  }
}

async function refreshMemory() {
  if (settings && currentView === 'settings' && expandedState) renderMemory(await window.bubbly.memoryStats());
}
setInterval(refreshMemory, 4000);

async function setKeepAwake(id, on) {
  const svc = getSvc(id);
  if (!svc) return;
  if (on) svc.keepAwake = true; else delete svc.keepAwake;
  await window.bubbly.saveSettings({ services: settings.services });
  if (on && asleep.has(id)) ensureWebview(getSvc(id));
  refreshMemory();
}

// Settings → Memory → never: bring back whatever is asleep.
function wakeAll() {
  let delay = 0;
  for (const id of [...asleep.keys()]) {
    setTimeout(() => { if (asleep.has(id) && getSvc(id)) ensureWebview(getSvc(id)); }, delay);
    delay += 2200;
  }
}

// DOM probes for services whose page title never shows a count (e.g. Instagram)
setInterval(() => {
  for (const svc of settings ? settings.services : []) {
    const cat = catalogByType(svc.type);
    const wv = webviews.get(svc.id);
    if (!cat || !cat.probe || !wv) continue;
    try {
      wv.executeJavaScript(cat.probe, false).then((v) => {
        probeCounts.set(svc.id, typeof v === 'number' ? v : -1);
        recomputeUnread(svc.id);
      }).catch(() => {});
    } catch { /* webview not ready yet */ }
  }
}, 20000);

// ---------------------------------------------------------------------------
// Unread tracking
// ---------------------------------------------------------------------------
function recomputeUnread(id) {
  if (checking === id) return;       // a quick look at a sleeping chat reports once, at the end
  const t = titleCounts.get(id) || 0;
  const p = probeCounts.has(id) ? probeCounts.get(id) : -1;
  setUnread(id, p >= 0 ? Math.max(p, t) : t);
}

function unreadTotal() {
  return settings.services.reduce((sum, s) => sum + (s.muted ? 0 : (unread.get(s.id) || 0)), 0);
}

// Tell main (tray + ghost reveal) and the rail glow about the current total.
function pushTotal(increased = false) {
  const total = unreadTotal();
  document.body.classList.toggle('has-unread', total > 0);
  window.bubbly.updateUnread({ total, increased });
}

// opts.increased overrides the settle heuristic (used for floating bubbles,
// which run their own settle window).
function setUnread(id, count, opts = {}) {
  const svc = getSvc(id);
  if (!svc) return;
  count = Math.max(0, count | 0);
  const prev = unread.get(id) || 0;
  if (count === prev) return;
  unread.set(id, count);
  updateBadge(id);
  const shown = activeId && currentView === 'service' && getSvc(activeId);
  if (shown && shown.type === svc.type) renderAccountBar(shown);   // counts on the account chips

  const settled = Date.now() - (baseline.get(id) || 0) > 15000;
  const increased = !svc.muted && (opts.increased ?? (count > prev && settled));

  if (increased) {
    const b = bubblesEl.querySelector(`.bubble.svc[data-id="${id}"]`);
    if (b) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
  }
  pushTotal(increased);
}

// Zoom the given service's webview and remember the level.
function zoomService(id, key) {
  const svc = getSvc(id);
  const wv = webviews.get(id);
  if (!svc || !wv) return;
  try {
    if (key === '0') {                // back to the automatic fit
      svc.zoom = null;
      window.bubbly.setZoom(id, null);
      fitToWidth(wv, svc, { enabled: settings.autoFit !== false, fromBase: true })
        .then((z) => toast(`${svcLabel(svc)} zoom: automatic${z ? ` (${Math.round(z * 100)}%)` : ''}`));
      return;
    }
    const z = nextZoom(wv.getZoomFactor(), key, svc.type);
    wv.setZoomFactor(z);
    svc.zoom = z;
    window.bubbly.setZoom(id, z);
    toast(`${svcLabel(svc)} zoom ${Math.round(z * 100)}% (Ctrl+0 for automatic)`);
  } catch { /* not ready */ }
}

function updateBadge(id) {
  const b = bubblesEl.querySelector(`.bubble.svc[data-id="${id}"] .badge`);
  if (!b) return;
  const n = unread.get(id) || 0;
  b.hidden = n <= 0;
  const dot = normalizeBar(settings.bar).badges === 'dot';
  b.textContent = dot ? '' : (n > 99 ? '99+' : String(n));
  b.title = dot && n > 0 ? `${n} unread` : '';
}

// ---------------------------------------------------------------------------
// Rail bubbles
// ---------------------------------------------------------------------------
let draggedId = null;
let recordingHotkey = false;

// ---- Drag a bubble off the rail to make it a floating bubble ----
// HTML drag events report where the pointer is on screen; if the drag ends
// outside this window, the bubble pops out right there.
let dragPoint = null;
function trackDragPoint(e) {
  if (e.screenX || e.screenY) dragPoint = { x: e.screenX, y: e.screenY };
}
function dropPointOutside(e) {
  const p = (e.screenX || e.screenY) ? { x: e.screenX, y: e.screenY } : dragPoint;
  dragPoint = null;
  if (!p) return null;
  const inside = p.x >= window.screenX && p.x < window.screenX + window.outerWidth &&
                 p.y >= window.screenY && p.y < window.screenY + window.outerHeight;
  return inside ? null : p;
}

// Each service is a group: its logo bubble, then (if any) a second set of
// smaller bubbles for the chats pinned from it. Groups drag to reorder.
function renderBubbles() {
  bubblesEl.innerHTML = '';
  const horizontal = settings.orientation === 'horizontal';
  const bar = normalizeBar(settings.bar);
  for (const svc of barServices(settings.services)) {
    const group = document.createElement('div');
    group.className = 'svc-group';
    group.dataset.id = svc.id;
    group.appendChild(serviceBubble(svc));

    const chats = svc.chats || [];
    if (chats.length && !svc.chatsHidden && bar.show.chats) {
      const box = document.createElement('div');
      box.className = 'chat-group';
      for (const chat of chats) box.appendChild(chatBubble(svc, chat));
      group.appendChild(box);
    }

    group.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (!draggedId || draggedId === svc.id) return;
      const dragged = bubblesEl.querySelector(`.svc-group[data-id="${draggedId}"]`);
      if (!dragged) return;
      const rect = group.getBoundingClientRect();
      const before = horizontal
        ? e.clientX < rect.left + rect.width / 2
        : e.clientY < rect.top + rect.height / 2;
      bubblesEl.insertBefore(dragged, before ? group : group.nextSibling);
    });

    bubblesEl.appendChild(group);
    updateBadge(svc.id);
  }
}

function detachDot() {
  const pin = document.createElement('span');
  pin.className = 'detach-dot';
  pin.innerHTML = svg('detach');
  return pin;
}

function bubbleTitle(svc) {
  const pinned = (svc.chats || []).length;
  const state = detachedIds.has(svc.id) ? ' (floating bubble — click to show)'
    : asleep.has(svc.id) ? ' (asleep — click to wake)' : '';
  return svcLabel(svc) + state
    + (pinned && svc.chatsHidden ? ` · ${pinned} pinned chat${pinned > 1 ? 's' : ''} hidden` : '');
}

function serviceBubble(svc) {
  const b = document.createElement('button');
  b.className = 'bubble svc';
  b.dataset.id = svc.id;
  const isDetached = detachedIds.has(svc.id);
  b.title = bubbleTitle(svc);
  b.draggable = true;
  if (svc.id === activeId && expandedState && !activeChatId) b.classList.add('active');
  if (svc.muted) b.classList.add('muted');
  if (isDetached) b.classList.add('detached');
  else if (asleep.has(svc.id)) b.classList.add('asleep');

  b.appendChild(iconNode(svc, 'monogram'));
  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.hidden = true;
  b.appendChild(badge);
  if (svc.account) {
    const tag = document.createElement('span');
    tag.className = 'acct-tag';
    tag.textContent = accountTag(svc.account);
    b.appendChild(tag);
  }
  if (isDetached) b.appendChild(detachDot());

  b.addEventListener('click', () => {
    if (activeId === svc.id && expandedState && !activeChatId) setExpanded(false);
    else openService(svc.id);
  });
  b.addEventListener('contextmenu', (e) => { e.preventDefault(); bubbleMenu(svc); });
  b.addEventListener('dragstart', (e) => {
    draggedId = svc.id;
    dragPoint = null;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', svcLabel(svc));
    b.closest('.svc-group').classList.add('dragging');
  });
  b.addEventListener('drag', trackDragPoint);
  b.addEventListener('dragend', (e) => {
    b.closest('.svc-group')?.classList.remove('dragging');
    draggedId = null;
    const at = dropPointOutside(e);
    if (at) {                       // dropped off the rail: float it there, keep the old order
      renderBubbles();
      detachService(svc.id, { at });
      return;
    }
    persistBubbleOrder();
  });
  return b;
}

function chatBubble(svc, chat) {
  const key = chatKey(svc.id, chat.id);
  const b = document.createElement('button');
  b.className = 'bubble chat';
  b.dataset.chat = key;
  const isDetached = detachedIds.has(key);
  b.title = `${chat.name} · ${svcLabel(svc)}` + (isDetached ? ' (floating bubble — click to show)' : '');
  if (svc.id === activeId && chat.id === activeChatId && expandedState) b.classList.add('active');
  if (isDetached) b.classList.add('detached');
  b.appendChild(newIcon('monogram chat-icon', (el) => fillChatIcon(el, chat, svc)));
  if (isDetached) b.appendChild(detachDot());

  // a pinned chat can be dragged off the rail too
  b.draggable = true;
  b.addEventListener('dragstart', (e) => {
    dragPoint = null;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', chat.name);
  });
  b.addEventListener('drag', trackDragPoint);
  b.addEventListener('dragend', (e) => {
    const at = dropPointOutside(e);
    if (at) detachChat(svc.id, chat.id, { at });
  });

  b.addEventListener('click', () => {
    if (svc.id === activeId && chat.id === activeChatId && expandedState) setExpanded(false);
    else openChat(svc.id, chat.id);
  });
  b.addEventListener('contextmenu', (e) => { e.preventDefault(); chatMenu(svc, chat); });
  return b;
}

function persistBubbleOrder() {
  // Reorder the services on the bar; ones hidden from it keep their places.
  const order = [...bubblesEl.querySelectorAll('.svc-group')].map((el) => getSvc(el.dataset.id)).filter(Boolean);
  if (order.length !== barServices(settings.services).length) return;
  let i = 0;
  settings.services = settings.services.map((s) => (s.hideFromBar ? s : order[i++]));
  window.bubbly.saveSettings({ services: settings.services });
}

async function saveServices() {
  await window.bubbly.saveSettings({ services: settings.services });
  renderBubbles();
  renderSettingsServices();
}

async function bubbleMenu(svc) {
  const floating = detachedIds.has(svc.id);
  const pinned = (svc.chats || []).length;
  const items = [
    { label: `Open ${svcLabel(svc)}`, value: 'open' },
    floating
      ? { label: 'Show floating bubble', value: 'focus-detached' }
      : { label: 'Pop out as floating bubble', value: 'detach' },
    { label: 'Pin the chat that’s open…', value: 'pin', enabled: !floating },
    ...(pinned ? [{ label: svc.chatsHidden ? `Show pinned chats (${pinned})` : 'Hide pinned chats', value: 'toggle-chats' }] : []),
    { type: 'separator' },
    ...(svc.type !== 'custom' ? [{ label: `Add another ${svc.name} account\u2026`, value: 'add-account' }] : []),
    ...(svc.account || accountsOf(settings.services, svc).length > 1 ? [{ label: 'Rename account\u2026', value: 'rename-account' }] : []),
    { label: 'Sign out\u2026', value: 'sign-out' },
    { type: 'separator' },
    { label: 'Reload', value: 'reload' },
    { label: serviceLayout(svc) === 'mobile' ? 'Use desktop layout' : 'Use mobile layout (fits narrow panels)', value: 'layout' },
    { label: svc.muted ? 'Unmute notifications' : 'Mute notifications', value: 'mute' },
    { label: 'Open in browser', value: 'external' },
    { type: 'separator' },
    { label: 'Remove service', value: 'remove' }
  ];
  const action = await window.bubbly.popupMenu(items);
  switch (action) {
    case 'open':
      openService(svc.id);
      break;
    case 'detach':
      detachService(svc.id);
      break;
    case 'focus-detached':
      window.bubbly.focusDetached(svc.id);
      break;
    case 'pin':
      await openService(svc.id, { keepChat: true });
      pinCurrentChat();
      break;
    case 'add-account':
      addAccount(svc);
      break;
    case 'rename-account':
      renameAccount(svc);
      break;
    case 'sign-out':
      signOutAccount(svc);
      break;
    case 'toggle-chats':
      svc.chatsHidden = !svc.chatsHidden;
      await saveServices();
      break;
    case 'reload': {
      if (floating) { window.bubbly.focusDetached(svc.id); break; }
      const wv = webviews.get(svc.id) || ensureWebview(svc);
      try { wv.reload(); } catch { /* not ready */ }
      break;
    }
    case 'layout': {
      svc.layout = serviceLayout(svc) === 'mobile' ? 'desktop' : 'mobile';
      await window.bubbly.saveSettings({ services: settings.services });
      const wv = webviews.get(svc.id);
      if (wv) {
        try { wv.setUserAgent(svc.layout === 'mobile' ? MOBILE_UA : DESKTOP_UA); wv.reload(); } catch { /* not ready */ }
      }
      toast(floating
        ? `${svcLabel(svc)} will use its ${svc.layout} layout — close and reopen its floating bubble to apply`
        : `${svcLabel(svc)}: ${svc.layout} layout`);
      break;
    }
    case 'mute':
      svc.muted = !svc.muted;
      await window.bubbly.saveSettings({ services: settings.services });
      renderBubbles();
      pushTotal();
      toast(svc.muted ? `${svcLabel(svc)} muted` : `${svcLabel(svc)} unmuted`);
      break;
    case 'external': {
      const wv = webviews.get(svc.id);
      let url = (asleep.get(svc.id) || {}).url || svc.url;
      try { if (wv) url = wv.getURL() || svc.url; } catch { /* use default */ }
      window.bubbly.openExternal(url);
      break;
    }
    case 'remove':
      removeService(svc.id);
      break;
  }
}

async function chatMenu(svc, chat) {
  const key = chatKey(svc.id, chat.id);
  const floating = detachedIds.has(key);
  const action = await window.bubbly.popupMenu([
    { label: `Open ${chat.name}`, value: 'open' },
    floating
      ? { label: 'Show floating bubble', value: 'focus' }
      : { label: 'Pop out as floating bubble', value: 'detach' },
    { label: 'Rename…', value: 'rename' },
    { label: 'Open in browser', value: 'external' },
    { type: 'separator' },
    { label: 'Unpin chat', value: 'unpin' }
  ]);
  switch (action) {
    case 'open': openChat(svc.id, chat.id); break;
    case 'detach': detachChat(svc.id, chat.id); break;
    case 'focus': window.bubbly.focusDetached(key); break;
    case 'external': window.bubbly.openExternal(chat.url); break;
    case 'rename': {
      const name = await askChatName('Rename pinned chat', chat.name, 'Save');
      if (!name) break;
      chat.name = name;
      await saveServices();
      updateHeader();
      break;
    }
    case 'unpin':
      unpinChat(svc.id, chat.id);
      break;
  }
}

// ---------------------------------------------------------------------------
// Pinned chats
// ---------------------------------------------------------------------------
// Pin the conversation currently open in the panel as its own bubble.
async function pinCurrentChat() {
  const svc = activeId && getSvc(activeId);
  const wv = svc && webviews.get(svc.id);
  if (!svc || !wv) return;
  const cat = catalogByType(svc.type);
  if (cat && cat.noChatLinks) {
    toast(`${svc.name} uses one address for every chat, so its chats can’t be pinned`);
    return;
  }
  let url = '';
  let title = '';
  try { url = wv.getURL(); title = wv.getTitle(); } catch { /* not loaded */ }
  if (!isPinnableChatUrl(url, svc)) {
    toast(`Open a conversation in ${svc.name} first, then pin it`);
    return;
  }
  const existing = (svc.chats || []).find((c) => c.url === url);
  if (existing) {
    toast(`${existing.name} is already pinned`);
    return;
  }
  const guess = chatNameFromTitle(title, [svc.name, cat && cat.name]);
  const name = await askChatName(`Pin a ${svc.name} chat`, guess, 'Pin');
  if (!name) return;
  const chat = { id: Math.random().toString(36).slice(2, 8), name, url };
  svc.chats = [...(svc.chats || []), chat];
  svc.chatsHidden = false;
  activeChatId = chat.id;
  await saveServices();
  updateHeader();
  toast(`${name} pinned — it has its own bubble now`);
}

function unpinChat(svcId, chatId) {
  const svc = getSvc(svcId);
  const chat = getChat(svcId, chatId);
  if (!svc || !chat) return;
  const key = chatKey(svcId, chatId);
  if (detachedIds.has(key)) {
    detachedIds.delete(key);
    window.bubbly.closeDetached(key);
  }
  svc.chats = (svc.chats || []).filter((c) => c.id !== chatId);
  if (activeChatId === chatId) activeChatId = null;
  saveServices();
  updateHeader();
  toast(`${chat.name} unpinned`);
}

// Small in-panel dialog asking for a chat name. Resolves with the name or null.
let dialogOpen = false;
function askChatName(title, value, okLabel) {
  return askText({ title, value, okLabel, placeholder: 'Chat name (e.g. Sam)', maxLength: 40 });
}

function askText({ title, value = '', okLabel = 'OK', placeholder = '', hint = '', maxLength = 40 }) {
  const box = document.getElementById('name-dialog');
  const input = document.getElementById('name-input');
  const ok = document.getElementById('name-ok');
  const cancel = document.getElementById('name-cancel');
  const hintEl = document.getElementById('name-hint');
  document.getElementById('name-title').textContent = title;
  hintEl.textContent = hint;
  hintEl.hidden = !hint;
  ok.textContent = okLabel;
  input.placeholder = placeholder;
  input.maxLength = maxLength;
  input.value = value || '';
  box.hidden = false;
  dialogOpen = true;
  setTimeout(() => { input.focus(); input.select(); }, 0);

  return new Promise((resolve) => {
    const done = (v) => {
      box.hidden = true;
      dialogOpen = false;
      ok.removeEventListener('click', onOk);
      cancel.removeEventListener('click', onCancel);
      input.removeEventListener('keydown', onKey);
      resolve(v);
    };
    const onOk = () => { const v = input.value.trim().slice(0, maxLength); if (v) done(v); else input.focus(); };
    const onCancel = () => done(null);
    const onKey = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); onOk(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); }
    };
    ok.addEventListener('click', onOk);
    cancel.addEventListener('click', onCancel);
    input.addEventListener('keydown', onKey);
  });
}

async function removeService(id, { confirm = true } = {}) {
  const svc = getSvc(id);
  if (!svc) return;
  if (confirm && !(await window.bubbly.confirm(
    `Remove ${svcLabel(svc)}?`,
    'This signs it out and deletes its saved login on this computer. Its pinned chats are removed too.',
    'Remove'))) return;
  destroyWebview(id);
  for (const key of [...detachedIds]) {   // also close its floating bubble(s), chats included
    if (key === id || key.startsWith(id + '~')) {
      detachedIds.delete(key);
      window.bubbly.closeDetached(key);
    }
  }
  settings.services = settings.services.filter((s) => s.id !== id);
  window.bubbly.saveSettings({ services: settings.services });
  if (activeId === id) {
    activeId = null;
    activeChatId = null;
    if (settings.services.length) openService(settings.services[0].id);
    else openPanelView('empty');
  }
  renderBubbles();
  renderSettingsServices();
  toast(`${svcLabel(svc)} removed`);
  pushTotal();
  window.bubbly.clearSession(id);      // its login data is no longer needed
}

// ---------------------------------------------------------------------------
// Multiple accounts of one service
// ---------------------------------------------------------------------------
async function addAccount(svc) {
  const label = await askText({
    title: `Add another ${svc.name} account`,
    hint: 'A name to tell your accounts apart, e.g. Work or Personal',
    value: nextAccountLabel(settings.services, svc.type),
    okLabel: 'Add',
    maxLength: 24
  });
  if (!label) return null;
  // the first account gets a name too, so the two can be told apart
  for (const s of accountsOf(settings.services, svc)) if (!s.account) s.account = 'Account 1';
  const cat = catalogByType(svc.type);
  const added = addService({ ...svc, url: cat && cat.url ? cat.url : svc.url }, { account: label });
  toast(`${svcLabel(added)} added — sign in to your other account there`);
  openService(added.id);
  return added;
}

async function renameAccount(svc) {
  const label = await askText({
    title: `Name this ${svc.name} account`,
    hint: 'Shown on its bubble and in the panel',
    value: svc.account || '',
    okLabel: 'Save',
    maxLength: 24
  });
  if (!label) return;
  svc.account = label;
  await saveServices();
  updateHeader();
}

async function signOutAccount(svc) {
  if (!(await window.bubbly.confirm(
    `Sign out of ${svcLabel(svc)}?`,
    'Its saved login on this computer is deleted, and it shows the sign-in page again. Your other accounts aren\u2019t affected.',
    'Sign out'))) return;
  await window.bubbly.clearSession(svc.id);
  if (asleep.has(svc.id)) asleep.get(svc.id).url = null;   // wake on the sign-in page, not an old chat
  toast(`Signed out of ${svcLabel(svc)}`);
}

// Account switcher under the panel header, when a service has several accounts.
function renderAccountBar(svc) {
  const bar = document.getElementById('account-bar');
  bar.innerHTML = '';
  const accts = svc && currentView === 'service' ? accountsOf(settings.services, svc) : [];
  bar.hidden = accts.length < 2;
  if (bar.hidden) return;
  for (const a of accts) {
    const chip = document.createElement('button');
    chip.className = 'acct-chip' + (a.id === svc.id ? ' on' : '');
    chip.textContent = a.account || a.name;
    chip.title = detachedIds.has(a.id) ? `${svcLabel(a)} (floating bubble)` : `Switch to ${svcLabel(a)}`;
    const n = unread.get(a.id) || 0;
    if (n > 0 && !a.muted) {
      const b = document.createElement('span');
      b.className = 'acct-count';
      b.textContent = n > 99 ? '99+' : String(n);
      chip.appendChild(b);
    }
    chip.addEventListener('click', () => openService(a.id));
    bar.appendChild(chip);
  }
  const add = document.createElement('button');
  add.className = 'acct-chip add';
  add.textContent = '+ Account';
  add.title = `Add another ${svc.name} account`;
  add.addEventListener('click', () => addAccount(svc));
  bar.appendChild(add);
}

function addService(entry, { account } = {}) {
  const id = entry.type + '-' + Math.random().toString(36).slice(2, 8);
  const svc = {
    id,
    type: entry.type,
    name: entry.name,
    url: entry.url,
    color: entry.color || '#7c5cff',
    muted: false
  };
  if (account) svc.account = account;
  // a further account of a service sits right after the ones already there
  let at = -1;
  if (entry.type !== 'custom') settings.services.forEach((s, i) => { if (s.type === entry.type) at = i; });
  if (at >= 0) settings.services.splice(at + 1, 0, svc);
  else settings.services.push(svc);
  window.bubbly.saveSettings({ services: settings.services });
  renderBubbles();
  renderSettingsServices();
  touch(svc.id);
  ensureWebview(svc);
  return svc;
}

// ---------------------------------------------------------------------------
// Catalog grids (onboarding + add view)
// ---------------------------------------------------------------------------
function catalogCard(cat, { selectable } = {}) {
  const card = document.createElement('div');
  card.className = 'catalog-card';
  card.dataset.type = cat.type;
  const group = (CATALOG_GROUPS.find((g) => g.id === (cat.group || 'messaging')) || {}).name || '';
  card.dataset.search = `${cat.name} ${cat.type} ${cat.note || ''} ${group}`.toLowerCase();   // "social" finds the Social group
  card.appendChild(iconNode(cat, 'dot'));
  const label = document.createElement('span');
  label.textContent = cat.name;
  card.appendChild(label);
  if (cat.note || cat.server) {
    card.title = cat.server ? `${cat.name} — enter your server's address` : cat.note;
    const note = document.createElement('small');
    note.textContent = cat.server ? 'Your server' : cat.note;
    card.appendChild(note);
  }
  if (selectable) {
    card.addEventListener('click', () => {
      card.classList.toggle('selected');
      const any = document.querySelector('#onboard-grid .selected');
      document.getElementById('onboard-start').disabled = !any;
    });
  }
  return card;
}

// The catalog as titled sections (Messaging, Social, Work & teams, Your own server).
function renderCatalog(container, { selectable = false, skipGroups = [], onPick } = {}) {
  container.innerHTML = '';
  container.classList.remove('catalog-grid');
  for (const g of CATALOG_GROUPS) {
    if (skipGroups.includes(g.id)) continue;
    const items = CATALOG.filter((c) => (c.group || 'messaging') === g.id);
    if (!items.length) continue;
    const section = document.createElement('div');
    section.className = 'catalog-section';
    const h = document.createElement('h3');
    h.textContent = g.name;
    section.appendChild(h);
    const grid = document.createElement('div');
    grid.className = 'catalog-grid';
    for (const cat of items) {
      const card = catalogCard(cat, { selectable });
      if (onPick) card.addEventListener('click', () => onPick(cat));
      grid.appendChild(card);
    }
    section.appendChild(grid);
    container.appendChild(section);
  }
}

function buildOnboarding() {
  // Self-hosted services need an address, so they're added later from "+".
  renderCatalog(document.getElementById('onboard-grid'), { selectable: true, skipGroups: ['server'] });

  document.getElementById('onboard-start').addEventListener('click', async () => {
    const picked = [...document.querySelectorAll('#onboard-grid .selected')]
      .map((el) => catalogByType(el.dataset.type))
      .filter(Boolean);
    for (const cat of picked) addService(cat);
    settings.onboarded = true;
    await window.bubbly.saveSettings({ onboarded: true, services: settings.services });
    preloadWebviews();
    if (settings.services.length) openService(settings.services[0].id);
  });
}

// Add a catalog service; ones you host yourself first ask for the server address.
async function pickCatalogService(cat) {
  let url = cat.url;
  // Already have this service (and it isn't a self-hosted one)? Add another account.
  const existing = !cat.server && settings.services.find((s) => s.type === cat.type);
  if (existing) { await addAccount(existing); return; }
  if (cat.server) {
    const typed = await askText({
      title: `Add ${cat.name}`,
      hint: `The address of your ${cat.name} server`,
      placeholder: cat.server.placeholder,
      okLabel: 'Add',
      maxLength: 200
    });
    if (!typed) return;
    url = serverServiceUrl(typed, cat);
    if (!url) { toast('That doesn’t look like a web address'); return; }
  }
  // Self-hosted: a second server of the same kind is labelled by its address.
  let account;
  if (cat.server && settings.services.some((s) => s.type === cat.type)) {
    account = new URL(url).hostname;
    for (const s of settings.services) if (s.type === cat.type && !s.account) s.account = new URL(s.url).hostname;
  }
  const svc = addService({ ...cat, url }, { account });
  toast(`${svcLabel(svc)} added`);
  openService(svc.id);
}

function buildAddView() {
  const box = document.getElementById('add-grid');
  renderCatalog(box, { onPick: pickCatalogService });

  // Search: filter cards, hide empty sections.
  const search = document.getElementById('add-search');
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    for (const section of box.querySelectorAll('.catalog-section')) {
      let any = false;
      for (const card of section.querySelectorAll('.catalog-card')) {
        const hit = !q || card.dataset.search.includes(q);
        card.hidden = !hit;
        if (hit) { any = true; shown++; }
      }
      section.hidden = !any;
    }
    document.getElementById('add-none').hidden = shown > 0;
  });

  document.getElementById('custom-add').addEventListener('click', () => {
    const name = document.getElementById('custom-name').value.trim();
    const url = document.getElementById('custom-url').value.trim();
    if (!name || !/^https?:\/\//i.test(url)) {
      toast('Enter a name and a valid https:// URL');
      return;
    }
    const svc = addService({ type: 'custom', name, url, color: '#5b6270' });
    document.getElementById('custom-name').value = '';
    document.getElementById('custom-url').value = '';
    toast(`${name} added`);
    openService(svc.id);
  });
}

// ---------------------------------------------------------------------------
// Settings view
// ---------------------------------------------------------------------------
function syncSettingsView() {
  renderUpdates();
  syncBarSettings();
  document.getElementById('sel-sleep').value = String(normalizeSleep(settings.sleepAfter));
  refreshMemory();
  document.getElementById('app-version').textContent = settings.appVersion ? 'v' + settings.appVersion : '';
  const themeId = settings.theme || 'midnight';
  for (const card of document.querySelectorAll('#theme-grid .theme-card')) {
    card.classList.toggle('on', card.dataset.theme === themeId);
    card.setAttribute('aria-checked', String(card.dataset.theme === themeId));
  }
  for (const sw of document.querySelectorAll('#accent-row .accent-swatch')) {
    const on = (sw.dataset.accent || null) === (settings.accent || null);
    sw.classList.toggle('on', on);
    sw.setAttribute('aria-checked', String(on));
  }
  const look = normalizeAppearance(settings);
  const isCustom = look.theme === 'custom';
  document.getElementById('custom-colors').hidden = !isCustom;
  const colors = look.customColors || CUSTOM_DEFAULTS;
  for (const input of document.querySelectorAll('#custom-colors input[type=color]')) input.value = colors[input.dataset.color];
  if (isCustom) checkCustomContrast(colors);
  refreshCustomCard();
  document.getElementById('sel-font').value = look.font;
  document.getElementById('rng-textscale').value = look.textScale;
  document.getElementById('val-textscale').textContent = look.textScale + '%';
  document.getElementById('rng-brightness').value = look.chatBrightness;
  document.getElementById('val-brightness').textContent = look.chatBrightness + '%';
  document.getElementById('rng-round').value = look.roundness;
  document.getElementById('val-round').textContent = look.roundness + '%';
  const themeVars = resolveTheme({ ...look, opacity: null }).vars;
  const defaultOpacity = Math.round(parseFloat((/,\s*([\d.]+)\)\s*$/.exec(themeVars['--bg']) || [0, 0.92])[1]) * 100);
  const op = look.opacity == null ? defaultOpacity : look.opacity;
  document.getElementById('rng-opacity').value = op;
  document.getElementById('val-opacity').textContent = op + '%';
  for (const btn of document.querySelectorAll('#seg-shape button')) {
    btn.classList.toggle('on', btn.dataset.shape === look.shape);
  }
  const horizontal = settings.orientation === 'horizontal';
  for (const btn of document.querySelectorAll('#seg-orient button')) {
    btn.classList.toggle('on', btn.dataset.orient === settings.orientation);
  }
  for (const btn of document.querySelectorAll('#seg-edge button')) {
    btn.hidden = horizontal !== ['top', 'bottom'].includes(btn.dataset.edge);
    btn.classList.toggle('on', btn.dataset.edge === settings.edge);
  }
  const w = document.getElementById('rng-width');
  w.value = settings.panelWidth;
  document.getElementById('val-width').textContent = settings.panelWidth + 'px';

  const h = document.getElementById('rng-height');
  h.value = settings.panelHeight;
  document.getElementById('val-height').textContent = settings.panelHeight + 'px';

  const d = document.getElementById('rng-delay');
  d.value = settings.idleDelaySec;
  document.getElementById('val-delay').textContent = settings.idleDelaySec + 's';

  document.getElementById('tgl-ghost').classList.toggle('on', settings.ghostMode);
  document.getElementById('tgl-blur').classList.toggle('on', settings.collapseOnBlur);
  document.getElementById('tgl-startup').classList.toggle('on', settings.launchAtStartup);
  document.getElementById('tgl-passkey').classList.toggle('on', settings.blockPasskeys !== false);
  document.getElementById('tgl-autofit').classList.toggle('on', settings.autoFit !== false);
  document.getElementById('tgl-keepsignedin').classList.toggle('on', settings.keepSignedIn !== false);
  if (!recordingHotkey) document.getElementById('btn-hotkey').textContent = displayAccelerator(settings.hotkey);
  document.getElementById('hotkey-warn').hidden = settings.hotkeyOk !== false;
  renderSettingsServices();
}

function renderSettingsServices() {
  const box = document.getElementById('settings-services');
  if (!box) return;
  box.innerHTML = '';
  if (!settings.services.length) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = 'No services yet — add one from the rail.';
    box.appendChild(p);
    return;
  }
  for (const svc of settings.services) {
    const row = document.createElement('div');
    row.className = 'svc-row';
    row.appendChild(iconNode(svc, 'dot'));
    const name = document.createElement('span');
    name.className = 'svc-name';
    name.textContent = svcLabel(svc) + (svc.hideFromBar ? ' (not on the bar)' : '');
    name.title = `Open ${svcLabel(svc)}`;
    name.style.cursor = 'pointer';
    name.addEventListener('click', () => openService(svc.id));
    row.classList.toggle('off-bar', !!svc.hideFromBar);
    row.appendChild(name);

    const eye = document.createElement('button');
    eye.className = 'icon-btn' + (svc.hideFromBar ? ' off' : '');
    eye.title = svc.hideFromBar ? 'Show on the bar' : 'Hide from the bar (keeps counting unreads)';
    eye.setAttribute('aria-pressed', String(!svc.hideFromBar));
    eye.innerHTML = svg('eye');
    eye.addEventListener('click', async () => {
      svc.hideFromBar = !svc.hideFromBar;
      if (!svc.hideFromBar) delete svc.hideFromBar;
      await window.bubbly.saveSettings({ services: settings.services });
      renderBubbles();
      renderSettingsServices();
      toast(svc.hideFromBar
        ? `${svcLabel(svc)} is off the bar — open it from Settings → Services`
        : `${svcLabel(svc)} is back on the bar`);
    });
    row.appendChild(eye);

    const mute = document.createElement('button');
    mute.className = 'icon-btn';
    mute.title = svc.muted ? 'Unmute' : 'Mute';
    mute.innerHTML = svg('bell');
    mute.style.opacity = svc.muted ? 0.35 : 1;
    mute.addEventListener('click', async () => {
      svc.muted = !svc.muted;
      await window.bubbly.saveSettings({ services: settings.services });
      renderBubbles();
      renderSettingsServices();
      pushTotal();
    });
    row.appendChild(mute);

    if (svc.type !== 'custom') {
      const more = document.createElement('button');
      more.className = 'icon-btn';
      more.title = `Add another ${svc.name} account`;
      more.textContent = '+';
      more.addEventListener('click', () => addAccount(svc));
      row.appendChild(more);
    }

    const del = document.createElement('button');
    del.className = 'icon-btn danger';
    del.title = 'Remove';
    del.innerHTML = svg('close');
    del.addEventListener('click', () => removeService(svc.id));
    row.appendChild(del);

    box.appendChild(row);

    for (const chat of svc.chats || []) {
      const cr = document.createElement('div');
      cr.className = 'svc-row chat-row';
      cr.appendChild(newIcon('dot', (el) => fillChatIcon(el, chat, svc)));
      const cn = document.createElement('span');
      cn.className = 'svc-name';
      cn.textContent = chat.name;
      cr.appendChild(cn);
      const un = document.createElement('button');
      un.className = 'icon-btn danger';
      un.title = 'Unpin chat';
      un.innerHTML = svg('close');
      un.addEventListener('click', () => unpinChat(svc.id, chat.id));
      cr.appendChild(un);
      box.appendChild(cr);
    }
  }
}

// A small live preview of a theme: its surface, a rail pill and a panel.
function themePreview(vars) {
  const box = document.createElement('div');
  box.className = 'theme-preview';
  box.style.background = vars['--solid'];
  box.innerHTML = `
    <span class="tp-panel" style="background:${vars['--surface']};border-color:${vars['--stroke']}">
      <i style="background:${vars['--text']}"></i><i style="background:${vars['--text-dim']}"></i>
      <b style="background:${vars['--accent']}"></b>
    </span>
    <span class="tp-rail" style="background:${vars['--bg']};border-color:${vars['--stroke']}">
      <em style="background:${vars['--accent']}"></em><em style="background:${vars['--accent-2']}"></em><em style="background:${vars['--text-dim']}"></em>
    </span>`;
  return box;
}

// The five Custom colours taken from whichever theme is showing now.
function coloursOfCurrentTheme() {
  const v = resolveTheme({ ...settings, theme: settings.theme === 'custom' ? 'midnight' : settings.theme }).vars;
  const hex = (x, d) => (/^#[0-9a-f]{6}$/i.test(x || '') ? x : d);
  return {
    bg: hex(v['--solid'], CUSTOM_DEFAULTS.bg),
    surface: hex(v['--surface'], CUSTOM_DEFAULTS.surface),
    text: hex(v['--text'], CUSTOM_DEFAULTS.text),
    accent: hex(v['--accent'], CUSTOM_DEFAULTS.accent),
    accent2: hex(v['--accent-2'], CUSTOM_DEFAULTS.accent2)
  };
}

function checkCustomContrast(colors) {
  const warn = document.getElementById('custom-contrast');
  warn.hidden = contrastRatio(colors.text, colors.bg) >= 4.5 && contrastRatio(colors.text, colors.surface) >= 4.5;
}

function refreshCustomCard() {
  const card = document.querySelector('#theme-grid .custom-card');
  if (!card) return;
  card.replaceChild(themePreview(customTheme(settings.customColors).vars), card.firstChild);
}

function buildAppearance() {
  const grid = document.getElementById('theme-grid');
  grid.setAttribute('role', 'radiogroup');
  const choices = [SYSTEM_THEME, ...THEMES, { id: 'custom', name: 'Custom' }];
  for (const t of choices) {
    const card = document.createElement('button');
    card.className = 'theme-card';
    card.dataset.theme = t.id;
    card.setAttribute('role', 'radio');
    if (t.id === 'system') {
      // half Midnight, half Daylight
      const split = document.createElement('div');
      split.className = 'theme-split';
      split.appendChild(themePreview(resolveTheme('midnight').vars));
      split.appendChild(themePreview(resolveTheme('daylight').vars));
      card.appendChild(split);
    } else if (t.id === 'custom') {
      card.appendChild(themePreview(customTheme(settings.customColors).vars));
      card.classList.add('custom-card');
    } else {
      card.appendChild(themePreview(t.vars));
    }
    const label = document.createElement('span');
    label.textContent = t.name;
    card.appendChild(label);
    card.addEventListener('click', async () => {
      const patch = { theme: t.id };
      // first time on Custom: start from the colours of the theme in use
      if (t.id === 'custom' && !settings.customColors) patch.customColors = coloursOfCurrentTheme();
      await window.bubbly.saveSettings(patch);
      syncSettingsView();
    });
    grid.appendChild(card);
  }

  const row = document.getElementById('accent-row');
  row.setAttribute('role', 'radiogroup');
  const auto = document.createElement('button');
  auto.className = 'accent-swatch auto';
  auto.dataset.accent = '';
  auto.title = 'Theme default';
  auto.setAttribute('role', 'radio');
  auto.textContent = 'Auto';
  row.appendChild(auto);
  for (const a of ACCENTS) {
    const sw = document.createElement('button');
    sw.className = 'accent-swatch';
    sw.dataset.accent = a.id;
    sw.title = a.id[0].toUpperCase() + a.id.slice(1);
    sw.setAttribute('role', 'radio');
    sw.setAttribute('aria-label', sw.title);
    sw.style.background = a.hex;
    row.appendChild(sw);
  }
  for (const sw of row.children) {
    sw.addEventListener('click', async () => {
      await window.bubbly.saveSettings({ accent: sw.dataset.accent || null });
      syncSettingsView();
    });
  }

  // Custom colours: live preview while picking, saved when the picker closes.
  for (const input of document.querySelectorAll('#custom-colors input[type=color]')) {
    const preview = () => {
      const colors = { ...(settings.customColors || CUSTOM_DEFAULTS), [input.dataset.color]: input.value };
      applyTheme(document, { ...settings, theme: 'custom', customColors: colors });
      checkCustomContrast(colors);
    };
    input.addEventListener('input', preview);
    input.addEventListener('change', async () => {
      const colors = { ...(settings.customColors || CUSTOM_DEFAULTS), [input.dataset.color]: input.value };
      await window.bubbly.saveSettings({ theme: 'custom', customColors: colors });
      refreshCustomCard();
    });
  }

  const sel = document.getElementById('sel-font');
  for (const f of FONTS) {
    const o = document.createElement('option');
    o.value = f.id;
    o.textContent = f.name;
    o.style.fontFamily = f.css;
    sel.appendChild(o);
  }
  sel.addEventListener('change', () => window.bubbly.saveSettings({ font: sel.value }));

  // Sliders preview live while dragging, then save when released.
  const slider = (id, key, unit) => {
    const el = document.getElementById(id);
    el.addEventListener('input', () => {
      document.getElementById(id.replace('rng-', 'val-')).textContent = el.value + unit;
      applyTheme(document, { ...settings, [key]: +el.value });
    });
    el.addEventListener('change', () => window.bubbly.saveSettings({ [key]: +el.value }));
  };
  slider('rng-round', 'roundness', '%');
  slider('rng-opacity', 'opacity', '%');
  slider('rng-textscale', 'textScale', '%');
  slider('rng-brightness', 'chatBrightness', '%');

  for (const btn of document.querySelectorAll('#seg-shape button')) {
    btn.addEventListener('click', async () => {
      await window.bubbly.saveSettings({ shape: btn.dataset.shape });
      syncSettingsView();
    });
  }

  document.getElementById('btn-reset-look').addEventListener('click', async () => {
    await window.bubbly.saveSettings({ ...APPEARANCE_DEFAULTS, customColors: settings.customColors });   // keep your custom palette for later
    syncSettingsView();
    toast('Appearance reset');
  });

  // "Match system" follows Windows light/dark as it changes.
  onSystemThemeChange(() => { if (settings) applyChrome(); });
}

// ---------------------------------------------------------------------------
// Updates (checked against the latest GitHub release; see updater.js)
// ---------------------------------------------------------------------------
let updateInfo = null;

function renderUpdates() {
  const status = document.getElementById('upd-status');
  const row = document.getElementById('upd-available');
  document.getElementById('upd-current').textContent = settings.appVersion ? 'v' + settings.appVersion : '';
  document.getElementById('tgl-autoupdate').classList.toggle('on', settings.autoUpdateCheck !== false);
  document.getElementById('rail-settings').classList.toggle('has-update', !!(updateInfo && updateInfo.available));
  if (!updateInfo) return;
  if (!updateInfo.available) {
    row.hidden = true;
    status.textContent = updateInfo.latest ? 'You have the latest version.' : 'No releases published yet.';
    return;
  }
  row.hidden = false;
  status.textContent = `Version ${updateInfo.latest} is available.`;
  document.getElementById('upd-title').textContent = `Version ${updateInfo.latest} is ready`;
  const btn = document.getElementById('btn-install-update');
  if (updateInfo.canSelfInstall && updateInfo.installer) {
    const mb = updateInfo.installer.size ? ` (${Math.round(updateInfo.installer.size / 1048576)} MB)` : '';
    document.getElementById('upd-detail').textContent = `Downloads the installer${mb}, checks it, then opens it. Social Bubble Central closes while it installs; your logins and settings stay.`;
    btn.textContent = `Update to ${updateInfo.latest}`;
  } else {
    document.getElementById('upd-detail').textContent = 'This copy can\u2019t update itself (portable or developer build), so this opens the download page.';
    btn.textContent = 'Open download page';
  }
}

function buildUpdates() {
  const check = document.getElementById('btn-check-updates');
  check.addEventListener('click', async () => {
    check.disabled = true;
    check.textContent = 'Checking\u2026';
    const r = await window.bubbly.checkForUpdates();
    check.disabled = false;
    check.textContent = 'Check for updates';
    if (!r.ok) { document.getElementById('upd-status').textContent = `Couldn\u2019t check: ${r.error}`; return; }
    updateInfo = r.info;
    renderUpdates();
  });

  const install = document.getElementById('btn-install-update');
  install.addEventListener('click', async () => {
    install.disabled = true;
    const bar = document.getElementById('upd-progress');
    if (updateInfo && updateInfo.canSelfInstall) { bar.hidden = false; bar.querySelector('span').textContent = 'Starting download\u2026'; }
    const r = await window.bubbly.installUpdate();
    install.disabled = false;
    if (!r.ok) { bar.hidden = true; toast(`Update failed: ${r.error}`); return; }
    if (r.started) toast('Opening the installer\u2026');
  });

  window.bubbly.onUpdateProgress(({ received, total }) => {
    const bar = document.getElementById('upd-progress');
    bar.hidden = false;
    const pct = total ? Math.min(100, Math.round((received / total) * 100)) : 0;
    bar.querySelector('i').style.width = pct + '%';
    bar.querySelector('span').textContent = total
      ? `Downloading\u2026 ${pct}% (${(received / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB)`
      : `Downloading\u2026 ${(received / 1048576).toFixed(1)} MB`;
  });

  window.bubbly.onUpdateInfo(({ info, quiet }) => {
    updateInfo = info;
    renderUpdates();
    if (quiet && info && info.available) toast(`Version ${info.latest} is available — update it in Settings`);
  });

  window.bubbly.onShowSettings(async (section) => {
    await openPanelView('settings');
    syncSettingsView();
    const el = section && document.getElementById('group-' + section);
    if (el) el.scrollIntoView({ block: 'start' });
  });

  window.bubbly.onShowUpdates(async (info) => {
    if (info) updateInfo = info;
    await openPanelView('settings');
    syncSettingsView();
    document.getElementById('group-updates').scrollIntoView({ block: 'start' });
  });

  document.getElementById('tgl-autoupdate').addEventListener('click', () =>
    window.bubbly.saveSettings({ autoUpdateCheck: settings.autoUpdateCheck === false }));
}

// ---- Settings → Bar ----
function saveBar(patch) {
  const bar = normalizeBar(settings.bar);
  return window.bubbly.saveSettings({ bar: normalizeBar({ ...bar, ...patch, show: { ...bar.show, ...(patch.show || {}) } }) });
}

function buildBarSettings() {
  const segs = { 'seg-barsize': 'size', 'seg-barspacing': 'spacing', 'seg-barstyle': 'style', 'seg-badges': 'badges', 'seg-peek': 'peek' };
  for (const [id, key] of Object.entries(segs)) {
    for (const btn of document.querySelectorAll(`#${id} button`)) {
      btn.addEventListener('click', () => saveBar({ [key]: btn.dataset.v }));
    }
  }
  for (const box of document.querySelectorAll('#bar-items input[type=checkbox]')) {
    box.addEventListener('change', () => {
      saveBar({ show: { [box.dataset.item]: box.checked } });
      if (box.dataset.item === 'settings' && !box.checked) {
        toast('Settings is still in the tray menu, and in the panel header (⚙) when the panel is open');
      }
    });
  }
  document.getElementById('tgl-peekglow').addEventListener('click', () =>
    saveBar({ peekGlow: !normalizeBar(settings.bar).peekGlow }));
  document.getElementById('btn-bar-center').addEventListener('click', async () => {
    await window.bubbly.saveSettings({ railY: null, railCX: null });
    toast('The bar is back in the middle of its edge');
  });
  document.getElementById('btn-bar-reset').addEventListener('click', async () => {
    await window.bubbly.saveSettings({ bar: normalizeBar(BAR_DEFAULTS) });
    toast('Bar reset');
  });
}

function syncBarSettings() {
  const bar = normalizeBar(settings.bar);
  const segs = { 'seg-barsize': bar.size, 'seg-barspacing': bar.spacing, 'seg-barstyle': bar.style, 'seg-badges': bar.badges, 'seg-peek': bar.peek };
  for (const [id, v] of Object.entries(segs)) {
    for (const btn of document.querySelectorAll(`#${id} button`)) btn.classList.toggle('on', btn.dataset.v === v);
  }
  for (const box of document.querySelectorAll('#bar-items input[type=checkbox]')) box.checked = bar.show[box.dataset.item];
  document.getElementById('tgl-peekglow').classList.toggle('on', bar.peekGlow);
}

function buildSettingsView() {
  buildAppearance();
  buildUpdates();
  buildBarSettings();
  document.getElementById('sel-sleep').addEventListener('change', async (e) => {
    const sleepAfter = +e.target.value;
    await window.bubbly.saveSettings({ sleepAfter });
    if (!sleepAfter) wakeAll();
  });
  document.getElementById('btn-free-memory').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await freeMemoryNow(); } finally { btn.disabled = false; }
  });
  for (const btn of document.querySelectorAll('#seg-orient button')) {
    btn.addEventListener('click', async () => {
      const orientation = btn.dataset.orient;
      if (orientation === settings.orientation) return;
      await window.bubbly.saveSettings({ orientation, edge: orientation === 'horizontal' ? 'bottom' : 'right' });
      toast(orientation === 'horizontal'
        ? 'Horizontal — the bar docks along the bottom (drag it to the top if you prefer)'
        : 'Vertical — the rail docks on the right (drag it to the left if you prefer)');
    });
  }
  for (const btn of document.querySelectorAll('#seg-edge button')) {
    btn.addEventListener('click', async () => {
      await window.bubbly.saveSettings({ edge: btn.dataset.edge });
    });
  }

  const w = document.getElementById('rng-width');
  w.addEventListener('input', () => {
    document.getElementById('val-width').textContent = w.value + 'px';
  });
  w.addEventListener('change', () => window.bubbly.saveSettings({ panelWidth: +w.value }));

  const h = document.getElementById('rng-height');
  h.addEventListener('input', () => {
    document.getElementById('val-height').textContent = h.value + 'px';
  });
  h.addEventListener('change', () => window.bubbly.saveSettings({ panelHeight: +h.value }));

  const d = document.getElementById('rng-delay');
  d.addEventListener('input', () => {
    document.getElementById('val-delay').textContent = d.value + 's';
  });
  d.addEventListener('change', () => window.bubbly.saveSettings({ idleDelaySec: +d.value }));

  document.getElementById('tgl-ghost').addEventListener('click', () =>
    window.bubbly.saveSettings({ ghostMode: !settings.ghostMode }));
  document.getElementById('tgl-blur').addEventListener('click', () =>
    window.bubbly.saveSettings({ collapseOnBlur: !settings.collapseOnBlur }));
  document.getElementById('tgl-startup').addEventListener('click', () =>
    window.bubbly.saveSettings({ launchAtStartup: !settings.launchAtStartup }));
  // Show/hide shortcut recorder: click, then press the new combination.
  const hk = document.getElementById('btn-hotkey');
  const stopRecording = () => {
    recordingHotkey = false;
    hk.classList.remove('recording');
    hk.textContent = displayAccelerator(settings.hotkey);
  };
  hk.addEventListener('click', () => {
    recordingHotkey = true;
    hk.classList.add('recording');
    hk.textContent = 'Press keys…';
  });
  hk.addEventListener('blur', () => { if (recordingHotkey) stopRecording(); });
  hk.addEventListener('keydown', async (e) => {
    if (!recordingHotkey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') { stopRecording(); return; }
    const acc = acceleratorFromEvent(e);
    if (!acc) return;                 // still waiting for modifier + key
    recordingHotkey = false;
    const saved = await window.bubbly.saveSettings({ hotkey: acc });
    stopRecording();
    toast(saved.hotkey === acc && saved.hotkeyOk !== false
      ? `Show/hide shortcut set to ${displayAccelerator(acc)}`
      : `${displayAccelerator(acc)} is taken by another app — kept ${displayAccelerator(saved.hotkey)}`);
  });

  document.getElementById('tgl-autofit').addEventListener('click', () =>
    window.bubbly.saveSettings({ autoFit: settings.autoFit === false }));
  document.getElementById('tgl-keepsignedin').addEventListener('click', () =>
    window.bubbly.saveSettings({ keepSignedIn: settings.keepSignedIn === false }));

  document.getElementById('tgl-passkey').addEventListener('click', () => {
    const next = !(settings.blockPasskeys !== false);
    document.getElementById('tgl-passkey').classList.toggle('on', next);
    toast(next ? 'Passkey prompts blocked — reloading chats' : 'Passkeys allowed — reloading chats');
    window.bubbly.saveSettings({ blockPasskeys: next });
  });
}

// ---------------------------------------------------------------------------
// Chrome (rail buttons, header buttons, keyboard)
// ---------------------------------------------------------------------------
function applyChrome() {
  applyTheme(document, settings);
  const horizontal = settings.orientation === 'horizontal';
  const wasHorizontal = appEl.classList.contains('horizontal');
  appEl.classList.toggle('horizontal', horizontal);
  appEl.classList.toggle('vertical', !horizontal);
  for (const e of ['left', 'right', 'top', 'bottom']) appEl.classList.toggle('edge-' + e, settings.edge === e);
  appEl.style.setProperty('--panel-w', settings.panelWidth + 'px');

  // Settings → Bar
  const bar = normalizeBar(settings.bar);
  for (const [k, v] of Object.entries(barVars(bar))) appEl.style.setProperty(k, v);
  const show = bar.show;
  appEl.classList.toggle('bar-clear', bar.style === 'clear');
  appEl.classList.toggle('no-grip', !show.grip);
  appEl.classList.toggle('no-add', !show.add);
  appEl.classList.toggle('no-ghost', !show.ghost);
  appEl.classList.toggle('no-settings', !show.settings);
  appEl.classList.toggle('no-footer', !show.add && !show.ghost && !show.settings);
  appEl.classList.toggle('no-acct-tags', !show.accountTags);
  appEl.classList.toggle('no-peek-glow', !bar.peekGlow);
  for (const v of ['dot', 'hidden']) appEl.classList.toggle('badges-' + v, bar.badges === v);
  const barKey = JSON.stringify([bar.show.chats, bar.badges]);
  const barChanged = appEl.dataset.barKey !== barKey;
  appEl.dataset.barKey = barKey;

  if ((wasHorizontal !== horizontal || barChanged) && settings.services) renderBubbles();
  document.getElementById('rail-ghost').classList.toggle('on', settings.ghostMode);
  for (const el of document.querySelectorAll('.hotkey-label')) el.textContent = displayAccelerator(settings.hotkey);
}

function wireChrome() {
  document.getElementById('btn-reload').innerHTML = svg('reload');
  document.getElementById('btn-detach').innerHTML = svg('detach');
  document.getElementById('btn-external').innerHTML = svg('external');
  document.getElementById('btn-pin').innerHTML = svg('pin');
  document.getElementById('btn-pin').addEventListener('click', () => pinCurrentChat());
  document.getElementById('btn-settings').innerHTML = svg('settings');
  document.getElementById('btn-collapse').innerHTML = svg('collapse');
  document.getElementById('rail-ghost').innerHTML = svg('ghost');
  document.getElementById('rail-settings').innerHTML = svg('settings');

  document.getElementById('btn-collapse').addEventListener('click', () => setExpanded(false));
  document.getElementById('btn-detach').addEventListener('click', () => {
    if (activeId) detachService(activeId);
  });
  document.getElementById('btn-reload').addEventListener('click', () => {
    const wv = activeId && webviews.get(activeId);
    if (wv) try { wv.reload(); } catch { /* not ready */ }
  });
  document.getElementById('btn-external').addEventListener('click', () => {
    const svc = activeId && getSvc(activeId);
    if (!svc) return;
    const wv = webviews.get(activeId);
    let url = svc.url;
    try { if (wv) url = wv.getURL() || svc.url; } catch { /* use default */ }
    window.bubbly.openExternal(url);
  });
  document.getElementById('btn-settings').addEventListener('click', () => {
    if (currentView === 'settings') backToService();
    else { openPanelView('settings'); syncSettingsView(); }
  });

  // rail nav items toggle: clicking the same one again collapses the panel
  document.getElementById('rail-add').addEventListener('click', () => {
    if (expandedState && currentView === 'add') setExpanded(false);
    else openPanelView('add');
  });
  document.getElementById('rail-settings').addEventListener('click', () => {
    if (expandedState && currentView === 'settings') { setExpanded(false); return; }
    openPanelView('settings');
    syncSettingsView();
  });
  document.getElementById('rail-ghost').addEventListener('click', async () => {
    await window.bubbly.saveSettings({ ghostMode: !settings.ghostMode });
    toast(settings.ghostMode
      ? `Ghost mode on — Social Bubble Central hides until a message arrives (${displayAccelerator(settings.hotkey)} to show)`
      : 'Ghost mode off');
  });
  document.getElementById('empty-add').addEventListener('click', () => openPanelView('add'));

  // Right-click an empty part of the bar: quick bar options (handy once its
  // own buttons are hidden).
  document.getElementById('rail-inner').addEventListener('contextmenu', async (e) => {
    if (e.target.closest('.bubble')) return;          // bubbles have their own menus
    e.preventDefault();
    const bar = normalizeBar(settings.bar);
    const sizes = ['small', 'medium', 'large', 'xl'];
    const i = sizes.indexOf(bar.size);
    const action = await window.bubbly.popupMenu([
      { label: 'Customize bar…', value: 'bar' },
      ...(i < sizes.length - 1 ? [{ label: 'Bigger bubbles', value: 'bigger' }] : []),
      ...(i > 0 ? [{ label: 'Smaller bubbles', value: 'smaller' }] : []),
      { label: bar.show.chats ? 'Hide pinned chats' : 'Show pinned chats', value: 'chats' },
      { type: 'separator' },
      { label: 'Add a service…', value: 'add' },
      { label: 'Settings…', value: 'settings' }
    ]);
    if (action === 'bigger') saveBar({ size: sizes[i + 1] });
    else if (action === 'smaller') saveBar({ size: sizes[i - 1] });
    else if (action === 'chats') saveBar({ show: { chats: !bar.show.chats } });
    else if (action === 'add') openPanelView('add');
    else if (action === 'settings' || action === 'bar') {
      await openPanelView('settings');
      syncSettingsView();
      if (action === 'bar') document.getElementById('group-bar').scrollIntoView({ block: 'start' });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dialogOpen) return;   // the name dialog handles its own Esc
    if (e.key === 'Escape' && currentView !== 'onboarding') {
      if (currentView === 'settings' || currentView === 'add') backToService();
      else setExpanded(false);
    }
    // zoom the active webview (keys typed inside the chat arrive via onZoomKey)
    if (e.ctrlKey && activeId && currentView === 'service' && ['=', '+', '-', '_', '0'].includes(e.key)) {
      e.preventDefault();
      zoomService(activeId, e.key);
    }
  });

  document.addEventListener('mousemove', bump);
  document.addEventListener('mousedown', bump);
  document.addEventListener('wheel', bump, { passive: true });
}

function backToService() {
  if (activeId || !settings.services.length) {
    if (activeId) openService(activeId);
    else openPanelView('empty');
  } else {
    openService(settings.services[0].id);
  }
}

// ---------------------------------------------------------------------------
// Idle slide-away + ghost auto-hide
// ---------------------------------------------------------------------------
setInterval(() => {
  if (!settings || currentView === 'onboarding') return;
  const idle = Date.now() - lastActivity > settings.idleDelaySec * 1000;
  if (!idle || expandedState || Date.now() < graceUntil) return;

  if (settings.ghostMode) {
    if (windowVisible) {
      windowVisible = false;
      window.bubbly.hideWindow();
    }
  } else if (!peeking) {
    window.bubbly.setMode('peek');
  }
}, 1000);

// ---------------------------------------------------------------------------
// IPC events from main
// ---------------------------------------------------------------------------
window.bubbly.onMode((m) => {
  peeking = m === 'peek';
  popRequested = false;
  document.body.classList.toggle('peeking', peeking);
  if (peeking) peekGuard = Date.now() + 700;
  else lastActivity = Date.now();
});

window.bubbly.onActivity(() => { lastActivity = Date.now(); });

window.bubbly.onRevealed(({ reason }) => {
  windowVisible = true;
  graceUntil = Date.now() + (reason === 'notification' ? 12000 : 5000);
  bump();
  lastActivity = Date.now();
});

window.bubbly.onBlur(() => {
  if (settings && settings.collapseOnBlur && expandedState && currentView !== 'onboarding') {
    setExpanded(false);
  }
});

window.bubbly.onDetached((id) => {
  detachedIds.add(id);
  renderBubbles();
});

// A floating bubble's unread count (its webview lives in another window).
window.bubbly.onDetachedUnread(({ id, count, increased }) => {
  if (!detachedIds.has(id) && count > 0) return;
  setUnread(id, count, { increased: !!increased });
});

// The notification of a sleeping chat was clicked.
window.bubbly.onOpenService((id) => openService(id));

// Ctrl +/-/0 pressed inside a chat page in this window.
window.bubbly.onZoomKey((key) => {
  if (activeId && currentView === 'service') zoomService(activeId, key);
});

// Detached window was closed → the service comes back into the panel.
window.bubbly.onReattached((id) => {
  detachedIds.delete(id);
  renderBubbles();
  if (id.includes('~')) {            // a pinned chat's bubble: its service never left the panel
    const [svcId, chatId] = id.split('~');
    const chat = getChat(svcId, chatId);
    if (chat) toast(`${chat.name} is back on the rail`);
    return;
  }
  const svc = getSvc(id);
  if (svc) {
    touch(id);
    ensureWebview(svc);              // keep tracking its unreads from the panel again
    toast(`${svcLabel(svc)} is back in Social Bubble Central`);
  }
});

window.bubbly.onSettingsChanged((s) => {
  const servicesChanged = JSON.stringify(s.services) !== JSON.stringify(settings.services);
  const refit = (s.autoFit !== false) !== (settings.autoFit !== false) || s.panelWidth !== settings.panelWidth;
  settings = s;
  applyChrome();
  if (currentView === 'settings') syncSettingsView();
  if (servicesChanged) { renderBubbles(); pushTotal(); }
  if (refit) for (const fit of fitters.values()) fit(true);   // the one on screen now, the rest when shown
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
(async function init() {
  settings = await window.bubbly.getSettings();
  const floating = await window.bubbly.listDetached();
  for (const { id } of floating) detachedIds.add(id);
  applyChrome();
  wireChrome();
  buildSettingsView();
  buildAddView();
  buildOnboarding();
  renderBubbles();
  for (const { id, count } of floating) if (count) setUnread(id, count, { increased: false });

  // Keep the window hugging the rail content (no full-edge dead zone). The rail
  // is capped at the window size, so measure its *natural* length: include
  // whatever the bubble list currently hides by scrolling. Otherwise a rail with
  // 3+ services stays stuck at the initial window size and clips. (Length is the
  // height for a vertical rail, the width for a horizontal bar.)
  const railInner = document.getElementById('rail-inner');
  const measureRail = () => {
    const r = railInner.getBoundingClientRect();
    const hiddenY = Math.max(0, bubblesEl.scrollHeight - bubblesEl.clientHeight);
    const hiddenX = Math.max(0, bubblesEl.scrollWidth - bubblesEl.clientWidth);
    window.bubbly.setRailSize({ w: Math.ceil(r.width + hiddenX) + 12, h: Math.ceil(r.height + hiddenY) + 12 });
  };
  new ResizeObserver(measureRail).observe(railInner);
  new MutationObserver(measureRail).observe(bubblesEl, { childList: true, subtree: true });
  measureRail();

  if (settings.hotkeyOk === false) {
    toast(`${displayAccelerator(settings.hotkey)} is taken by another app — pick a new shortcut in Settings`);
  }

  if (!settings.onboarded) {
    await openPanelView('onboarding');
  } else if (settings.services.length) {
    preloadWebviews();
  }
})();
