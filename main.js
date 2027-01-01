'use strict';

const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, nativeTheme, ipcMain, screen, shell, globalShortcut, webContents, session, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { displayAccelerator, isValidAccelerator } = require('./renderer/hotkey.js');
const { normalizeAppearance } = require('./renderer/themes.js');
const { normalizeBar, barThickness, peekPx } = require('./renderer/barlayout.js');
const { normalizeSleep, SLEEP_DEFAULT } = require('./renderer/memory.js');
const { svcLabel } = require('./renderer/catalog.js');
const updater = require('./updater.js');

const V_MARGIN = 10;
// Bar thickness and the sliver left showing when tucked away both follow
// Settings → Bar (see renderer/barlayout.js).
const railW = () => barThickness(settings.bar);
const peekW = () => peekPx(settings.bar);

// Strip Electron/app tokens from the UA so web logins (Google, Instagram, WhatsApp) don't reject us.
app.userAgentFallback = app.userAgentFallback
  .replace(/\sElectron\/[\d.]+/i, '')
  .replace(/\s[Bb]ubbly\/[\d.]+/, '');

app.setAppUserModelId('com.brokernickph.socialbubblecentral');

// Keep using the data folder from when the app was called "Bubbly", so people
// upgrading keep their logins and settings. New installs get the new folder.
for (const old of ['Bubbly', 'bubbly']) {
  const legacy = path.join(app.getPath('appData'), old);
  if (fs.existsSync(path.join(legacy, 'settings.json'))) { app.setPath('userData', legacy); break; }
}

// ---------------------------------------------------------------------------
// Settings store (plain JSON in userData)
// ---------------------------------------------------------------------------
const DEFAULTS = {
  orientation: 'vertical',    // 'vertical' (left/right edge) | 'horizontal' (top/bottom edge)
  edge: 'right',              // 'left' | 'right' | 'top' | 'bottom' — set by dragging the rail too
  railY: null,                // vertical: top of the rail (null = centered on first run)
  railCX: null,               // horizontal: centre of the bar (null = centre of the screen)
  idleDelaySec: 6,            // seconds before sliding into the edge
  ghostMode: false,           // fully hide until a notification arrives
  collapseOnBlur: true,       // collapse panel when focus leaves the app
  launchAtStartup: false,
  autoFit: true,              // zoom wide sites out until they fit the panel/bubble
  keepSignedIn: true,         // keep sites' session-only login cookies across restarts
  sleepAfter: SLEEP_DEFAULT,  // memory saver: minutes before an unused chat sleeps (0 = never)
  autoUpdateCheck: true,      // look for a newer GitHub release once a day
  lastUpdateCheck: 0,         // ms timestamp of the last automatic check
  panelWidth: 440,
  panelHeight: 720,
  blockPasskeys: true,        // suppress WebAuthn / Windows Hello passkey pop-ups
  hotkey: 'Control+Shift+B',  // global show/hide shortcut (Electron accelerator)
  theme: 'midnight',          // see renderer/themes.js; 'system' follows Windows light/dark
  accent: null,               // accent override id (themes.js ACCENTS) or null for the theme's own
  roundness: 100,             // corner roundness of panels/cards/buttons, 0–160 (%)
  shape: 'circle',            // bubble outline: 'circle' | 'rounded' | 'square'
  opacity: null,              // rail/panel background opacity 60–100 (%), null = theme default
  onboarded: false,
  services: [],               // { id, type, name, url, color, muted, zoom, chats: [{ id, name, url }], chatsHidden }
  floating: [],               // service ids popped out as floating bubbles (restored on launch)
  bubblePos: {},              // service id -> { x, y } last position of its floating bubble
  bar: null                   // Settings → Bar: size, spacing, what's shown (renderer/barlayout.js)
};

const settingsPath = path.join(app.getPath('userData'), 'settings.json');
let settings = loadSettings();

// Injected into each chat page (main world) to neutralize WebAuthn so sites like
// Discord can't pop the Windows "Choose a passkey" dialog. Passkey get()/create()
// reject with NotAllowedError (which every site treats as "user cancelled" and
// falls back to password), and platform-authenticator probes report "unavailable"
// so sites stop auto-offering passkeys. Password/federated autofill is untouched.
const PASSKEY_PATCH = `(() => { try {
  if (window.__bubblyNoPasskey) return; window.__bubblyNoPasskey = true;
  const C = navigator.credentials;
  const decline = () => Promise.reject(new DOMException('Passkeys are disabled in Social Bubble Central.', 'NotAllowedError'));
  if (C && C.get) { const g = C.get.bind(C); C.get = (o) => (o && o.publicKey) ? decline() : g(o); }
  if (C && C.create) { const c = C.create.bind(C); C.create = (o) => (o && o.publicKey) ? decline() : c(o); }
  if (window.PublicKeyCredential) {
    window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () => Promise.resolve(false);
    if (window.PublicKeyCredential.isConditionalMediationAvailable)
      window.PublicKeyCredential.isConditionalMediationAvailable = () => Promise.resolve(false);
  }
} catch (e) {} })();`;

// Injected into each chat page (main world): when the user clicks one of the
// page's desktop notifications, post a message our webview preload relays to the
// host window, which then shows Social Bubble Central on that chat. The site's own click
// handler still runs. (Notifications shown from a service worker aren't covered.)
const NOTIFY_PATCH = `(() => { try {
  const N = window.Notification;
  if (!N || N.__bubbly) return;
  class BubblyNotification extends N {
    constructor(title, options) {
      super(title, options);
      this.addEventListener('click', () => {
        try { window.postMessage({ __bubbly: 'notification-click' }, '*'); } catch (e) {}
      });
    }
  }
  BubblyNotification.__bubbly = true;
  window.Notification = BubblyNotification;
} catch (e) {} })();`;

// Injected into each chat page (main world): remember the page's microphone, camera
// and screen-share streams, so the memory saver never closes a chat during a call
// (see BUSY_PROBE in renderer/memory.js).
const CALL_PATCH = `(() => { try {
  const M = navigator.mediaDevices;
  if (!M || window.__sbcStreams) return;
  const live = window.__sbcStreams = [];
  for (const fn of ['getUserMedia', 'getDisplayMedia']) {
    if (!M[fn]) continue;
    const orig = M[fn].bind(M);
    M[fn] = async (...a) => {
      const s = await orig(...a);
      for (let i = live.length - 1; i >= 0; i--) if (live[i].getTracks().every((t) => t.readyState !== 'live')) live.splice(i, 1);
      live.push(s);
      return s;
    };
  }
} catch (e) {} })();`;

