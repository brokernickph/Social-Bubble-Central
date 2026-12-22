'use strict';
// node marketing/source/build-video.js reel|youtube          → the finished MP4 (needs ffmpeg)
// node marketing/source/build-video.js reel 1,6.9 outdir     → still frames at those seconds
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const { chromium } = require('playwright');
const { CATALOG } = require('../../renderer/catalog.js');
const { LOGOS } = require('../../renderer/logos.js');
const which = process.argv[2], stills = process.argv[3], FPS = 30;
const V = { reel: { w: 1080, h: 1920, out: 'facebook-reel' }, youtube: { w: 1920, h: 1080, out: 'youtube-video' } }[which];
const luma = (h) => { const n = parseInt(h.slice(1), 16); return (.299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255)) / 255; };
const timing = { ...JSON.parse(fs.readFileSync(`${__dirname}/voice/${which}.json`)), version: require('../../package.json').version };
const bubbles = CATALOG.map((c) => `<span class="bub" style="width:SIZEpx;height:SIZEpx;font-size:FONTpx;background:${c.color};color:${luma(c.color) > .75 ? '#111' : '#fff'}">${LOGOS[c.type] ? `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${LOGOS[c.type].path}"/></svg>` : c.name[0]}</span>`);

// soft interface sounds, made here so there is nothing to license
function sounds(cues, seconds, file) {
  const sr = 48000, a = new Float32Array(Math.ceil(seconds * sr));
  const add = (t0, len, f) => { const s = Math.floor(t0 * sr); for (let i = 0; i < len * sr && s + i < a.length; i++) if (s + i >= 0) a[s + i] += f(i / sr); };
  const pop = (t, v = 1, k = 1) => add(t, .12, (x) => v * .16 * Math.sin(2 * Math.PI * (420 * k * x + 900 * k * x * x)) * Math.exp(-x * 38) * Math.min(1, x * 400));
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const [kind, t] of cues) {
    if (kind === 'click') { add(t, .03, (x) => .22 * rnd() * Math.exp(-x * 260)); add(t, .05, (x) => .12 * Math.sin(2 * Math.PI * 1700 * x) * Math.exp(-x * 160)); add(t + .07, .03, (x) => .1 * rnd() * Math.exp(-x * 300)); }
    if (kind === 'pop') pop(t);
    if (kind === 'pops') for (let k = 0; k < 31; k += 2) pop(t + .05 + k * .035, .45, 1 + k * .022);
    if (kind === 'whoosh') { let lp = 0; add(t, .5, (x) => { lp += (rnd() - lp) * (.03 + .1 * Math.sin(Math.PI * x / .5)); return .3 * lp * Math.sin(Math.PI * x / .5) ** 2; }); }
  }
  const b = Buffer.alloc(44 + a.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40);
  a.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2)); fs.writeFileSync(file, b);
}
(async () => {
  const browser = await chromium.launch(), shots = fs.readdirSync(`${__dirname}/shots`);
  const open = async () => {
    const p = await browser.newPage({ viewport: { width: V.w, height: V.h } }); p.on('pageerror', (e) => { console.error('page error:', e.message); process.exitCode = 1; });
    await p.route('**/video-data.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `const BUBBLES=${JSON.stringify(bubbles)},DATA=${JSON.stringify(timing)};` }));
    await p.goto(`file://${__dirname}/video.html`);
    await p.evaluate(async (names) => { await Promise.all(['800 40px Gabarito', '500 40px Figtree', '700 40px Gabarito', '750 40px Figtree', '600 40px Figtree'].map((f) => document.fonts.load(f))); window.keep = await Promise.all(names.map(async (n) => { const i = new Image(); i.src = 'shots/' + n; await i.decode(); return i; })); }, shots);
    return p;
  };
  if (stills) { const p = await open(); for (const t of stills.split(',')) { await p.evaluate((x) => render(x), +t); await p.screenshot({ path: `${process.argv[4]}/${which}-${(+t).toFixed(2).padStart(6, '0')}.png` }); } return browser.close(); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbc-')), total = Math.round(timing.duration * FPS); let next = 0, cues;
  await Promise.all([0, 1, 2, 3].map(async (k) => { const p = await open(); if (!k) cues = await p.evaluate(() => cues()); while (next < total) { const f = next++; await p.evaluate((x) => render(x), f / FPS); await p.screenshot({ path: `${dir}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 94 }); } }));
  await browser.close(); sounds(cues, timing.duration, `${dir}/fx.wav`);
  const out = path.join(__dirname, '..', 'video', V.out + '.mp4'); fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%05d.jpg`, '-i', `${__dirname}/voice/${which}.wav`, '-i', `${dir}/fx.wav`,
    '-filter_complex', '[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v];[1:a]aresample=48000[a];[a][2:a]amix=inputs=2:normalize=0,pan=stereo|c0=c0|c1=c0,loudnorm=I=-14:TP=-1.5:LRA=7,aresample=48000[m]',
    '-map', '[v]', '-map', '[m]', '-c:v', 'libx264', '-crf', '18', '-preset', 'fast', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true }); console.log(V.out, r.status === 0 ? `${total} frames ok` : 'FAILED'); if (r.status) process.exitCode = 1;
})();
