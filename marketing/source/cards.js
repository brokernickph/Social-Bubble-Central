'use strict';
// Every still image in the kit. Each entry: [folder/name, width, height, field colour, html]
const { CATALOG } = require('../../renderer/catalog.js');
const { LOGOS } = require('../../renderer/logos.js');

const C = { sky: '#7CCBF5', pink: '#FF9DB0', green: '#8BE3AE', amber: '#FFC94A', lav: '#CDB8FF', violet: '#5B21B6', ink: '#1B1030', white: '#FFFFFF' };

// A screenshot at a given on-canvas width. style places it.
const shot = (name, w, style = '') => `<img class="shot" src="shots/${name}.png" style="width:${w}px;${style}">`;
// Part of a screenshot: x,y,w,h in screenshot pixels, shown `out` px wide.
const SIZE = { panel: [1048, 1488], rail: [168, 1466], hbar: [1466, 168] };
const crop = (name, x, y, w, h, out, style = '', full = SIZE.panel) => {
  const k = out / w;
  return `<div class="crop" style="width:${out}px;height:${Math.round(h * k)}px;background:url(shots/${name}.png) ${-x * k}px ${-y * k}px/${full[0] * k}px auto;${style}"></div>`;
};
const brand = (style = '') => `<div class="brand" style="${style}"><img src="shots/icon.png">Social Bubble Central</div>`;
const by = (t) => CATALOG.find((c) => c.type === t);
const luma = (hex) => { const n = parseInt(hex.slice(1), 16); return (.299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255)) / 255; };
const bubble = (c, s) => `<span class="bub" style="width:${s}px;height:${s}px;background:${c.color};color:${luma(c.color) > .75 ? '#111' : '#fff'};font-size:${s * .42}px">${LOGOS[c.type] ? `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${LOGOS[c.type].path}"/></svg>` : c.name[0]}</span>`;

// ---- pictures drawn for the kit ----
const tabs = ['Inbox (3)', 'Chat', 'Messages', '(5) Messages', 'Direct', 'Web client', 'Channels', '(1) Inbox'];
const tabPile = `<div class="tabs">${tabs.map((t, i) => `<i style="left:${[0, 150, 40, 260, 10, 190, 70, 300][i]}px;top:${i * 58}px;transform:rotate(${[-5, 4, 2, -6, 7, -3, -8, 5][i]}deg)"><b></b>${t}<u>×</u></i>`).join('')}</div>`;
const doc = `<div class="doc"><b></b><i style="width:92%"></i><i style="width:84%"></i><i style="width:95%"></i><i style="width:60%"></i><em></em><i style="width:88%"></i><i style="width:93%"></i><i style="width:74%"></i></div>`;
const key = (...k) => `<span class="keys">${k.map((x) => `<kbd>${x}</kbd>`).join('<s>+</s>')}</span>`;

const guide = (n, title, text, pic, field) => `<div class="step"><div class="num">${n}</div><h2>${title}</h2><p>${text}</p></div>${pic}`;