function reloadAllWebviews() {
  for (const wc of webContents.getAllWebContents()) {
    if (wc.getType() === 'webview') { try { wc.reload(); } catch { /* not ready */ } }
  }
}

function loadSettings() {
  let s;
  try {
    s = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsPath, 'utf8')) };
  } catch {
    s = { ...DEFAULTS };
  }
  return normalizeLayout(s);
}

// Keep edge consistent with the orientation (vertical → left/right, horizontal → top/bottom).
function normalizeLayout(s) {
  s.bar = normalizeBar(s.bar);
  s.sleepAfter = normalizeSleep(s.sleepAfter);
  const horizontal = s.orientation === 'horizontal';
  if (horizontal && !['top', 'bottom'].includes(s.edge)) s.edge = 'bottom';
  if (!horizontal && !['left', 'right'].includes(s.edge)) s.edge = 'right';
  if (!horizontal) s.orientation = 'vertical';
  return s;
}

const isHorizontal = () => settings.orientation === 'horizontal';

function persistSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
  } catch (err) {
    console.error('Failed to persist settings:', err);
  }
}

// ---------------------------------------------------------------------------
// App + tray icons (generated from build/icon-src by `npm run icon`)
// ---------------------------------------------------------------------------
const ASSETS = path.join(__dirname, 'assets');
const APP_ICON = path.join(ASSETS, 'icon-256.png');

// The bubble-cluster icon; with unread messages it carries a red dot.
// Electron picks tray@2x.png automatically on high-DPI screens.
const trayImages = {};
function trayIcon(hasUnread) {
  const key = hasUnread ? 'unread' : 'normal';
  if (!trayImages[key]) {
    trayImages[key] = nativeImage.createFromPath(path.join(ASSETS, hasUnread ? 'tray-unread.png' : 'tray.png'));
  }
  return trayImages[key];
}

// ---------------------------------------------------------------------------
// Window geometry
//   mode 'out'  — rail fully visible at the edge
//   mode 'peek' — slid into the edge, only a sliver showing
//   ghost hide  — win.hide(), revealed by notification / hotkey / tray
// ---------------------------------------------------------------------------
let win = null;
let tray = null;
let expanded = false;
let mode = 'out';
let railSize = { w: 84, h: 320 };     // reported by the renderer
let lastUnread = 0;
let hotkeyOk = true;                  // false when another app owns the shortcut
let quitting = false;
let programmaticMove = false;
let animTimer = null;
let moveDebounce = null;
const detached = new Map();           // service id -> its standalone BrowserWindow
const detachedUnread = new Map();     // service id -> last unread count its bubble reported

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function workArea() {
  try {
    return screen.getDisplayMatching(win.getBounds()).workArea;
  } catch {
    return screen.getPrimaryDisplay().workArea;
  }
}

function railTop(wa, railH) {
  if (settings.railY == null) settings.railY = wa.y + Math.round((wa.height - railH) / 2);
  return clamp(settings.railY, wa.y + V_MARGIN, wa.y + wa.height - railH - V_MARGIN);
}

// The horizontal bar remembers its centre, so it stays put as bubbles are added.
function railLeft(wa, railW) {
  const cx = settings.railCX == null ? wa.x + wa.width / 2 : settings.railCX;
  return clamp(Math.round(cx - railW / 2), wa.x + V_MARGIN, wa.x + wa.width - railW - V_MARGIN);
}

// Horizontal bar along the top or bottom edge. The panel opens above a bottom
// bar and below a top bar, centred on the bar where the screen allows.
function targetBoundsHorizontal(wa, m) {
  const top = settings.edge === 'top';
  const barLen = Math.min(railSize.w, wa.width - 2 * V_MARGIN);

  if (expanded) {
    const panelW = clamp(settings.panelWidth, 320, wa.width - 2 * V_MARGIN);
    const w = Math.max(panelW, barLen);
    const h = clamp(railW() + settings.panelHeight, railW() + 320, wa.height - V_MARGIN);
    const centerX = railLeft(wa, barLen) + barLen / 2;
    const x = clamp(Math.round(centerX - w / 2), wa.x + V_MARGIN, wa.x + wa.width - w - V_MARGIN);
    const y = top ? wa.y : wa.y + wa.height - h;
    return { x, y, width: w, height: h };
  }

  const x = railLeft(wa, barLen);
  let y = top ? wa.y : wa.y + wa.height - railW();
  if (m === 'peek') y = top ? wa.y - (railW() - peekW()) : wa.y + wa.height - peekW();
  return { x, y, width: barLen, height: railW() };
}

function targetBounds(modeOverride) {
  const wa = workArea();
  const m = modeOverride || mode;
  if (isHorizontal()) return targetBoundsHorizontal(wa, m);

  if (expanded) {
    const h = clamp(settings.panelHeight, 480, wa.height - 2 * V_MARGIN);
    const w = clamp(railW() + settings.panelWidth, railW() + 320, wa.width - V_MARGIN);
    const railH = Math.min(railSize.h, h);
    const centerY = railTop(wa, railH) + railH / 2;
    const y = clamp(Math.round(centerY - h / 2), wa.y + V_MARGIN, wa.y + wa.height - h - V_MARGIN);
    const x = settings.edge === 'left' ? wa.x : wa.x + wa.width - w;
    return { x, y, width: w, height: h };
  }

  const h = Math.min(railSize.h, wa.height - 2 * V_MARGIN);
  const y = railTop(wa, h);
  let x = settings.edge === 'left' ? wa.x : wa.x + wa.width - railW();
  if (m === 'peek') {
    x = settings.edge === 'left'
      ? wa.x - (railW() - peekW())
      : wa.x + wa.width - peekW();
  }
  return { x, y, width: railW(), height: h };
}

