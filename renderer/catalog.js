'use strict';

// Catalog of chat services. Each becomes a webview with its own persistent
// login session (partition "persist:<service id>").
//
// probe: optional JS evaluated inside the service page that resolves to an
// unread count (or -1 for "unknown"). Title parsing "(n)" is the generic path.
// css/zoom: optional per-service tweaks injected into the page so desktop web
// apps stay usable inside Social Bubble Central's narrow panel (see catalogTweaks()).

// Discord crams a 72px server rail + 240px channel list + members list into the
// layout, leaving almost nothing for chat in a narrow panel. Hide the chrome we
// don't need and let the message column breathe.
const DISCORD_CSS = `
  nav[aria-label="Servers sidebar"] { display: none !important; }
  [class*="guilds_"] { display: none !important; }
  [class*="membersWrap_"], [class*="members_"][class*="container"] { display: none !important; }
  [class*="base_"] { min-width: 0 !important; }
  [class*="sidebar_"] { width: 210px !important; min-width: 210px !important; }
  [class*="content_"], [class*="chat_"], [class*="chatContent_"] { min-width: 0 !important; }
`;

const CATALOG = [
  {
    type: 'instagram',
    group: 'social',
    name: 'Instagram',
    url: 'https://www.instagram.com/direct/inbox/',
    domain: 'instagram.com',
    color: '#E1306C',
    probe: `(function(){try{
      var a=document.querySelector('a[href*="/direct"]');if(!a)return -1;
      var els=a.querySelectorAll('span,div');
      for(var i=0;i<els.length;i++){var t=(els[i].textContent||'').trim();
        if(/^\\d{1,3}$/.test(t))return parseInt(t,10);}
      return 0;}catch(e){return -1}})()`
  },
  {
    type: 'discord',
    group: 'messaging',
    name: 'Discord',
    url: 'https://discord.com/channels/@me',
    domain: 'discord.com',
    color: '#5865F2',
    zoom: 0.8,
    css: DISCORD_CSS
  },
  {
    type: 'whatsapp',
    group: 'messaging',
    name: 'WhatsApp',
    url: 'https://web.whatsapp.com/',
    domain: 'whatsapp.com',
    color: '#25D366',
    noChatLinks: true            // one address for every chat → can't pin chats
  },
  {
    type: 'telegram',
    group: 'messaging',
    name: 'Telegram',
    url: 'https://web.telegram.org/a/',
    domain: 'telegram.org',
    color: '#2AABEE'
  },
  {
    type: 'messenger',
    group: 'messaging',
    name: 'Messenger',
    url: 'https://www.messenger.com/',
    domain: 'messenger.com',
    color: '#A334FA'
  },
  {
    type: 'slack',
    group: 'work',
    name: 'Slack',
    url: 'https://app.slack.com/client',
    domain: 'slack.com',
    color: '#611F69'
  },
  {
    type: 'x',
    group: 'social',
    name: 'X Messages',
    url: 'https://x.com/messages',
    domain: 'x.com',
    color: '#1D9BF0'
  },
  {
    type: 'reddit',
    group: 'social',
    name: 'Reddit Chat',
    url: 'https://chat.reddit.com/',
    domain: 'reddit.com',
    color: '#FF4500'
  },
  {
    type: 'googlechat',
    group: 'work',
    name: 'Google Chat',
    url: 'https://chat.google.com/',
    domain: 'google.com',
    color: '#00AC47'
  },
  {
    type: 'linkedin',
    group: 'social',
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/messaging/',
    domain: 'linkedin.com',
    color: '#0A66C2'
  },
  {
    type: 'snapchat',
    group: 'social',
    name: 'Snapchat',
    url: 'https://web.snapchat.com/',
    domain: 'snapchat.com',
    color: '#FFFC00',
    noChatLinks: true
  },
  {
    type: 'steam',
    group: 'messaging',
    name: 'Steam Chat',
    url: 'https://steamcommunity.com/chat/',
    domain: 'steamcommunity.com',
    color: '#66C0F4'
  },
  // ---- added: more services with a real web version ----
  {
    type: 'googlemessages', group: 'messaging',
    name: 'Google Messages',
    url: 'https://messages.google.com/web/conversations',
    domain: 'messages.google.com',
    color: '#1A73E8',
    note: 'Pairs with your Android phone'
  },
  {
    type: 'googlevoice', group: 'messaging',
    name: 'Google Voice',
    url: 'https://voice.google.com/u/0/messages',
    domain: 'voice.google.com',
    color: '#1E8E3E'
  },
  {
    type: 'bluesky', group: 'social',
    name: 'Bluesky Chat',
    url: 'https://bsky.app/messages',
    domain: 'bsky.app',
    color: '#1185FE'
  },
  {
    type: 'vk', group: 'social',
    name: 'VK Messenger',
    url: 'https://vk.com/im',
    domain: 'vk.com',
    color: '#0077FF'
  },
  {
    type: 'zalo', group: 'messaging',
    name: 'Zalo',
    url: 'https://chat.zalo.me/',
    domain: 'zalo.me',
    color: '#0068FF'
  },
  {
    type: 'wechat', group: 'messaging',
    name: 'WeChat',
    url: 'https://web.wechat.com/',
    domain: 'wechat.com',
    color: '#07C160',
    noChatLinks: true,
    note: 'Not every account can use it'
  },
  {
    type: 'teams', group: 'work',
    name: 'Microsoft Teams',
    url: 'https://teams.microsoft.com/',
    domain: 'teams.microsoft.com',
    color: '#5B5FC7',
    note: 'Work or school account'
  },
  {
    type: 'teamslive', group: 'work',
    name: 'Teams (personal)',
    url: 'https://teams.live.com/',
    domain: 'teams.live.com',
    color: '#5B5FC7',
    note: 'Personal Microsoft account'
  },
  {
    type: 'zoom', group: 'work',
    name: 'Zoom Team Chat',
    url: 'https://app.zoom.us/wc/team-chat',
    domain: 'zoom.us',
    color: '#0B5CFF'
  },
  {
    type: 'webex', group: 'work',
    name: 'Webex',
    url: 'https://web.webex.com/',
    domain: 'webex.com',
    color: '#00728A'
  },
  {
    type: 'element', group: 'work',
    name: 'Element (Matrix)',
    url: 'https://app.element.io/',
    domain: 'element.io',
    color: '#0DBD8B'
  },
  {
    type: 'wire', group: 'work',
    name: 'Wire',
    url: 'https://app.wire.com/',
    domain: 'wire.com',
    color: '#24262B'
  },
  {
    type: 'dingtalk', group: 'work',
    name: 'DingTalk',
    url: 'https://im.dingtalk.com/',
    domain: 'dingtalk.com',
    color: '#3296FA'
  },
  // ---- runs on your own / your company's server: Social Bubble Central asks for the address ----
  {
    type: 'mattermost', group: 'server',
    name: 'Mattermost',
    color: '#0058CC',
    server: { placeholder: 'https://chat.yourcompany.com', path: '/' }
  },
  {
    type: 'rocketchat', group: 'server',
    name: 'Rocket.Chat',
    color: '#F5455C',
    server: { placeholder: 'https://chat.yourcompany.com', path: '/home' }
  },
  {
    type: 'zulip', group: 'server',
    name: 'Zulip',
    color: '#6492FE',
    server: { placeholder: 'https://yourorg.zulipchat.com', path: '/' }
  },
  {
    type: 'mastodon', group: 'server',
    name: 'Mastodon',
    color: '#6364FF',
    server: { placeholder: 'https://mastodon.social', path: '/conversations' },
    note: 'Private mentions'
  }
];

