'use strict';
// node marketing/source/build.js [name-filter]   → writes the PNGs into marketing/
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const cards = require('./cards.js').filter((c) => !process.argv[2] || c[0].includes(process.argv[2]));
(async () => {
  const b = await chromium.launch();
  const one = async ([name, w, h, bg, html]) => {
    const file = path.join(__dirname, `.tmp-${name.replace(/\W/g, '_')}.html`);
    fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="style.css"><body style="width:${w}px;height:${h}px;background:${bg}">${html}`);
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto('file://' + file); await p.evaluate(() => document.fonts.ready);
    const out = path.join(__dirname, '..', name + '.png');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await p.screenshot({ path: out }); await p.close(); fs.unlinkSync(file);
  };
  for (let i = 0; i < cards.length; i += 5) await Promise.all(cards.slice(i, i + 5).map(one));
  await b.close(); console.log(cards.length, 'images');
})();
