<p align="center"><img src="build/icon-256.png" width="128" alt="Social Bubble Central icon"></p>

# Social Bubble Central

**[⬇ Download the latest Windows installer](https://github.com/brokernickph/Social-Bubble-Central/releases/latest)** · by [brokernickph](https://github.com/brokernickph) · MIT license


An edge-docked, always-on-top messenger hub for Windows. All your chats — Instagram DMs, Discord, WhatsApp, Telegram, Messenger and more — live in a quiet bubble rail on the edge of your screen.

## Features

![Logos and pinned chats](docs/screenshots/1-overview.png)

- **Edge rail** — a slim, always-on-top dock of service bubbles that hugs its content (no dead zone along the edge). Click a bubble to expand the chat panel; press `Esc` or click elsewhere to collapse it back.
- **Themes and appearance** — Settings → Appearance: seven themes (Midnight, Graphite, Ocean, Sunset, Forest, Daylight, Paper), *Match system* to follow Windows light/dark, or a **Custom** theme with your own background, panel, text, accent and highlight colours. Also: accent colour, **font** (Windows fonts), **text size**, **chat brightness** (dim chat pages at night), corner roundness, bubble shape and background opacity. Floating bubbles and the tray icon follow along; *Reset* restores the defaults. The chat sites keep their own look.
- **Stays signed in** — logins survive PC restarts, including sites like Messenger that normally sign you out when the browser closes (Settings → System → *Keep me signed in after restarts*).
- **31 chat services built in** — grouped and searchable in *Add a service*:
  - *Messaging:* WhatsApp, Messenger, Telegram, Discord, Steam Chat, Google Messages, Google Voice, Zalo, WeChat
  - *Social:* Instagram, TikTok, Threads, X Messages, Reddit Chat, LinkedIn, Snapchat, Bluesky Chat, VK Messenger
  - *Work & teams:* Slack, Google Chat, Microsoft Teams (work/school and personal), Zoom Team Chat, Webex, Element (Matrix), Wire, DingTalk
  - *Your own server:* Mattermost, Rocket.Chat, Zulip, Mastodon — Social Bubble Central asks for your server's address
  - Anything else with a web version can be added as a *Custom service*. Signal, Viber, LINE, KakaoTalk, Threema and iMessage have no web version to log into, so they can't be added; Skype has been shut down.
- **Multiple accounts per service** — right-click a bubble → *Add another account* (or pick the service again in *Add a service*). Each account has its own private login, a name like *Work* or *Personal*, and a small badge on its bubble; a switcher under the panel header jumps between them and shows each one's unread count. Right-click → *Rename account*, or *Sign out* to delete just that account's saved login. Removing an account also deletes its saved login.
- **Customize the bar** — Settings → Bar (or right-click an empty part of the bar): bubble size (Small to XL), spacing, a pill or clear background, unread badges as numbers, dots or off, which items show (drag handle, pinned chats, account letters, the Add/Ghost/Settings buttons), how much shows when tucked away and the edge glow, plus *Centre it* and *Reset*. Keep a service off the bar with its eye button in Settings → Services; it still counts unreads, and you open it from that list. Settings is always in the tray menu too.
- **Memory saver** — every chat is a full web page, so chats you haven't opened for a while go to sleep (after 10 minutes, 1 hour, 1 day or never — Settings → Memory). A sleeping chat's page is closed, its bubble dims, and it keeps its badge and login; click it to wake it where it was. Sleeping chats are checked for new messages every 15 minutes, so their alerts can be late: turn on *Keep awake* for the ones you need straight away, or whose site never shows an unread number. *Free up now* puts everything you aren't using to sleep. The chat on screen, floating bubbles, calls, half-written messages and chats with a pop-up open never sleep.
- **Vertical or horizontal** — Settings → Dock → Layout: a vertical rail on the left/right edge, or a horizontal bar along the top/bottom; the chat panel opens beside, above or below it.
- **Real service logos** — bubbles show each service's logo (bundled from [Simple Icons](https://simpleicons.org), CC0), so they look right even offline. Services Simple Icons doesn't carry (Slack, LinkedIn, custom sites) use the site's favicon, fitted to your bubble shape. Brand names and logos belong to their owners and are used only to identify each service.
- **Pinned chats** — open a conversation and press 📌 in the panel header: it gets its own bubble right after its service's logo bubble, showing the chat's initials with a small service badge. Click it to jump straight to that conversation, or right-click to rename, pop out as a floating chat head, or unpin. Works for services with a separate link per chat (Messenger, Instagram, Discord, Telegram, X, Slack, LinkedIn…); WhatsApp and Snapchat use one address for every chat, so their chats can't be pinned. Unread counts are per service, not per chat.
- **Movable** — drag the rail by its grip (or any gap between bubbles, or the panel header) and drop it anywhere; it snaps to the nearest screen edge, left or right, and remembers its vertical spot.
- **Drag bubbles off the bar** — drag any service or pinned-chat bubble off the rail and drop it on your desktop; its chat window opens right there as a floating bubble. Click the bubble icon to open or close its chat, wherever it sits; the chat opens toward the middle of the screen so it always fits. Drag the icon anywhere.
- **One-click updates** — Settings → Updates checks the latest GitHub release (also automatically once a day, which you can turn off). *Update* downloads the installer, verifies it against the release (size and SHA-256), opens it and closes the app so it can install; logins and settings stay. Portable copies open the download page instead.
- **Floating chat-head bubbles** — pop any chat out of the panel into a floating, always-on-top bubble you can drag anywhere and use independently (the ⧉ button in the panel header, or right-click a bubble → "Pop out as floating bubble"). It opens as a compact chat panel with its own header, and collapses to a 76px draggable head (Messenger-style) — click the head to reopen. It shares the same login session, shows an unread badge, and pulses when a new message arrives while collapsed. The rail bubble gets a cyan badge while it's floating; click it to bring the bubble forward, and closing the bubble returns the chat to the panel. Floating bubbles remember where you left them, come back when you relaunch Social Bubble Central, and their unread counts still show on the rail bubble and in the tray total.
- **Pages fit the panel** — wide desktop sites are zoomed out automatically until there's no sideways scrollbar (down to a readable 60%), re-checked when you resize the panel or a bubble. Ctrl +/− sets your own zoom, Ctrl+0 goes back to automatic; turn it off in Settings → Dock → *Fit pages to the panel*. Services whose desktop site is far too wide for a panel (Instagram, LinkedIn) open their **mobile layout**; right-click any bubble → *Use mobile/desktop layout* to switch.
- **Narrow-layout fixes** — desktop web apps like Discord assume a wide window, so Social Bubble Central injects per-service CSS + zoom (see `catalogTweaks` in [catalog.js](renderer/catalog.js)) to make them usable in a narrow panel/bubble. For Discord it hides the server-icon rail and member list and zooms to 0.8, so the message column actually has room. You can also widen the docked panel (Settings → Dock → Panel width, up to 960px).
- **Slide-away idle** — when you're not interacting, the whole rail slides into the screen edge leaving a sliver (thin, normal or wide — Settings → Bar) with a glow strip (violet, or red when there are unreads). Hover the sliver and it glides back out.
- **Ghost mode** — Social Bubble Central hides completely and slides back in when a new message arrives. Bring it back anytime with `Ctrl+Shift+B` or the tray icon. Toggle from the rail (ghost button), the tray menu, or Settings.
- **Real logins, kept private** — every service is the real web app in its own isolated, persistent session. Log in once; sessions survive restarts. Several accounts of the same service work too (see Multiple accounts).
- **Unread badges** — page titles and per-service DOM probes feed unread counts to bubble badges and the tray tooltip. New messages pulse the bubble and reveal the window in ghost mode.
- **Notifications** — services can fire native Windows notifications (grant permission inside each service). Clicking one brings Social Bubble Central out and opens that chat (or expands its floating bubble). Notifications a site sends from a service worker aren't covered.
- **Mute per service** — right-click a bubble → mute; muted services never pulse, reveal, or count toward the total.
- **Drag to reorder** bubbles; right-click for reload / open-in-browser / remove.
- **OAuth-friendly** — "Continue with Google/Facebook/Apple" popups open as proper windows so SSO logins complete in-app; all other external links open in your default browser.
- **No passkey nagging** — WebAuthn is neutralized in the chat webviews by default, so sites like Discord can't pop the Windows "Choose a passkey" dialog; you sign in with a password instead. Password/federated autofill still works. Turn it off in Settings → System if you actually want passkeys.

## Keyboard

| Shortcut | Action |
| --- | --- |
| `Ctrl+Shift+B` | Show / hide Social Bubble Central (global). Change it in Settings → System; if another app already owns it, Social Bubble Central warns you and keeps your previous shortcut. |
| `Esc` | Collapse the panel |
| `Ctrl` `+` / `-` / `0` | Zoom the active service (works while typing in a chat; remembered per service; `0` resets to the service's default fit) |

## Run (development)

```
npm install
npm start
```

## Tests

```
npm test
```

Unit tests (Node's built-in runner) cover unread-title parsing, the service catalog, zoom steps, shortcut recording, bar layout, themes, updates and the memory saver's rules.

## Install

Download **`Social-Bubble-Central-Setup-<version>.exe`** from the
[latest release](https://github.com/brokernickph/Social-Bubble-Central/releases/latest)
and run it. It lets you choose the install folder, creates Start-menu and desktop
shortcuts, and registers an uninstaller under "Apps & features". Prefer not to
install? Grab **`Social-Bubble-Central-<version>-portable.exe`** instead.

The builds aren't code-signed yet, so Windows SmartScreen may warn on first launch:
choose **More info → Run anyway**.

Upgrading from an older "Bubbly" build keeps your logins and settings. The old
"Bubbly" app is a separate program, so uninstall it from "Apps & features" once
you've switched.

## Build it yourself

```
npm install          # first time, pulls in electron-builder
npm run icon         # rebuild the icons from build/icon-src/*.svg (only if you change them)
npm run dist         # build the installer + portable exe into dist/
```

`npm run dist` produces, in `dist/`:

- **`Social-Bubble-Central-Setup-1.1.0.exe`** — the NSIS installer.
- **`Social-Bubble-Central-1.1.0-portable.exe`** — a single-file portable build.
- **`dist/win-unpacked/Social Bubble Central.exe`** — the raw unpacked app (handy for quick testing).

`npm run pack` builds just the unpacked `win-unpacked` folder (faster, no installer).
Build on Windows, or on Linux/macOS with Wine installed.

**Releases are built automatically:** pushing a version tag (e.g. `git tag v1.1.0 && git push origin v1.1.0`)
runs [`.github/workflows/release.yml`](.github/workflows/release.yml) on a Windows machine,
which runs the tests, builds the installer and portable exe, and attaches them to a
GitHub release using the notes in `docs/release-notes/<tag>.md`.

The icon is drawn in SVG in `build/icon-src/` (a full version for 48px and up, a
simpler one for 24–32px and the simplest for 16px). `npm run icon` turns those into
`build/icon.ico`, the previews and the tray icons in `assets/`. To ship without the
SmartScreen warning you'd add a code-signing certificate via electron-builder's
`win.certificateFile`.

## Included services

31 services — see *31 chat services built in* under Features — plus any custom URL.

## Structure

- `main.js` — window docking/resizing, tray, ghost reveal, settings store, OAuth popup routing
- `preload.js` — the small IPC bridge
- `renderer/app.js` — rail, panel, webviews, unread tracking, settings UI
- `renderer/catalog.js` — the service catalog (add new services here)
- `renderer/memory.js` — Settings → Memory: when a chat sleeps, how it's checked, and when it wakes
- `renderer/barlayout.js` — Settings → Bar: bubble sizes, spacing and what the bar shows

## Author & license

Made by [brokernickph](https://github.com/brokernickph). Released under the [MIT license](LICENSE).

Service names and logos belong to their owners and are used only to identify each
service; Social Bubble Central isn't affiliated with any of them. Logos come from
[Simple Icons](https://simpleicons.org) (CC0).
