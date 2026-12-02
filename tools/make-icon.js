'use strict';

// Builds every app icon from the SVG sources in build/icon-src/:
//   icon.svg        full "bubble cluster" (48px and up)
//   icon-small.svg  simplified: one satellite, bigger dots (24–32px)
//   icon-tiny.svg   simplest: no dots (16px)
//
// Outputs
//   build/icon.ico                 Windows app/installer icon (16–256px, right art per size)
//   build/icon-256.png, icon-512.png  previews (README, stores)
//   assets/icon-256.png            window icon at runtime
//   assets/tray*.png               tray icon (+ @2x), normal and with an unread badge
//
// Run with Electron (already a dev dependency), which rasterises the SVGs:
//   npm run icon

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { app, BrowserWindow } = require('electron');

// ---- CRC32 (for PNG chunks) ----
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePNG(rgba, w, h) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0; // 8-bit RGBA
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0; // filter: none
    rgba.copy(raw, y * stride + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function encodeICO(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(count, 4);
  let offset = 6 + count * 16;
  const entries = [];
  const datas = [];
  for (const im of images) {
    const e = Buffer.alloc(16);
    e[0] = im.size >= 256 ? 0 : im.size;   // 0 means 256
    e[1] = im.size >= 256 ? 0 : im.size;
    e[2] = 0; e[3] = 0;
    e.writeUInt16LE(1, 4);   // color planes
    e.writeUInt16LE(32, 6);  // bits per pixel
    e.writeUInt32LE(im.png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += im.png.length;
    entries.push(e); datas.push(im.png);
  }
  return Buffer.concat([header, ...entries, ...datas]);
}


const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'build', 'icon-src');
const svg = (name) => fs.readFileSync(path.join(SRC, name), 'utf8');

// Unread variant for the tray: a red dot with a white ring, bottom-right.
const withBadge = (s) => s.replace('</svg>',
  '<circle cx="204" cy="204" r="50" fill="#FF3B4E" stroke="#fff" stroke-width="16"/></svg>');

// Which drawing to use at each size (detail drops away as icons get smaller).
const artFor = (size) => (size <= 16 ? 'icon-tiny.svg' : size <= 32 ? 'icon-small.svg' : 'icon.svg');

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();

async function render(win, svgText, size) {
  const html = `<!doctype html><html><head><style>html,body{margin:0;background:transparent;overflow:hidden}</style></head>
    <body>${svgText.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`;
  win.setContentSize(size, size);
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 120));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: size, height: size });
  return img.resize({ width: size, height: size, quality: 'best' }).toPNG();
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false, frame: false, transparent: true, useContentSize: true, width: 256, height: 256,
    webPreferences: { offscreen: true }
  });
  const out = (rel, buf) => { fs.mkdirSync(path.dirname(path.join(ROOT, rel)), { recursive: true }); fs.writeFileSync(path.join(ROOT, rel), buf); };

  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = [];
  for (const size of sizes) images.push({ size, png: await render(win, svg(artFor(size)), size) });
  out('build/icon.ico', encodeICO(images));
  out('build/icon-256.png', images[images.length - 1].png);
  out('build/icon-512.png', await render(win, svg('icon.svg'), 512));
  out('assets/icon-256.png', images[images.length - 1].png);

  out('assets/tray.png', await render(win, svg('icon-tiny.svg'), 16));
  out('assets/tray@2x.png', await render(win, svg('icon-small.svg'), 32));
  out('assets/tray-unread.png', await render(win, withBadge(svg('icon-tiny.svg')), 16));
  out('assets/tray-unread@2x.png', await render(win, withBadge(svg('icon-small.svg')), 32));

  console.log(`Wrote build/icon.ico (${sizes.join(', ')}), build/icon-256/512.png, assets/icon-256.png and assets/tray*.png`);
  app.quit();
});