// Unread count from a page title. Chat apps put it first ("(3) Discord") or
// last ("Inbox (3)"); a number elsewhere ("Notes (2024) draft") isn't a count.
function titleUnread(title) {
  const t = String(title || '');
  const m = t.match(/^\s*\((\d{1,4})\+?\)/) || t.match(/\((\d{1,3})\+?\)\s*$/);
  return m ? parseInt(m[1], 10) : 0;
}

// Suggested name for a pinned chat, from the page title. Titles look like
// "(2) Sam | Messenger", "Priya - Telegram" or "Messenger"; drop the unread
// count and any part that's just the service's name.
function chatNameFromTitle(title, serviceNames = []) {
  const skip = new Set(serviceNames.filter(Boolean).map((n) => n.toLowerCase()));
  const parts = String(title || '')
    .replace(/^\s*\(\d+\+?\)\s*/, '')
    .split(/\s+[|•·–—-]\s+/)
    .map((p) => p.trim())
    .filter((p) => p && !skip.has(p.toLowerCase()));
  return (parts[0] || '').slice(0, 40);
}

// Can this page address be pinned as its own chat? It must be a real page of
// the service other than the service's start page.
function isPinnableChatUrl(url, svc) {
  let u, home;
  try { u = new URL(url); home = new URL(svc.url); } catch { return false; }
  if (!/^https?:$/.test(u.protocol)) return false;
  const norm = (x) => (x.origin + x.pathname).replace(/\/+$/, '') + x.search + x.hash;
  return norm(u) !== norm(home);
}

