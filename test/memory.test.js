'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSleep, isUnused, nextCheck, checkOutcome, resumeUrl, formatMB, BUSY_PROBE, SLEEP_DEFAULT } = require('../renderer/memory.js');

const MIN = 60 * 1000;

test('only the offered sleep delays are accepted', () => {
  for (const v of [10, 60, 1440, 0]) assert.equal(normalizeSleep(v), v);
  for (const v of [undefined, null, '60', 5, -1, NaN]) assert.equal(normalizeSleep(v), SLEEP_DEFAULT);
});

test('a chat sleeps once unused long enough, unless kept awake or the saver is off', () => {
  const now = 1e12;
  assert.equal(isUnused({ now, usedAt: now - 9 * MIN, sleepAfter: 10 }), false);
  assert.equal(isUnused({ now, usedAt: now - 10 * MIN, sleepAfter: 10 }), true);
  assert.equal(isUnused({ now, usedAt: now - 10 * MIN, sleepAfter: 10, keepAwake: true }), false);
  assert.equal(isUnused({ now, usedAt: 0, sleepAfter: 0 }), false);
  assert.equal(isUnused({ now, usedAt: undefined, sleepAfter: 10 }), false);   // never seen: don't guess
});

test('the most overdue sleeping chat is checked first', () => {
  const asleep = new Map([['a', { nextCheck: 50 }], ['b', { nextCheck: 20 }], ['c', { nextCheck: 900 }]]);
  assert.equal(nextCheck(asleep, 100), 'b');
  assert.equal(nextCheck(asleep, 10), null);
  assert.equal(nextCheck(new Map(), 10), null);
});

test('a check alerts only for something new, and never for muted chats or the first look', () => {
  assert.deepEqual(checkOutcome({ before: 1, after: 3, muted: false, quiet: false }), { count: 3, alert: true, wake: true });
  assert.equal(checkOutcome({ before: 3, after: 3, muted: false, quiet: false }).alert, false);
  assert.deepEqual(checkOutcome({ before: 3, after: 0, muted: false, quiet: false }), { count: 0, alert: false, wake: false });   // read on the phone
  assert.deepEqual(checkOutcome({ before: 0, after: 2, muted: true, quiet: false }), { count: 2, alert: false, wake: false });
  assert.deepEqual(checkOutcome({ before: 0, after: 2, muted: false, quiet: true }), { count: 2, alert: false, wake: false });
});

test('a chat wakes where it was, but only on its own site', () => {
  const home = 'https://www.messenger.com/';
  assert.equal(resumeUrl('https://www.messenger.com/t/123', home), 'https://www.messenger.com/t/123');
  assert.equal(resumeUrl('https://accounts.example.com/login', home), null);
  assert.equal(resumeUrl('about:blank', home), null);
  assert.equal(resumeUrl('', home), null);
});

test('memory is shown in MB, then GB', () => {
  assert.equal(formatMB(0), '0 MB');
  assert.equal(formatMB(214.4), '214 MB');
  assert.equal(formatMB(1536), '1.5 GB');
});

test('the busy check spots a half-written message and a live call', () => {
  const run = (els, streams) => new Function('window', 'document', `return ${BUSY_PROBE}`)(
    { __sbcStreams: streams }, { querySelectorAll: () => els });
  const box = (o, shown = true) => ({ getClientRects: () => (shown ? [1] : []), ...o });
  assert.equal(run([box({ value: '' }), box({ innerText: '\ufeff\n' })]), false);
  assert.equal(run([box({ innerText: 'on my w' })]), true);
  assert.equal(run([box({ value: 'on my w' })]), true);
  assert.equal(run([box({ value: 'hidden field' }, false)]), false);
  const stream = (readyState) => ({ getTracks: () => [{ readyState }] });
  assert.equal(run([], [stream('ended')]), false);
  assert.equal(run([], [stream('ended'), stream('live')]), true);
});