// Positions we moved the window to ourselves. On Linux/X11 the 'move' event for
// our own setBounds can arrive after programmaticMove is reset, so we also
// recognise those late events by position and don't mistake them for a drag.
const recentQuiet = [];
function setBoundsQuiet(b) {
  programmaticMove = true;
  win.setBounds(b);
  programmaticMove = false;
  recentQuiet.push(`${b.x},${b.y}`);
  if (recentQuiet.length > 12) recentQuiet.shift();
}
function isOwnMove() {
  const b = win.getBounds();
  return recentQuiet.includes(`${b.x},${b.y}`);
}

function animateTo(target, ms) {
  clearInterval(animTimer);
  if (!ms) { setBoundsQuiet(target); return; }
  const start = win.getBounds();
  const t0 = Date.now();
  animTimer = setInterval(() => {
    const p = Math.min(1, (Date.now() - t0) / ms);
    const e = 1 - Math.pow(1 - p, 3); // ease-out cubic
    setBoundsQuiet({
      x: Math.round(start.x + (target.x - start.x) * e),
      y: Math.round(start.y + (target.y - start.y) * e),
      width: Math.round(start.width + (target.width - start.width) * e),
      height: Math.round(start.height + (target.height - start.height) * e)
    });
    if (p >= 1) clearInterval(animTimer);
  }, 16);
}

function setMode(m, animMs = 220) {
  if (mode === m) {
    return;
  }
  mode = m;
  if (win) {
    win.webContents.send('bubbly:mode', mode);
    animateTo(targetBounds(), animMs);
  }
}

// Reveal from hidden/peek with a slide-in from the edge
function reveal(reason) {
  mode = 'out';
  win.webContents.send('bubbly:mode', mode);
  if (!win.isVisible()) {
    setBoundsQuiet(targetBounds('peek'));
    win.showInactive();
  }
  animateTo(targetBounds(), 240);
  win.webContents.send('bubbly:revealed', { reason });
}

// ---------------------------------------------------------------------------
// Drag-to-move: the rail is a native drag region; when the user drops it,
// snap to the nearest screen edge and remember the vertical position.
// ---------------------------------------------------------------------------
function snapAfterDrag() {
  const b = win.getBounds();
  let wa;
  try { wa = screen.getDisplayMatching(b).workArea; } catch { wa = screen.getPrimaryDisplay().workArea; }

  if (isHorizontal()) {
    const railW = expanded ? Math.min(railSize.w, b.width) : b.width;
    settings.edge = (b.y + b.height / 2) < (wa.y + wa.height / 2) ? 'top' : 'bottom';
    // expanded: the bar is centred in the window; collapsed: the window is the bar
    settings.railCX = clamp(b.x + b.width / 2, wa.x + railW / 2, wa.x + wa.width - railW / 2);
    persistSettings();
    win.webContents.send('bubbly:settings-changed', publicSettings());
    animateTo(targetBounds(), 180);
    return;
  }

  const edge = (b.x + b.width / 2) < (wa.x + wa.width / 2) ? 'left' : 'right';
  const railH = expanded ? Math.min(railSize.h, b.height) : b.height;
  const railY = expanded
    ? Math.round(b.y + b.height / 2 - railH / 2)
    : b.y;

  settings.edge = edge;
  settings.railY = clamp(railY, wa.y + V_MARGIN, wa.y + wa.height - railH - V_MARGIN);
  persistSettings();
  win.webContents.send('bubbly:settings-changed', publicSettings());
  animateTo(targetBounds(), 180);
}

// ---------------------------------------------------------------------------
// Main window
// ---------------------------------------------------------------------------
function createWindow() {
  win = new BrowserWindow({
    icon: APP_ICON,
    width: railW(),
    height: 320,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      backgroundThrottling: false
    }
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.once('ready-to-show', () => {
    setBoundsQuiet(targetBounds());
    win.showInactive();
  });

  win.on('move', () => {
    if (programmaticMove || !win.isVisible() || isOwnMove()) return;
    clearInterval(animTimer);                 // the user grabbed it: stop any slide in progress
    win.webContents.send('bubbly:activity'); // dragging counts as interaction
    clearTimeout(moveDebounce);
    moveDebounce = setTimeout(snapAfterDrag, 500);
  });

  win.on('blur', () => {
    if (settings.collapseOnBlur) win.webContents.send('bubbly:blur');
  });

  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      win.hide();
    }
  });

  // Windows is shutting down / signing out: let the app close (closing the
  // window normally only hides it) and save logins while there's time.
  win.on('query-session-end', () => { quitting = true; flushLogins(); });
  win.on('session-end', () => { quitting = true; flushLogins(); app.quit(); });
}

function toggleVisibility() {
  if (!win) return;
  if (!win.isVisible()) {
    reveal('manual');
  } else if (mode === 'peek') {
    setMode('out');
    win.webContents.send('bubbly:revealed', { reason: 'manual' });
  } else {
    win.hide();
  }
}