// Catalog sections, in display order.
const CATALOG_GROUPS = [
  { id: 'messaging', name: 'Messaging' },
  { id: 'social', name: 'Social' },
  { id: 'work', name: 'Work & teams' },
  { id: 'server', name: 'Your own server' }
];

// For services you host yourself: turn what the user typed ("chat.acme.com",
// "https://chat.acme.com/x") into the page to open, or null if it isn't an address.
function serverServiceUrl(input, cat) {
  let raw = String(input || '').trim();
  if (!raw) return null;
  if (!/^[a-z]+:\/\//i.test(raw)) raw = 'https://' + raw;
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
  const path = (cat && cat.server && cat.server.path) || '/';
  return u.origin + path;
}

// ---- Multiple accounts of one service ----
// Each service entry has its own login (partition "persist:<id>"), so a second
// WhatsApp is just another entry of the same type with an account label.

// "WhatsApp" or "WhatsApp · Work"
function svcLabel(svc) {
  if (!svc) return '';
  return svc.account ? `${svc.name} · ${svc.account}` : svc.name;
}

// The other accounts of the same service (custom sites never group).
function accountsOf(services, svc) {
  if (!svc || svc.type === 'custom') return svc ? [svc] : [];
  return services.filter((s) => s.type === svc.type);
}

// Default name for a new account: "Account 2", "Account 3", … (first unused).
function nextAccountLabel(services, type) {
  const used = new Set(services.filter((s) => s.type === type).map((s) => (s.account || '').toLowerCase()));
  for (let n = 2; ; n++) if (!used.has(`account ${n}`)) return `Account ${n}`;
}

// Short tag for the bubble badge: "Work" -> "W", "Account 2" -> "2", "acme.com" -> "A".
function accountTag(account) {
  const a = String(account || '').trim();
  if (!a) return '';
  const num = /(\d+)\s*$/.exec(a);
  if (num && /^account\b/i.test(a)) return num[1].slice(-2);
  return a.replace(/^[^\p{L}\p{N}]+/u, '').charAt(0).toUpperCase() || '?';
}

function catalogByType(type) {
  return CATALOG.find((c) => c.type === type) || null;
}

// Per-service layout tweaks ({ css, zoom }) for a given service type.
function catalogTweaks(type) {
  const c = catalogByType(type);
  return c ? { css: c.css || '', zoom: c.zoom || 1 } : { css: '', zoom: 1 };
}

// Apply the tweaks to a live <webview> (call on dom-ready). A zoom the user
// picked for this service (svc.zoom, a zoom factor) wins over the catalog default.
function applyTweaks(wv, svcOrType) {
  const svc = typeof svcOrType === 'string' ? { type: svcOrType } : svcOrType;
  const { css, zoom } = catalogTweaks(svc.type);
  const z = Number.isFinite(svc.zoom) ? svc.zoom : zoom;
  try { if (z !== 1) wv.setZoomFactor(z); } catch { /* not ready */ }
  try { if (css) wv.insertCSS(css); } catch { /* not ready */ }
}

// Ctrl +/-/0 → next zoom factor. "0" resets to the service's catalog default
// (e.g. Discord's 0.8 fit), not to 100%.
function nextZoom(current, key, type) {
  if (key === '0') return catalogTweaks(type).zoom;
  const step = (key === '-' || key === '_') ? -0.1 : 0.1;
  return Math.round(Math.min(3, Math.max(0.3, current + step)) * 100) / 100;
}

if (typeof module !== 'undefined') module.exports = {
    CATALOG, CATALOG_GROUPS, catalogByType, catalogTweaks, nextZoom, titleUnread,
    chatNameFromTitle, isPinnableChatUrl, serverServiceUrl,
    svcLabel, accountsOf, nextAccountLabel, accountTag
  };
