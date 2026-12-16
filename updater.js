'use strict';

// Update check + one-click update from the latest GitHub release.
//
//  check()   asks GitHub for the latest release and compares versions
//  install() downloads the installer, verifies it (size + SHA-256 when GitHub
//            publishes one), starts it and quits so it can replace the app.
//
// Only the Setup .exe from this repository's releases is ever downloaded or run.
// Portable and developer copies can't replace themselves, so for those (and
// on other platforms) "update" opens the release page instead.

const { app, net, shell } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const REPO = 'brokernickph/Social-Bubble-Central';
const LATEST_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const DOWNLOAD_PREFIX = `https://github.com/${REPO}/releases/download/`;
const SETUP_RE = /^Social-Bubble-Central-Setup-\d+\.\d+\.\d+\.exe$/;

// "v1.10.2" vs "1.9.0" → 1 / 0 / -1
function compareVersions(a, b) {
  const pa = String(a).replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

// Can this copy replace itself with the installer?
function canSelfInstall() {
  return process.platform === 'win32' && app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR;
}

// Pick the installer asset from a release (and refuse anything unexpected).
function pickInstaller(release) {
  const asset = (release.assets || []).find((a) => SETUP_RE.test(a.name || ''));
  if (!asset) return null;
  const url = asset.browser_download_url || '';
  if (!url.startsWith(DOWNLOAD_PREFIX)) return null;
  const sha = /^sha256:([0-9a-f]{64})$/i.exec(asset.digest || '');
  return { name: asset.name, url, size: asset.size || 0, sha256: sha ? sha[1].toLowerCase() : null };
}

async function fetchLatest() {
  const res = await net.fetch(LATEST_API, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Social-Bubble-Central-updater' }
  });
  if (res.status === 404) return null;          // no releases yet
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return res.json();
}

// → { current, latest, available, notes, page, installer, canSelfInstall }
async function check(currentVersion = app.getVersion()) {
  const release = await fetchLatest();
  if (!release) return { current: currentVersion, latest: null, available: false, canSelfInstall: canSelfInstall() };
  const latest = String(release.tag_name || '').replace(/^v/i, '');
  return {
    current: currentVersion,
    latest,
    available: compareVersions(latest, currentVersion) > 0,
    notes: String(release.body || '').slice(0, 4000),
    page: release.html_url,
    installer: pickInstaller(release),
    canSelfInstall: canSelfInstall()
  };
}

// Download to a temp folder with progress callbacks; returns the file path.
async function download(installer, onProgress) {
  const dir = path.join(os.tmpdir(), 'Social-Bubble-Central-Update');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, installer.name);
  const res = await net.fetch(installer.url, { headers: { 'User-Agent': 'Social-Bubble-Central-updater' } });
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
  const total = Number(res.headers.get('content-length')) || installer.size || 0;
  const hash = crypto.createHash('sha256');
  const out = fs.createWriteStream(file);
  // A locked or full disk must fail the update, not crash the app.
  let writeError = null;
  out.on('error', (err) => { writeError = err; });
  let received = 0;
  let lastReport = 0;
  const reader = res.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      hash.update(chunk);
      received += chunk.length;
      if (writeError) break;
      if (!out.write(chunk)) {
        await new Promise((r) => { out.once('drain', r); out.once('error', r); });
      }
      if (onProgress && (Date.now() - lastReport > 150 || received === total)) {
        lastReport = Date.now();
        onProgress({ received, total });
      }
    }
  } finally {
    if (!writeError) await new Promise((r) => { out.once('error', r); out.end(r); });
    else out.destroy();
  }
  if (writeError) {
    try { reader.cancel(); } catch { /* already done */ }
    try { fs.rmSync(file, { force: true }); } catch { /* locked: leave it */ }
    throw new Error(`Couldn't save the update (${writeError.code || writeError.message}) — close any open installer and try again`);
  }
  if (installer.size && received !== installer.size) {
    fs.rmSync(file, { force: true });
    throw new Error('The download was incomplete — please try again');
  }
  const digest = hash.digest('hex');
  if (installer.sha256 && digest !== installer.sha256) {
    fs.rmSync(file, { force: true });
    throw new Error('The download didn’t match the release — it was not run');
  }
  if (onProgress) onProgress({ received, total: total || received });
  return file;
}

// Full update: download, verify, start the installer, quit.
async function install(info, { onProgress, beforeQuit } = {}) {
  if (!info || !info.available) return { ok: false, error: 'You already have the latest version' };
  if (!info.canSelfInstall || !info.installer) {
    if (info.page) shell.openExternal(info.page);
    return { ok: true, openedPage: true };
  }
  const file = await download(info.installer, onProgress);
  const child = spawn(file, [], { detached: true, stdio: 'ignore' });
  child.unref();
  if (beforeQuit) beforeQuit();
  setTimeout(() => app.quit(), 400);
  return { ok: true, started: true };
}

module.exports = { check, install, download, compareVersions, pickInstaller, canSelfInstall, REPO };