// ---------------------------------------------------------------------------
// Tray
// ---------------------------------------------------------------------------
function updateTray() {
  if (!tray) return;
  tray.setImage(trayIcon(lastUnread > 0));
  const hk = hotkeyOk ? displayAccelerator(settings.hotkey) : null;
  tray.setToolTip(lastUnread > 0
    ? `Social Bubble Central — ${lastUnread} unread (click to show)`
    : `Social Bubble Central — click to show/hide${hk ? ` (${hk})` : ''}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: hk ? `Show / Hide\t${hk}` : 'Show / Hide', click: toggleVisibility },
    { label: 'Settings…', click: () => showSettings() },
    { label: 'Customize bar…', click: () => showSettings('bar') },
    { type: 'separator' },
    {
      label: 'Ghost mode',
      type: 'checkbox',
      checked: settings.ghostMode,
      click: (item) => applySettings({ ghostMode: item.checked })
    },
    {
      label: 'Launch at startup',
      type: 'checkbox',
      checked: settings.launchAtStartup,
      click: (item) => applySettings({ launchAtStartup: item.checked })
    },
    { type: 'separator' },
    ...(updateInfo && updateInfo.available ? [
      { type: 'separator' },
      { label: `Update to version ${updateInfo.latest}…`, click: showUpdates }
    ] : []),
    { label: 'Quit Social Bubble Central', click: () => { quitting = true; app.quit(); } }
  ]));
}

function createTray() {
  tray = new Tray(trayIcon(false));
  tray.on('click', toggleVisibility);
  updateTray();
}

// ---------------------------------------------------------------------------
// Floating chat-head bubbles — "detach the bubble". Each is a frameless,
// transparent, always-on-top window (bubble.html) that the user drags anywhere
// and uses independently of the rail. It expands to a compact chat panel and
// collapses back to a 76px draggable head. Shares the login (persist:<id>).
// ---------------------------------------------------------------------------
const BUBBLE_HEAD = 76;
const BUBBLE_W = 400;
const BUBBLE_H = 560;

// What a floating bubble shows, from its id: a whole service ("<svc id>") or one
// pinned chat ("<svc id>~<chat id>"). Chats share their service's login.
function floatTarget(id) {
  const [svcId, chatId] = String(id).split('~');
  const svc = settings.services.find((s) => s.id === svcId);
  if (!svc) return null;
  if (!chatId) return svc;
  const chat = (svc.chats || []).find((c) => c.id === chatId);
  if (!chat) return null;
  return { ...svc, id, partition: svc.id, chatOf: svc.id, chatName: chat.name, url: chat.url };
}

// opts.at: screen point to open at (a bubble dragged off the rail opens there,
// as its chat window, with the window's corner near the drop point).
function createBubbleWindow(svc, opts = {}) {
  const existing = detached.get(svc.id);
  if (existing && !existing.isDestroyed()) {
    if (opts.at) {
      const st = bubbleState.get(existing.id) || { mode: 'expanded' };
      applyBubbleLayout(existing, st.mode, { x: Math.round(opts.at.x - BUBBLE_HEAD / 2), y: Math.round(opts.at.y - BUBBLE_HEAD / 2) });
    }
    existing.show();
    existing.focus();
    return existing;
  }
  const dropped = opts.at && Number.isFinite(opts.at.x) && Number.isFinite(opts.at.y);

  // Where the bubble icon (head) goes: the drop point, where the user last left
  // it, or near the top right. The chat window then opens next to it.
  const saved = settings.bubblePos && settings.bubblePos[svc.id];
  let head;
  if (dropped) head = { x: Math.round(opts.at.x - BUBBLE_HEAD / 2), y: Math.round(opts.at.y - BUBBLE_HEAD / 2) };
  else if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) head = { x: saved.x, y: saved.y };
  else {
    const pwa = screen.getPrimaryDisplay().workArea;
    head = { x: pwa.x + pwa.width - BUBBLE_HEAD - 140, y: pwa.y + 120 };
  }
  const wa = workAreaAt(head);
  const L = bubbleLayout('expanded', head, wa);

  const w = new BrowserWindow({
    icon: APP_ICON,
    width: L.bounds.width,
    height: L.bounds.height,
    x: L.bounds.x,
    y: L.bounds.y,
    minWidth: BUBBLE_HEAD,
    minHeight: BUBBLE_HEAD,
    frame: false,
    transparent: true,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    fullscreenable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'bubble-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      backgroundThrottling: false
    }
  });

  w.setAlwaysOnTop(true, 'screen-saver');
  w.loadFile(path.join(__dirname, 'renderer', 'bubble.html'), {
    query: {
      svc: JSON.stringify(svc), collapsed: '0', fit: settings.autoFit === false ? '0' : '1',
      right: L.right ? '1' : '0', bottom: L.bottom ? '1' : '0'
    }
  });
  bubbleState.set(w.id, { mode: 'expanded', right: L.right, bottom: L.bottom, size: { w: BUBBLE_W, h: BUBBLE_H } });
  w.once('ready-to-show', () => w.showInactive());
  // after the user drags the window by its header, open the chat on the side with room
  w.on('moved', () => { const st = bubbleState.get(w.id); if (st) applyBubbleLayout(w, st.mode); });

  let posTimer = null;
  w.on('move', () => {
    clearTimeout(posTimer);
    posTimer = setTimeout(() => {
      if (w.isDestroyed()) return;
      settings.bubblePos = { ...settings.bubblePos, [svc.id]: headPos(w) };   // where the icon is
      persistSettings();
    }, 400);
  });

  w.on('closed', () => {
    clearTimeout(posTimer);
    bubbleState.delete(w.id);
    detached.delete(svc.id);
    detachedUnread.delete(svc.id);
    // Quitting closes every bubble — keep them listed so they come back next launch.
    if (!quitting) {
      settings.floating = (settings.floating || []).filter((id) => id !== svc.id);
      persistSettings();
    }
    if (win && !win.isDestroyed()) {
      win.webContents.send('bubbly:detached-unread', { id: svc.id, count: 0 });
      win.webContents.send('bubbly:reattached', svc.id);
    }
  });

  detached.set(svc.id, w);
  if (!(settings.floating || []).includes(svc.id)) {
    settings.floating = [...(settings.floating || []), svc.id];
    persistSettings();
  }
  if (win && !win.isDestroyed()) win.webContents.send('bubbly:detached', svc.id);
  return w;
}

// ---- Floating bubble layout ----
// The window holds the bubble icon (head) and, when open, the chat card next to
// it. The head stays at the same spot on screen when the chat opens or closes;
// the card opens toward the middle of the screen (below a head in the top half,
// above one in the bottom half; to the right of a head on the left, and so on).
const BUBBLE_GAP = 6;
const bubbleState = new Map();   // window id -> { mode, right, bottom, size: { w, h } }

function workAreaAt(p) {
  try { return screen.getDisplayNearestPoint({ x: Math.round(p.x), y: Math.round(p.y) }).workArea; }
  catch { return screen.getPrimaryDisplay().workArea; }
}

// Top-left of the head on screen, from the window's bounds and layout.
function headPos(w) {
  const b = w.getBounds();
  const st = bubbleState.get(w.id);
  if (!st || st.mode === 'collapsed') return { x: b.x, y: b.y };
  return { x: st.right ? b.x + b.width - BUBBLE_HEAD : b.x, y: st.bottom ? b.y + b.height - BUBBLE_HEAD : b.y };
}

function bubbleLayout(mode, head, wa, size = { w: BUBBLE_W, h: BUBBLE_H }) {
  const hx = clamp(Math.round(head.x), wa.x, wa.x + wa.width - BUBBLE_HEAD);
  const hy = clamp(Math.round(head.y), wa.y, wa.y + wa.height - BUBBLE_HEAD);
  if (mode === 'collapsed') return { bounds: { x: hx, y: hy, width: BUBBLE_HEAD, height: BUBBLE_HEAD }, right: false, bottom: false };
  const right = hx + BUBBLE_HEAD / 2 > wa.x + wa.width / 2;
  const bottom = hy + BUBBLE_HEAD / 2 > wa.y + wa.height / 2;
  const width = Math.min(Math.max(size.w, BUBBLE_HEAD), wa.width);
  const height = Math.min(BUBBLE_HEAD + BUBBLE_GAP + size.h, wa.height);
  const x = clamp(right ? hx + BUBBLE_HEAD - width : hx, wa.x, wa.x + wa.width - width);
  const y = clamp(bottom ? hy + BUBBLE_HEAD - height : hy, wa.y, wa.y + wa.height - height);
  return { bounds: { x, y, width, height }, right, bottom };
}

// Open/close a bubble's chat (or re-place it), keeping its head where it is.
function applyBubbleLayout(w, mode, head = headPos(w)) {
  if (!w || w.isDestroyed()) return;
  const st = bubbleState.get(w.id) || { mode: 'expanded', size: { w: BUBBLE_W, h: BUBBLE_H } };
  if (st.mode === 'expanded') {                          // remember a size the user dragged
    const b = w.getBounds();
    st.size = { w: b.width, h: Math.max(240, b.height - BUBBLE_HEAD - BUBBLE_GAP) };
  }
  const L = bubbleLayout(mode, head, workAreaAt(head), st.size);
  const b = w.getBounds();
  const same = b.x === L.bounds.x && b.y === L.bounds.y && b.width === L.bounds.width && b.height === L.bounds.height;
  bubbleState.set(w.id, { mode, right: L.right, bottom: L.bottom, size: st.size });
  w.webContents.send('bubble:layout', { mode, right: L.right, bottom: L.bottom });
  if (!same) {
    w.setResizable(true);
    w.setBounds(L.bounds);
  }
  w.setResizable(mode === 'expanded');
}

function resizeBubble(sender, mode) {
  applyBubbleLayout(BrowserWindow.fromWebContents(sender), mode === 'collapsed' ? 'collapsed' : 'expanded');
}

// ---------------------------------------------------------------------------
// Settings mutation + side effects
// ---------------------------------------------------------------------------
// Floating bubbles follow the theme too.
const APPEARANCE_KEYS = ['theme', 'accent', 'roundness', 'shape', 'opacity', 'font', 'textScale', 'chatBrightness', 'customColors'];
const appearance = () => normalizeAppearance(Object.fromEntries(APPEARANCE_KEYS.map((k) => [k, settings[k]])));
function broadcastAppearance() {
  for (const w of detached.values()) {
    if (!w.isDestroyed()) w.webContents.send('bubbly:appearance', appearance());
  }
}

// What the renderers see: stored settings plus runtime status.
const publicSettings = () => ({ ...settings, hotkeyOk, appVersion: app.getVersion() });

// (Re)bind the global show/hide shortcut. Returns false if it's unusable or
// another app already owns it.
function bindHotkey(acc) {
  if (!isValidAccelerator(acc)) return false;
  try { return globalShortcut.register(acc, toggleVisibility); } catch { return false; }
}

function applySettings(patch) {
  const prev = { ...settings };
  const { hotkeyOk: _ignored, appVersion: _v, ...clean } = patch || {};
  settings = normalizeLayout({ ...settings, ...clean });

  if (prev.hotkey !== settings.hotkey) {
    if (hotkeyOk) globalShortcut.unregister(prev.hotkey);
    if (bindHotkey(settings.hotkey)) {
      hotkeyOk = true;
    } else {
      // keep the old shortcut working rather than leaving none
      settings.hotkey = prev.hotkey;
      hotkeyOk = bindHotkey(prev.hotkey);
    }
  }
  persistSettings();

  const geometryChanged =
    prev.edge !== settings.edge ||
    prev.orientation !== settings.orientation ||
    prev.railCX !== settings.railCX ||
    prev.panelWidth !== settings.panelWidth ||
    prev.panelHeight !== settings.panelHeight ||
    prev.railY !== settings.railY ||
    JSON.stringify(prev.bar) !== JSON.stringify(settings.bar);   // bubble size / peek sliver
  if (geometryChanged) animateTo(targetBounds(), 200);

  if (prev.launchAtStartup !== settings.launchAtStartup) {
    app.setLoginItemSettings({ openAtLogin: settings.launchAtStartup });
  }
  updateTray();
  if (win) win.webContents.send('bubbly:settings-changed', publicSettings());

  if (APPEARANCE_KEYS.some((k) => JSON.stringify(prev[k]) !== JSON.stringify(settings[k]))) broadcastAppearance();

  // Reload chats so the passkey patch applies (or stops applying) immediately.
  if (prev.blockPasskeys !== settings.blockPasskeys) reloadAllWebviews();
  return publicSettings();
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------
ipcMain.handle('settings:get', () => publicSettings());

// ---- Updates (see updater.js) ----
let updateInfo = null;
let updating = false;

// Open Settings (optionally scrolled to one section, e.g. 'bar') — used by the
// tray, since the rail's own Settings button can be hidden.
function showSettings(section) {
  if (!win) return;
  if (!win.isVisible() || mode === 'peek') reveal('manual');
  win.webContents.send('bubbly:show-settings', section || null);
}

function showUpdates() {
  if (!win) return;
  if (!win.isVisible() || mode === 'peek') reveal('manual');
  win.webContents.send('bubbly:show-updates', updateInfo);
}

async function checkForUpdates({ quiet = false } = {}) {
  try {
    updateInfo = await updater.check();
    settings.lastUpdateCheck = Date.now();
    persistSettings();
    updateTray();
    if (win && !win.isDestroyed()) win.webContents.send('bubbly:update-info', { info: updateInfo, quiet });
    return { ok: true, info: updateInfo };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

ipcMain.handle('update:check', () => checkForUpdates());
ipcMain.handle('update:install', async () => {
  if (updating) return { ok: false, error: 'An update is already downloading' };
  if (!updateInfo) { const r = await checkForUpdates(); if (!r.ok) return r; }
  updating = true;
  try {
    return await updater.install(updateInfo, {
      onProgress: (p) => { if (win && !win.isDestroyed()) win.webContents.send('bubbly:update-progress', p); },
      beforeQuit: () => { quitting = true; }
    });
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  } finally {
    updating = false;
  }
});
ipcMain.handle('appearance:get', () => appearance());
ipcMain.handle('settings:save', (e, patch) => applySettings(patch));

ipcMain.handle('panel:set-expanded', (e, value) => {
  expanded = !!value;
  mode = 'out';
  win.webContents.send('bubbly:mode', mode);
  clearInterval(animTimer);       // a slide still running toward the old size would undo this
  setBoundsQuiet(targetBounds()); // instant — the panel itself animates in CSS
});

ipcMain.handle('mode:set', (e, m) => {
  if (m === 'peek' && expanded) return;
  setMode(m);
});

ipcMain.on('rail:size', (e, size) => {
  const prevW = railSize.w;
  railSize = { w: Math.max(140, size.w || 0), h: Math.max(140, size.h || 0) };
  if (!win.isVisible()) return;
  // Collapsed: the window is the rail. Expanded horizontal: the window is at
  // least as wide as the bar, so a wider bar (e.g. after switching layout with
  // the panel open, or adding a service) must widen the window too.
  if (!expanded || (isHorizontal() && railSize.w !== prevW)) animateTo(targetBounds(), 120);
});

ipcMain.on('window:hide', () => { if (win) win.hide(); });

// e.g. a chat notification was clicked: bring the rail out and focus it.
ipcMain.on('window:show', () => {
  if (!win) return;
  if (!win.isVisible() || mode === 'peek') reveal('manual');
  win.focus();
});

ipcMain.on('unread:update', (e, { total, increased }) => {
  lastUnread = total;
  updateTray();
  if (increased && (!win.isVisible() || mode === 'peek')) {
    reveal('notification');
  }
});

ipcMain.on('open-external', (e, url) => {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url);
});

// Context menu built by the renderer: items are { label, value } or
// { type: 'separator' }; resolves with the picked value (or null).
ipcMain.handle('menu:popup', (e, items) => {
  const host = BrowserWindow.fromWebContents(e.sender) || win;
  return new Promise((resolve) => {
    let done = false;
    const template = (items || []).map((it) => (it.type === 'separator'
      ? { type: 'separator' }
      : { label: String(it.label), enabled: it.enabled !== false, click: () => { done = true; resolve(it.value); } }));
    const menu = Menu.buildFromTemplate(template);
    menu.popup({ window: host });
    menu.on('menu-will-close', () => setTimeout(() => { if (!done) resolve(null); }, 50));
  });
});

// Point a floating bubble at another page of its service (e.g. a pinned chat).
ipcMain.handle('service:navigate-detached', (e, { id, url }) => {
  const w = detached.get(id);
  if (!w || w.isDestroyed() || !/^https?:\/\//i.test(url || '')) return false;
  w.webContents.send('bubble:navigate', url);
  w.show();
  w.focus();
  return true;
});

// Pop a service ("<svc id>") or a pinned chat ("<svc id>~<chat id>") out as a floating bubble.
ipcMain.handle('service:detach', (e, id, opts) => {
  const t = floatTarget(id);
  if (!t) return false;
  const at = opts && opts.at;
  createBubbleWindow(t, at && Number.isFinite(at.x) && Number.isFinite(at.y) ? { at } : {});
  return true;
});

ipcMain.handle('service:focus-detached', (e, id) => {
  const w = detached.get(id);
  if (w && !w.isDestroyed()) {
    w.show();
    w.focus();
    return true;
  }
  return false;
});

ipcMain.handle('service:close-detached', (e, id) => {
  const w = detached.get(id);
  if (w && !w.isDestroyed()) w.close();
  if (settings.bubblePos && settings.bubblePos[id]) {
    const { [id]: _gone, ...rest } = settings.bubblePos;
    settings.bubblePos = rest;
    persistSettings();
  }
  return true;
});

// [{ id, count }] — the count lets the rail badge bubbles restored before it loaded.
// ---- Accounts: each service entry's login lives in partition "persist:<id>" ----
// Ask before something that signs an account out or deletes it.
ipcMain.handle('service:confirm', async (e, { message, detail, okLabel }) => {
  const host = BrowserWindow.fromWebContents(e.sender) || win;
  const { response } = await dialog.showMessageBox(host, {
    type: 'question',
    buttons: ['Cancel', String(okLabel || 'OK')],
    defaultId: 1,
    cancelId: 0,
    noLink: true,
    message: String(message || ''),
    detail: String(detail || '')
  });
  return response === 1;
});

// Delete one account's saved login (cookies, storage, cache) and reload anything
// still showing it, so it comes back at the sign-in page.
ipcMain.handle('service:clear-session', async (e, id) => {
  if (!/^[\w-]+$/.test(String(id))) return false;
  const ses = session.fromPartition('persist:' + id);
  await ses.clearStorageData();
  await ses.clearCache();
  for (const wc of webContents.getAllWebContents()) {
    if (wc.getType() === 'webview' && wc.session === ses && !wc.isDestroyed()) {
      try { wc.reload(); } catch { /* gone */ }
    }
  }
  return true;
});

// ---- Memory saver (renderer/memory.js has the rules, renderer/app.js runs them) ----
// Memory of the whole app and of each service's pages (floating bubbles included),
// and whether a service has a pop-up window open.
ipcMain.handle('memory:stats', () => {
  const size = new Map();          // process id -> MB
  for (const m of app.getAppMetrics()) {
    size.set(m.pid, (m.memory.privateBytes || m.memory.workingSetSize) / 1024);   // privateBytes: Windows only
  }
  const bySession = new Map(settings.services.map((s) => [session.fromPartition('persist:' + s.id), s.id]));
  const pids = new Map();          // service id -> its process ids
  const popups = [];
  for (const wc of webContents.getAllWebContents()) {
    const id = bySession.get(wc.session);
    if (!id || wc.isDestroyed()) continue;
    if (wc.getType() === 'window') popups.push(id);
    if (!pids.has(id)) pids.set(id, new Set());
    try { for (const f of wc.mainFrame.framesInSubtree) pids.get(id).add(f.osProcessId); } catch { /* page is going away */ }
  }
  const services = {};
  for (const [id, set] of pids) services[id] = [...set].reduce((sum, pid) => sum + (size.get(pid) || 0), 0);
  return { total: [...size.values()].reduce((a, b) => a + b, 0), services, popups };
});

// A sleeping chat was checked and has something new. Its page isn't running, so
// the site can't show its own notification: show one for it.
const alerts = new Map();          // service id -> its latest notification (kept so its click still works)
ipcMain.on('memory:alert', (e, { id, count }) => {
  const svc = settings.services.find((s) => s.id === id);
  if (!svc || svc.muted || !Notification.isSupported()) return;
  const n = new Notification({ title: svcLabel(svc), body: count === 1 ? '1 unread message' : `${count} unread messages`, icon: APP_ICON });
  n.on('click', () => {
    if (!win || win.isDestroyed()) return;
    if (!win.isVisible() || mode === 'peek') reveal('manual');
    win.focus();
    win.webContents.send('bubbly:open-service', id);
  });
  n.on('close', () => { if (alerts.get(id) === n) alerts.delete(id); });
  alerts.set(id, n);
  n.show();
});

ipcMain.handle('service:list-detached', () =>
  [...detached.keys()].map((id) => ({ id, count: detachedUnread.get(id) || 0 })));

// From a floating bubble window
ipcMain.on('bubble:resize', (e, mode) => resizeBubble(e.sender, mode));
ipcMain.on('bubble:close', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w && !w.isDestroyed()) w.close();
});
// A floating bubble reports its unread count so the rail badge + tray total stay right.
ipcMain.on('bubble:unread', (e, { id, count, increased }) => {
  detachedUnread.set(id, count);
  if (win && !win.isDestroyed()) win.webContents.send('bubbly:detached-unread', { id, count, increased });
});

// Remember a service's zoom level (set with Ctrl +/-/0 in the rail or a bubble).
ipcMain.handle('service:set-zoom', (e, { id, zoom }) => {
  const services = settings.services.map((s) => (s.id === id ? { ...s, zoom } : s));
  applySettings({ services });
  return true;
});

// Dragging a collapsed head: the renderer reports pointer positions (screen
// coordinates) and we move its window by the same amount.
const headDrags = new Map();   // webContents id -> { x, y, bx, by }
ipcMain.on('bubble:drag', (e, { phase, x, y }) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w || w.isDestroyed() || !Number.isFinite(x) || !Number.isFinite(y)) return;
  if (phase === 'start') {
    const b = w.getBounds();
    headDrags.set(e.sender.id, { x, y, bx: b.x, by: b.y });
  } else if (phase === 'move') {
    const d = headDrags.get(e.sender.id);
    if (d) { d.moved = true; w.setPosition(Math.round(d.bx + x - d.x), Math.round(d.by + y - d.y)); }
  } else {
    const moved = (headDrags.get(e.sender.id) || {}).moved;
    headDrags.delete(e.sender.id);
    const st = bubbleState.get(w.id);
    if (moved && st) applyBubbleLayout(w, st.mode);    // the chat opens on the side with room
  }
});

ipcMain.on('bubble:focus', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w && !w.isDestroyed()) { w.show(); w.focus(); }
});

ipcMain.on('bubble:reveal', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w && !w.isDestroyed()) {
    if (w.isMinimized()) w.restore();
    w.showInactive();          // bring the head forward without stealing focus
  }
});

// ---------------------------------------------------------------------------
// Webview hardening + login-popup handling
// ---------------------------------------------------------------------------
const ZOOM_KEYS = new Set(['=', '+', '-', '_', '0']);
const hardenedSessions = new WeakSet();

// ---------------------------------------------------------------------------
// Staying signed in across restarts
// ---------------------------------------------------------------------------
// Some sites (Messenger/Facebook among them) sign you in with "session" cookies,
// which a browser deletes when it closes, so every PC restart meant logging in
// again. With keepSignedIn on, such cookies are re-saved with a 30-day expiry,
// renewed each time the site updates them. Cookies are also written to disk
// regularly and before quitting, so a shutdown doesn't lose a fresh login.
const KEEP_COOKIE_DAYS = 30;
const chatSessions = new Set();

function persistentCookie(cookie) {
  const host = String(cookie.domain || '').replace(/^\./, '');
  if (!host) return null;
  const c = {
    url: `${cookie.secure ? 'https' : 'http'}://${host}${cookie.path || '/'}`,
    name: cookie.name,
    value: cookie.value,
    path: cookie.path || '/',
    secure: !!cookie.secure,
    httpOnly: !!cookie.httpOnly,
    expirationDate: Math.floor(Date.now() / 1000) + KEEP_COOKIE_DAYS * 86400
  };
  if (!cookie.hostOnly) c.domain = cookie.domain;          // keep it valid for subdomains too
  if (cookie.sameSite && cookie.sameSite !== 'unspecified') c.sameSite = cookie.sameSite;
  return c;
}

