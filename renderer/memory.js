'use strict';

// Memory saver: rules for putting unused chats to sleep. Every chat is a full
// web page with its own process, so the only way to give its memory back is to
// close the page. A sleeping chat keeps its bubble, badge and login; its page is
// opened briefly now and then to look for new messages. Shared with main.js and tests.

const SLEEP_CHOICES = [10, 60, 1440, 0];      // minutes unused before a chat sleeps; 0 = never
const SLEEP_DEFAULT = 1440;

const MEM_TIMES = {
  tick: 30 * 1000,              // how often to look for chats to put to sleep / check
  checkEvery: 15 * 60 * 1000,   // a sleeping chat is checked for new messages this often
  settle: 25 * 1000,            // after a page has loaded, time for it to sync and show its count
  checkMax: 75 * 1000,          // give up on a check after this long
  firstCheck: 10 * 1000         // chats that start the day asleep: first check after launch
};

const normalizeSleep = (v) => (SLEEP_CHOICES.includes(v) ? v : SLEEP_DEFAULT);

// Has this chat been left alone long enough to sleep?
function isUnused({ now, usedAt, sleepAfter, keepAwake }) {
  const min = normalizeSleep(sleepAfter);
  if (!min || keepAwake || !Number.isFinite(usedAt)) return false;
  return now - usedAt >= min * 60 * 1000;
}

// The sleeping chat whose check is most overdue, or null.
function nextCheck(asleep, now) {
  let best = null;
  for (const [id, z] of asleep) {
    if (z.nextCheck <= now && (!best || z.nextCheck < asleep.get(best).nextCheck)) best = id;
  }
  return best;
}

// What to do after looking at a sleeping chat. "quiet" = the first look after
// launch, when whatever is unread isn't news.
function checkOutcome({ before, after, muted, quiet }) {
  const isNew = after > before && !quiet && !muted;
  return { count: after, alert: isNew, wake: isNew };
}

// Page to come back to when a chat wakes: where it was, if that's still the service itself.
function resumeUrl(current, home) {
  try {
    const c = new URL(current);
    if (c.protocol !== 'https:' && c.protocol !== 'http:') return null;
    return c.host === new URL(home).host ? c.href : null;
  } catch { return null; }
}

// Runs in the chat page: true while closing it would lose something (a message
// being written, or a live microphone / camera / screen share).
const BUSY_PROBE = `(() => { try {
  if ((window.__sbcStreams || []).some((s) => s.getTracks().some((t) => t.readyState === 'live'))) return true;
  return [...document.querySelectorAll('textarea, [contenteditable=""], [contenteditable="true"]')]
    .some((el) => el.getClientRects().length && (el.value !== undefined ? el.value : el.innerText || '').replace(/[\\u200b\\ufeff]/g, '').trim() !== '');
} catch (e) { return false; } })()`;

function formatMB(mb) {
  if (!(mb > 0)) return '0 MB';
  return mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}

if (typeof module !== 'undefined') module.exports = {
    SLEEP_CHOICES, SLEEP_DEFAULT, MEM_TIMES, normalizeSleep, isUnused, nextCheck, checkOutcome, resumeUrl, BUSY_PROBE, formatMB
  };
