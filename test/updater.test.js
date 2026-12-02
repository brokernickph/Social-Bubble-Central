'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { compareVersions, pickInstaller, REPO } = require('../updater.js');

test('compareVersions', () => {
  assert.equal(compareVersions('1.1.1', '1.1.0'), 1);
  assert.equal(compareVersions('v1.2.0', '1.10.0'), -1);
  assert.equal(compareVersions('1.10.0', '1.9.9'), 1);
  assert.equal(compareVersions('v2.0.0', 'v2.0.0'), 0);
  assert.equal(compareVersions('1.1', '1.1.0'), 0);
});

const asset = (name, extra = {}) => ({
  name,
  size: 100,
  browser_download_url: `https://github.com/${REPO}/releases/download/v1.2.0/${name}`,
  ...extra
});

test('pickInstaller takes only the Setup exe from this repository', () => {
  const r = pickInstaller({ assets: [asset('Social-Bubble-Central-1.2.0-portable.exe'),
    asset('Social-Bubble-Central-Setup-1.2.0.exe', { digest: 'sha256:' + 'ab'.repeat(32) })] });
  assert.equal(r.name, 'Social-Bubble-Central-Setup-1.2.0.exe');
  assert.equal(r.sha256, 'ab'.repeat(32));
  assert.equal(r.size, 100);
});

test('pickInstaller refuses anything unexpected', () => {
  assert.equal(pickInstaller({ assets: [] }), null);
  assert.equal(pickInstaller({ assets: [asset('evil.exe')] }), null);
  assert.equal(pickInstaller({ assets: [{ ...asset('Social-Bubble-Central-Setup-1.2.0.exe'),
    browser_download_url: 'https://example.com/Social-Bubble-Central-Setup-1.2.0.exe' }] }), null);
  const noDigest = pickInstaller({ assets: [asset('Social-Bubble-Central-Setup-1.2.0.exe')] });
  assert.equal(noDigest.sha256, null);   // size is still checked
});