function keepSessionCookies(ses) {
  ses.cookies.on('changed', (e, cookie, cause, removed) => {
    if (removed || !cookie.session || settings.keepSignedIn === false) return;
    const c = persistentCookie(cookie);
    if (c) ses.cookies.set(c).catch(() => { /* site-specific cookie the browser won't accept back */ });
  });
}

function flushLogins() {
  return Promise.all([...chatSessions].map((ses) => ses.cookies.flushStore().catch(() => {})));
}

// Sign-in pop-ups that must stay inside Social Bubble Central (sharing the service's session)
// so the login completes; any other link opens in the default browser.
// Known identity hosts, or a whole "auth"-style word as a host label or path
// segment (so /author/… or espresso.com don't count as sign-in pages).
const AUTH_HINTS = /accounts\.google|appleid\.apple|login\.live|login\.microsoft|facebook\.com\/(login|dialog|oauth)|idbroker\.webex|id\.vk\.com|oauth\.vk\.com|zoom\.us\/(signin|google_oauth|facebook_oauth|saml)/i;
const AUTH_WORD = /^(oauth2?|auth|authorize|sso|saml|signin|sign-in|login|openid)$/i;
function isAuthUrl(url) {
  if (AUTH_HINTS.test(url)) return true;
  let u;
  try { u = new URL(url); } catch { return false; }
  if (!/^https?:$/.test(u.protocol)) return false;
  const parts = [...u.hostname.split('.'), ...u.pathname.split('/')].filter(Boolean);
  return parts.some((p) => AUTH_WORD.test(p));
}