module.exports = [
  // ---------------------------------------------------------------- page
  ['facebook-page/cover', 1640, 624, C.lav, `
    <h1 style="left:270px;top:92px;width:640px;font-size:92px">All your chats. One quiet bar.</h1>
    <p style="left:274px;top:318px;width:560px;font-size:32px">31 chat services on the edge of your Windows desktop.</p>
    ${shot('float', 296, 'left:1010px;top:22px')}
    ${shot('hbar', 1100, 'left:270px;bottom:6px')}`],
  ['facebook-page/profile-picture', 1080, 1080, C.lav, `<img src="shots/icon.png" style="position:absolute;left:150px;top:150px;width:780px">`],

  // ---------------------------------------------------------------- launch
  ['launch/launch-post', 1080, 1350, C.amber, `
    <h1 style="left:64px;top:64px;width:950px;font-size:128px">All your chats. One quiet bar.</h1>
    <p style="left:68px;top:420px;width:270px;font-size:35px"><b>31 chat services</b> on the edge of your Windows desktop.</p>
    <p style="left:68px;top:668px;width:270px;font-size:35px">Click to open. Click again to tuck it away.</p>
    ${brand('left:64px;bottom:64px;width:250px;flex-wrap:wrap')}
    ${shot('panel', 680, 'right:0;bottom:14px')}`],
  ['launch/link-preview', 1200, 630, C.sky, `
    <h1 style="left:56px;top:62px;width:600px;font-size:86px">All your chats. One quiet bar.</h1>
    <p style="left:60px;top:392px;width:520px;font-size:30px">31 chat services on the edge of your Windows desktop.</p>
    ${brand('left:56px;bottom:48px')}
    ${shot('panel', 540, 'right:0;top:34px')}`],
  ['launch/story', 1080, 1920, C.pink, `
    ${brand('left:72px;top:250px')}
    <h1 style="left:72px;top:356px;width:930px;font-size:132px">All your chats. One quiet bar.</h1>
    <p style="left:76px;top:676px;width:820px;font-size:42px">31 chat services on the edge of your Windows desktop.</p>
    ${shot('panel', 640, 'right:0;top:850px')}
    ${shot('head-mom', 150, 'left:110px;top:960px')}${shot('head-priya', 150, 'left:210px;top:1240px')}`],

  ['video/youtube-thumbnail', 1280, 720, C.amber, `
    <h1 style="left:52px;top:54px;width:700px;font-size:152px">All your chats. One bar.</h1>
    ${brand('left:56px;bottom:46px')}
    ${shot('panel', 560, 'right:0;top:30px')}`],

  // ---------------------------------------------------------------- showcase carousel
  ['showcase/1-one-bar', 1080, 1080, C.pink, `
    <h1 style="left:60px;top:60px;width:880px;font-size:118px">Stop hunting for the right tab.</h1>
    ${tabPile}
    ${shot('rail', 118, 'right:4px;top:24px')}`],
  ['showcase/2-services', 1080, 1080, C.sky, `
    <h1 style="left:60px;top:60px;width:940px;font-size:112px">31 chat services. One place.</h1>
    <div class="grid31">${CATALOG.map((c) => `<div>${bubble(c, 92)}${c.name.replace('Microsoft Teams', 'Teams (work)')}</div>`).join('')}<div><span class="bub" style="width:92px;height:92px;background:${C.ink};color:#fff;font-size:56px">+</span>Any chat website</div></div>`],
  ['showcase/3-pinned-chats', 1080, 1080, C.green, `
    <h1 style="left:60px;top:60px;width:680px;font-size:116px">Pin the people who matter.</h1>
    <p style="left:64px;top:730px;width:660px;font-size:36px">Your favourite chats get their own bubbles, right under their app. One click and you're in the conversation.</p>
    ${crop('rail', 0, 190, 168, 641, 283, 'right:0;top:0;box-shadow:none;background-color:transparent', SIZE.rail)}
    <div class="tag" style="right:310px;top:484px">Alex, one click away</div><div class="tag" style="right:310px;top:612px">Mom too</div>
    ${brand('left:60px;bottom:60px')}`],
  ['showcase/4-floating-chats', 1080, 1080, C.amber, `
    ${doc}
    <h1 style="left:60px;top:60px;width:900px;font-size:116px">Pop a chat out while you work.</h1>
    ${shot('float', 452, 'right:48px;bottom:36px')}${shot('head-priya', 116, 'left:380px;bottom:120px')}
    <p style="left:64px;top:352px;width:470px;font-size:34px">Drag a bubble onto your desktop. It floats on top until you close it.</p>`],
  ['showcase/5-two-accounts', 1080, 1080, C.lav, `
    <h1 style="left:60px;top:56px;width:960px;font-size:112px">Work and personal, side by side.</h1>
    <p style="left:64px;top:420px;width:380px;font-size:36px">Two WhatsApps, two Messengers, as many as you need. Each keeps its own login.</p>
    ${shot('accounts', 540, 'right:0;bottom:10px')}`],
  ['showcase/6-themes', 1080, 1080, C.white, `
    <h1 style="left:60px;top:56px;width:960px;font-size:112px">Seven themes. Or make your own.</h1>
    <div class="themes">${[['midnight', 'Midnight', C.violet], ['graphite', 'Graphite', '#B9BDC9'], ['ocean', 'Ocean', C.sky], ['sunset', 'Sunset', C.pink], ['forest', 'Forest', C.green], ['daylight', 'Daylight', C.lav], ['paper', 'Paper', C.amber]]
      .map(([t, n, bg]) => `<div style="background:${bg};color:${t === 'midnight' ? '#fff' : C.ink}">${crop('theme-' + t, 880, 0, 168, 960, 116)}<span>${n}</span></div>`).join('')}</div>`],
  ['showcase/7-your-bar', 1080, 1080, C.sky, `
    <h1 style="left:60px;top:60px;width:560px;font-size:104px">Big, small, clear or barely there.</h1>
    <p style="left:64px;top:590px;width:500px;font-size:34px">Choose the size, the spacing and what the bar shows. Put it on any edge of your screen.</p>
    ${shot('rail-min', 92, 'right:360px;top:40px')}${shot('rail-small', 88, 'right:246px;top:40px')}${shot('rail-clear', 104, 'right:118px;top:18px')}${shot('rail', 98, 'right:4px;top:40px')}
    ${shot('hbar', 700, 'left:22px;bottom:4px')}`],
  ['showcase/8-made-for-windows', 1080, 1080, C.violet, `
    <img src="shots/icon.png" style="position:absolute;left:44px;top:60px;width:400px">
    <h1 style="left:60px;top:500px;width:860px;font-size:136px;color:#fff">Social Bubble Central</h1>
    <p style="left:66px;top:820px;width:820px;font-size:42px;color:#fff">All your chats. One quiet bar.<br>For Windows 10 and 11.</p>
    ${shot('rail', 118, 'right:4px;top:24px')}`],

  // ---------------------------------------------------------------- guide 1: set-up
  ['guide-setup/0-cover', 1080, 1350, C.green, `
    <h1 style="left:64px;top:64px;width:930px;font-size:128px">Set it up in five steps</h1>
    <p style="left:68px;top:350px;width:290px;font-size:36px">From the setup file to your first chat in Social Bubble Central.</p>
    <p style="left:68px;bottom:56px;width:290px;font-size:32px"><b>Swipe, then save this post for later.</b></p>
    ${shot('panel', 680, 'right:0;bottom:14px')}`],
  ['guide-setup/1-install', 1080, 1350, C.white, guide(1, 'Run the setup file', `Double-click the file with <b>Setup</b> in its name. There is also a portable version that doesn't install.`, `
    <div class="files" style="left:64px;top:520px"><div class="on"><b>Social-Bubble-Central-<wbr>Setup-1.4.0.exe</b><span>Installs it properly and can update itself later. Pick this one.</span></div>
    <div><b>Social-Bubble-Central-<wbr>1.4.0-portable.exe</b><span>Runs without installing, for example from a USB drive.</span></div></div>
    <p style="left:68px;bottom:60px;font-size:32px">You need Windows 10 or 11, 64-bit.</p>`)],
  ['guide-setup/2-windows-warning', 1080, 1350, C.amber, guide(2, 'Get past the Windows warning', 'Windows may warn you the first time, because the app is new and isn\'t code-signed yet.', `
    <div class="order" style="left:64px;top:660px"><div><b>First</b>Click <mark>More info</mark></div><div><b>Then</b>Click <mark>Run anyway</mark></div></div>
    <p style="left:68px;bottom:60px;width:930px;font-size:32px">Only run a setup file you got directly from Social Bubble Central.</p>`)],
  ['guide-setup/3-add-chats', 1080, 1350, C.sky, guide(3, 'Add your chats', 'Press <b>+</b> on the bar and pick a service. Using it twice? Pick it again to add a second account.', shot('add', 610, 'right:0;bottom:12px') + `<p style="left:68px;bottom:60px;width:350px;font-size:32px">Search finds it faster: try "work" or "social".</p>`)],
  ['guide-setup/4-sign-in', 1080, 1350, C.pink, guide(4, 'Sign in once', 'Each service opens its own website, so you log in the way you already do.', `
    <div class="logins" style="left:64px;top:430px">
      <div>${bubble(by('whatsapp'), 96)}<span><b>WhatsApp</b>Scan the code with your phone</span></div>
      <div>${bubble(by('messenger'), 96)}${bubble(by('instagram'), 96)}${bubble(by('discord'), 96)}<span><b>Most services</b>Your usual email and password</span></div>
      <div>${bubble(by('googlemessages'), 96)}<span><b>Google Messages</b>Pair it with your Android phone</span></div>
    </div>` + crop('set-system', 58, 118, 750, 146, 952, 'left:64px;bottom:134px;border-radius:24px') + `<p style="left:68px;bottom:60px;width:930px;font-size:32px">You stay signed in after restarting your PC.</p>`)],
  ['guide-setup/5-pin', 1080, 1350, C.lav, guide(5, 'Pin your favourite chats', 'Open a conversation, then press the pin at the top. It gets its own bubble on the bar.', crop('panel', 0, 0, 1048, 880, 1000, 'right:0;top:400px;box-shadow:none') + `<div class="ring" style="right:442px;top:413px"></div><p style="left:68px;bottom:40px;font-size:32px">WhatsApp and Snapchat chats can't be pinned.</p>`)],
  ['guide-setup/6-shortcuts', 1080, 1350, C.violet, `
    <h1 style="left:64px;top:64px;width:950px;font-size:112px;color:#fff">Shortcuts worth keeping</h1>
    <div class="cheat" style="left:64px;top:370px">
      <div>${key('Ctrl', 'Shift', 'B')}<span>Show or hide the bar from anywhere</span></div>
      <div>${key('Esc')}<span>Tuck the open chat away</span></div>
      <div>${key('Ctrl', '−')}<span>Make a chat smaller. Ctrl + makes it bigger, Ctrl 0 resets it</span></div>
      <div><span class="do">Drag a bubble off the bar</span><span>Turns it into a floating chat</span></div>
      <div><span class="do">Right-click a bubble</span><span>Mute it, reload it, or add another account</span></div>
      <div><span class="do">Drag the dots on the bar</span><span>Moves the bar to another edge</span></div>
    </div>`],

  // ---------------------------------------------------------------- guide 2: make it yours
  ['guide-customize/0-cover', 1080, 1350, C.lav, `
    <h1 style="left:64px;top:64px;width:950px;font-size:128px">Make it look like yours</h1>
    <p style="left:68px;top:356px;width:900px;font-size:38px">Four settings that change how the whole app looks.</p>
    <div class="fan">${['daylight', 'sunset', 'ocean', 'forest', 'paper'].map((t, i) => `<img src="shots/theme-${t}.png" style="left:${-70 + i * 118}px;z-index:${9 - i}">`).join('')}</div>`],
  ['guide-customize/1-theme', 1080, 1350, C.green, guide(1, 'Pick a theme and a colour', 'Settings, then <b>Appearance</b>. "Match system" follows Windows light and dark mode.', crop('set-look', 48, 108, 770, 975, 700, 'left:190px;bottom:0;border-radius:28px 28px 0 0'))],
  ['guide-customize/2-corners', 1080, 1350, C.sky, guide(2, 'Set the corners and shape', 'Square, soft or extra round. Bubbles can be circles, rounded or square too.', crop('set-corners', 48, 108, 770, 572, 952, 'left:64px;bottom:130px;border-radius:28px'))],
  ['guide-customize/3-bar', 1080, 1350, C.amber, guide(3, 'Choose what the bar shows', 'Settings, then <b>Bar</b>. Change the bubble size, switch buttons off, or make the background clear.', crop('set-bar', 48, 108, 770, 1070, 640, 'left:64px;bottom:0;border-radius:28px 28px 0 0') + shot('rail-clear', 98, 'right:130px;bottom:-10px') )],
  ['guide-customize/4-edge', 1080, 1350, C.pink, guide(4, 'Move it to another edge', 'Settings, then <b>Dock</b>. Go horizontal for a bar along the top or bottom of your screen.', shot('hpanel', 800, 'left:140px;bottom:0') )],
];
module.exports.C = C;
