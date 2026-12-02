'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CATALOG, CATALOG_GROUPS, catalogByType, catalogTweaks, nextZoom, titleUnread, serverServiceUrl } = require('../renderer/catalog.js');

test('titleUnread reads leading and trailing counts', () => {
  assert.equal(titleUnread('(3) Discord'), 3);
  assert.equal(titleUnread('  (12) WhatsApp'), 12);
  assert.equal(titleUnread('(99+) Messenger'), 99);
  assert.equal(titleUnread('Inbox (5)'), 5);
});

test('titleUnread ignores numbers that are not counts', () => {
  assert.equal(titleUnread('Discord'), 0);
  assert.equal(titleUnread('Notes (2024) draft'), 0);
  assert.equal(titleUnread('Archive (2024)'), 0);
  assert.equal(titleUnread(''), 0);
  assert.equal(titleUnread(undefined), 0);
});

test('catalog entries are well-formed and unique', () => {
  const types = new Set();
  const groups = new Set(CATALOG_GROUPS.map((g) => g.id));
  for (const c of CATALOG) {
    assert.ok(c.type && c.name && c.color, `incomplete entry ${c.type}`);
    assert.ok(groups.has(c.group), `${c.type} has no known group`);
    if (c.server) {
      assert.ok(!c.url, `${c.type}: self-hosted entries take their address from the user`);
      assert.match(c.server.placeholder, /^https:\/\//);
      assert.match(c.server.path, /^\//);
    } else {
      assert.match(c.url, /^https:\/\//, c.type);
      assert.ok(c.domain, `${c.type} needs a domain for its icon`);
    }
    assert.ok(!types.has(c.type), `duplicate type ${c.type}`);
    types.add(c.type);
  }
  assert.equal(catalogByType('discord').name, 'Discord');
  assert.equal(catalogByType('nope'), null);
});

test('catalogTweaks falls back to no tweaks', () => {
  assert.deepEqual(catalogTweaks('custom'), { css: '', zoom: 1 });
  assert.equal(catalogTweaks('discord').zoom, 0.8);
});

test('nextZoom steps, clamps and resets to the service default', () => {
  assert.equal(nextZoom(1, '=', 'custom'), 1.1);
  assert.equal(nextZoom(1, '+', 'custom'), 1.1);
  assert.equal(nextZoom(1, '-', 'custom'), 0.9);
  assert.equal(nextZoom(0.3, '-', 'custom'), 0.3);
  assert.equal(nextZoom(3, '=', 'custom'), 3);
  assert.equal(nextZoom(1.7, '0', 'discord'), 0.8);
  assert.equal(nextZoom(1.7, '0', 'custom'), 1);
});

const { chatNameFromTitle, isPinnableChatUrl } = require('../renderer/catalog.js');

test('chatNameFromTitle strips counts and the service name', () => {
  assert.equal(chatNameFromTitle('(2) Sam | Messenger', ['Messenger']), 'Sam');
  assert.equal(chatNameFromTitle('Priya - Telegram', ['Telegram']), 'Priya');
  assert.equal(chatNameFromTitle('Discord | #general | Gaming crew', ['Discord']), '#general');
  assert.equal(chatNameFromTitle('Messenger', ['Messenger']), '');
  assert.equal(chatNameFromTitle('', ['X']), '');
});

test('isPinnableChatUrl only accepts a page other than the start page', () => {
  const svc = { url: 'https://www.messenger.com/' };
  assert.ok(isPinnableChatUrl('https://www.messenger.com/t/12345', svc));
  assert.ok(isPinnableChatUrl('https://web.telegram.org/a/#-100123', { url: 'https://web.telegram.org/a/' }));
  assert.ok(!isPinnableChatUrl('https://www.messenger.com/', svc));
  assert.ok(!isPinnableChatUrl('https://www.messenger.com', svc));
  assert.ok(!isPinnableChatUrl('about:blank', svc));
  assert.ok(!isPinnableChatUrl('not a url', svc));
});

test('services that use one address for every chat are marked', () => {
  assert.ok(catalogByType('whatsapp').noChatLinks);
  assert.ok(catalogByType('snapchat').noChatLinks);
  assert.ok(!catalogByType('messenger').noChatLinks);
});

test('serverServiceUrl builds the address for self-hosted services', () => {
  const rc = catalogByType('rocketchat');
  assert.equal(serverServiceUrl('chat.acme.com', rc), 'https://chat.acme.com/home');
  assert.equal(serverServiceUrl('https://chat.acme.com/some/page?x=1', rc), 'https://chat.acme.com/home');
  assert.equal(serverServiceUrl('http://10.0.0.5.nip.io:8065', catalogByType('mattermost')), 'http://10.0.0.5.nip.io:8065/');
  assert.equal(serverServiceUrl('mastodon.social', catalogByType('mastodon')), 'https://mastodon.social/conversations');
  assert.equal(serverServiceUrl('localhost', rc), null);
  assert.equal(serverServiceUrl('', rc), null);
  assert.equal(serverServiceUrl('javascript:alert(1)', rc), null);
});

test('the catalog covers the major web chat services', () => {
  for (const t of ['whatsapp', 'messenger', 'instagram', 'telegram', 'discord', 'slack', 'teams', 'googlemessages',
    'googlechat', 'bluesky', 'zoom', 'webex', 'element', 'mattermost', 'tiktok']) {
    assert.ok(catalogByType(t), t);
  }
});

const { svcLabel, accountsOf, nextAccountLabel, accountTag } = require('../renderer/catalog.js');

test('account labels and grouping', () => {
  const s = [
    { id: 'a', type: 'whatsapp', name: 'WhatsApp' },
    { id: 'b', type: 'whatsapp', name: 'WhatsApp', account: 'Work' },
    { id: 'c', type: 'telegram', name: 'Telegram' },
    { id: 'd', type: 'custom', name: 'Forum' },
    { id: 'e', type: 'custom', name: 'Wiki' }
  ];
  assert.equal(svcLabel(s[0]), 'WhatsApp');
  assert.equal(svcLabel(s[1]), 'WhatsApp · Work');
  assert.deepEqual(accountsOf(s, s[0]).map((x) => x.id), ['a', 'b']);
  assert.deepEqual(accountsOf(s, s[3]).map((x) => x.id), ['d']);   // custom sites don't group
  assert.equal(nextAccountLabel(s, 'whatsapp'), 'Account 2');
  assert.equal(nextAccountLabel([...s, { type: 'whatsapp', account: 'Account 2' }], 'whatsapp'), 'Account 3');
});

test('accountTag makes a short bubble badge', () => {
  assert.equal(accountTag('Work'), 'W');
  assert.equal(accountTag('personal'), 'P');
  assert.equal(accountTag('Account 2'), '2');
  assert.equal(accountTag('Account 12'), '12');
  assert.equal(accountTag('#ops'), 'O');
  assert.equal(accountTag(''), '');
});

const { fitZoom, serviceLayout, mobileUserAgent, FIT_MIN_ZOOM } = require('../renderer/catalog.js');

test('fitZoom zooms out just enough, never below the readable minimum', () => {
  assert.equal(fitZoom(430, 440, 1, 1), null);              // already fits
  assert.equal(fitZoom(700, 440, 1, 1), 0.62);              // 440 / 700
  assert.equal(fitZoom(1128, 440, 1, 1), FIT_MIN_ZOOM);     // would need 0.39 -> clamp
  assert.equal(fitZoom(500, 550, 0.8, 0.8), null);          // Discord at its 0.8 base, fits
  assert.equal(fitZoom(600, 550, 0.8, 0.8), 0.73);          // 440 device px / 600
  assert.equal(fitZoom(0, 440, 1, 1), null);
});

test('mobile layout defaults and overrides', () => {
  assert.equal(serviceLayout({ type: 'instagram' }), 'mobile');
  assert.equal(serviceLayout({ type: 'linkedin' }), 'mobile');
  assert.equal(serviceLayout({ type: 'whatsapp' }), 'desktop');
  assert.equal(serviceLayout({ type: 'instagram', layout: 'desktop' }), 'desktop');
  assert.equal(serviceLayout({ type: 'slack', layout: 'mobile' }), 'mobile');
  assert.match(mobileUserAgent('131.0.6778.85'), /Android .* Chrome\/131\.0\.0\.0 Mobile Safari/);
});