// Sign-in pop-ups we let open share the chat's session; they get the same
// window-open and navigation guards as the chat that opened them.
function guardWindowOpen(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (isAuthUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          alwaysOnTop: true
        }
      };
    }
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  contents.on('did-create-window', (child) => guardWindowOpen(child.webContents));
  contents.on('will-navigate', (e, url) => { if (!/^https?:\/\//i.test(url)) e.preventDefault(); });
}

app.on('web-contents-created', (event, contents) => {
  // Our own windows host <webview>s: make sure every one is locked down, no matter
  // what attributes end up on the tag, and only ever loads http(s) pages.
  if (contents.getType() === 'window') {
    contents.on('will-attach-webview', (e, webPreferences, params) => {
      // only our own tiny, sandboxed preload (relays notification clicks)
      webPreferences.preload = path.join(__dirname, 'webview-preload.js');
      webPreferences.nodeIntegration = false;
      webPreferences.nodeIntegrationInSubFrames = false;
      webPreferences.contextIsolation = true;
      webPreferences.sandbox = true;
      if (!/^https?:\/\//i.test(params.src || '')) e.preventDefault();
    });
    return;
  }
  if (contents.getType() !== 'webview') return;

  // Ctrl +/-/0 typed inside a chat: the keystroke goes to the page, not to our UI,
  // so catch it here and let the host window zoom (and remember) that service.
  contents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return;
    if (!ZOOM_KEYS.has(input.key)) return;
    e.preventDefault();
    const host = contents.hostWebContents;
    if (host && !host.isDestroyed()) host.send('bubbly:zoom-key', input.key);
  });

  guardWindowOpen(contents);

  // One handler per session (each service has its own persist:<id> partition).
  if (!hardenedSessions.has(contents.session)) {
    hardenedSessions.add(contents.session);
    chatSessions.add(contents.session);
    keepSessionCookies(contents.session);
    contents.session.setPermissionRequestHandler((wc, permission, cb) => {
      cb(['notifications', 'media', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock'].includes(permission));
    });
  }

  // Neutralize WebAuthn as early as each document is ready (and after SPA
  // navigations), so no Windows passkey dialog can pop while blocking is on.
  const injectPasskeyPatch = () => {
    if (settings.blockPasskeys === false) return;
    contents.executeJavaScript(PASSKEY_PATCH, true).catch(() => {});
  };
  contents.on('dom-ready', injectPasskeyPatch);
  contents.on('did-navigate', injectPasskeyPatch);
  contents.on('did-navigate-in-page', injectPasskeyPatch);

  // Notification-click hook (only chat views have the relay preload).
  if (contents.hostWebContents) {
    contents.on('dom-ready', () => contents.executeJavaScript(NOTIFY_PATCH, true).catch(() => {}));
    contents.on('dom-ready', () => contents.executeJavaScript(CALL_PATCH, true).catch(() => {}));
  }
});

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win && !win.isVisible()) reveal('manual');
  });

  app.whenReady().then(() => {
    // Our own windows read the pixels of downloaded service icons to fit them to the
    // bubble's shape (renderer/svc-icon.js); the icon service doesn't allow that itself.
    session.defaultSession.webRequest.onHeadersReceived(
      { urls: ['https://www.google.com/s2/favicons*', 'https://*.gstatic.com/faviconV2*'] },
      (d, done) => done({ responseHeaders: { ...d.responseHeaders, 'Access-Control-Allow-Origin': ['*'] } }));
    // Bring back bubbles that were floating when Social Bubble Central last quit. Created before
    // the rail so its first listDetached() already knows about them.
    const restore = (settings.floating || []).map(floatTarget).filter(Boolean);
    settings.floating = [];
    for (const t of restore) createBubbleWindow(t);

    hotkeyOk = bindHotkey(settings.hotkey);
    createWindow();
    createTray();

    // "Match system": the renderers re-theme themselves; the tray dot follows here.
    nativeTheme.on('updated', () => updateTray());

    // Write logins to disk every minute too, so a crash or power cut loses little.
    setInterval(flushLogins, 60 * 1000);
    try {
      const { powerMonitor } = require('electron');
      powerMonitor.on('shutdown', () => { quitting = true; flushLogins(); });   // Linux / macOS
      powerMonitor.on('suspend', () => flushLogins());                       // sleep or hibernate
    } catch { /* not available */ }

    // Look for a newer release shortly after start, at most once a day.
    setTimeout(() => {
      if (settings.autoUpdateCheck !== false && Date.now() - (settings.lastUpdateCheck || 0) > 20 * 3600 * 1000) {
        checkForUpdates({ quiet: true });
      }
    }, 8000);

    if (!hotkeyOk) {
      const hk = displayAccelerator(settings.hotkey);
      console.warn(`${hk} is taken by another app — use the tray icon to show Social Bubble Central.`);
      if (process.platform === 'win32') {
        tray.displayBalloon({
          title: 'Social Bubble Central shortcut unavailable',
          content: `${hk} is used by another app. Pick a new show/hide shortcut in Social Bubble Central's Settings.`
        });
      }
    }

    screen.on('display-metrics-changed', () => animateTo(targetBounds(), 0));
    screen.on('work-area-size-changed', () => animateTo(targetBounds(), 0));
  });

  // Before quitting, write logins to disk (once), then carry on quitting.
  let loginsFlushed = false;
  app.on('before-quit', (e) => {
    quitting = true;
    if (loginsFlushed) return;
    e.preventDefault();
    loginsFlushed = true;
    Promise.race([flushLogins(), new Promise((r) => setTimeout(r, 1500))]).finally(() => app.quit());
  });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => app.quit());
}
