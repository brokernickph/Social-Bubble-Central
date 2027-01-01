# Changelog

All notable changes to Social Bubble Central (originally "Bubbly"). Compared against the original release
(`0d68022`, "Initial commit: Social Bubble Central, an edge-docked floating messenger hub").

## [1.5.1] — 2027-01-01

- Fixed: LinkedIn's bubble didn't follow the bubble shape. Services without a
  built-in logo use the icon from their website, which brought its own little
  square or circle onto a grey bubble. These icons now fill the bubble, so circle,
  rounded and square work for LinkedIn, DingTalk and custom sites too. Slack,
  Teams and Google Voice sit on a white bubble instead of a grey one.
- Those icons are also drawn at the same size as the built-in logos.
- Fixed: pop-up messages were still squeezed into the bar while the panel was
  closed (meant to be fixed in 1.2.1).

## [1.5.0] — 2027-01-01

- **Uses less memory: unused chats go to sleep** (new Settings → Memory).
  Every chat is a full web page, and until now each one you added was opened at
  launch and kept running for good.
  - A chat you haven't opened for a while sleeps: its page is closed, which
    gives its memory back. Its bubble dims, and keeps its unread badge and login.
    Click it to wake it on the page it was on.
  - Choose when: after 10 minutes, 1 hour, 1 day (the default) or never.
  - Sleeping chats are checked for new messages every 15 minutes, one at a time.
    Something new shows a notification, updates the badge and wakes the chat.
  - **Keep awake** for any chat whose alerts you need straight away.
  - **Free up now** puts every chat you aren't using to sleep at once.
  - See how much memory the app and each chat are using.
  - Never put to sleep: the chat on screen, floating bubbles, a call or playing
    sound, a half-written message, or a chat with a pop-up window open.
- Chats left unused for that long aren't opened at launch either, so the app
  starts lighter.
- Fixed: Settings → Updates always said "A new version is available", even when
  there wasn't one.
- Fixed: the custom colour pickers showed for every theme, not just *Custom*.

## [1.4.0] — 2026-12-16

- **Customize the bar on the screen edge** (new Settings → Bar, also in the
  tray menu as *Customize bar…*):
  - **Bubble size**: Small, Medium, Large or XL. The bar grows or shrinks to fit.
  - **Spacing** between bubbles: Compact, Normal or Roomy.
  - **Background**: the usual pill, or Clear so the bubbles float on your desktop.
  - **Unread badges**: a number, a plain dot, or off (the tray icon and edge
    glow still count unreads).
  - **Show or hide** the drag handle, pinned chats, account letters, and the
    Add, Ghost and Settings buttons.
  - **When tucked away**: how much of the bar stays showing (Thin, Normal,
    Wide), and whether the edge glow shows.
  - **Centre it**: put the bar back in the middle of its edge.
  - **Reset bar** to the defaults.
- **Keep a service off the bar**: the new eye button in Settings → Services.
  It still loads, counts unreads and shows notifications; click its name in
  that list to open it.
- **Right-click an empty part of the bar** for quick options: Customize bar,
  Bigger/Smaller bubbles, Hide/Show pinned chats, Add a service, Settings.
- **Settings… in the tray menu**, so Settings is always reachable, even with
  the bar's own button hidden.
- **Fix: ordinary links no longer open in a sign-in window.** Any link whose
  address contained "auth", "sso" or "signin" (e.g. `/author/…`) opened in an
  always-on-top app window instead of your browser.
- **Fix: sign-in pop-up windows are locked down** like the chats that open
  them: links they open go to your browser, and they can only load web pages.
- **Fix: an update download that can't be saved** (for example, while an older
  installer is still open) now shows a message instead of closing the app.
- **Fix: the panel could snap shut right after opening** if it opened while
  the bar was still resizing.

## [1.3.0] — 2026-12-14

- **Stay signed in after restarting your PC.** Some sites, Messenger among them,
  sign you in with cookies that a browser deletes when it closes, so every
  restart meant logging in again. Those logins are now kept for 30 days at a
  time (renewed whenever the site refreshes them). Settings → System →
  *Keep me signed in after restarts* (on by default).
- **Logins are saved to disk reliably**: every minute, before sleep, when
  quitting, and when Windows shuts down or signs out. Before, closing the
  window only hid it, which also kept Windows from closing the app cleanly at
  shutdown, so a fresh login could be lost.
- **Custom theme.** Pick your own background, panel, text, accent and
  highlight colours (Settings → Appearance → Custom); the rest of the theme is
  worked out from them, with a warning if the text would be hard to read. It
  starts from the theme you were using.
- **Fonts.** Choose the font for Social Bubble Central itself from the fonts
  that come with Windows (Segoe UI, Bahnschrift, Calibri, Arial, Verdana,
  Tahoma, Trebuchet MS, Georgia, Cambria, Consolas, Comic Sans MS).
- **Text size** (85–130%) for menus, settings and headers.
- **Chat brightness** (50–110%) dims or brightens the chat pages themselves,
  handy at night since most chat sites don't follow your theme.
- *Reset appearance* also resets these, but keeps your custom colours for
  later.

## [1.2.1] — 2026-12-02

- **Click a floating bubble to open or close its chat.** The bubble icon now
  stays visible and where you put it, and clicking it toggles its chat window,
  which opens toward the middle of the screen (below a bubble near the top,
  above one near the bottom, left or right likewise) so it never runs off
  screen. Drag the icon anywhere; the chat then opens on the side with room.
- **Fix: floating bubbles couldn't be opened on Windows.** The icon used a
  window drag region, which on Windows takes the click, so clicking it did
  nothing. It now moves itself, and clicks reach it.
- **Dropping a bubble off the bar opens its chat** right there, instead of only
  the icon.
- Messages are no longer squeezed into the bar (one word per line) while the
  panel is closed.

## [1.2.0] — 2026-12-02

![New icon](build/icon-256.png)

- **TikTok and Threads added** (31 services in all), both under Social. TikTok
  opens its messages page; Threads opens threads.com (its direct messages may
  still need the phone app).
- **Pages fit the panel.** Instagram, LinkedIn and other desktop sites showed a
  sideways scrollbar in the narrow panel. Pages are now zoomed out
  automatically until they fit (not below 60%), and re-checked when the panel
  or a floating bubble changes size or the page navigates. Instagram and
  LinkedIn open their mobile layout by default; any service can switch with
  right-click → *Use mobile layout* / *Use desktop layout*. Ctrl +/− still sets
  your own zoom and Ctrl+0 returns to automatic. If a site still doesn't fit,
  a one-time tip suggests the mobile layout or a wider panel. Toggle in
  Settings → Dock → *Fit pages to the panel*.
- **Drag bubbles off the bar.** Drag any service or pinned-chat bubble off the
  rail and drop it on the desktop: it becomes a floating bubble (as a head)
  right where you let go. Dropping on the rail still reorders.
- **Update button.** Settings → Updates checks the latest GitHub release and,
  when it's newer, *Update to x.y.z* downloads the installer, verifies its size
  and SHA-256 against the release, opens it and closes the app so it can
  install. Checks automatically once a day (can be turned off); a red dot on the
  Settings button and a tray menu item show when an update is ready. Portable
  copies open the download page instead.
- **New app icon**: a chat bubble at the centre of a cluster of service
  bubbles. Used for the installer, the app and taskbar, the tray (with a red
  dot when you have unread messages) and the welcome screen. Small sizes use
  simplified drawings so the icon stays crisp at 16px.

## [1.1.0] — 2026-12-02

**Renamed to Social Bubble Central**, by brokernickph. Upgrading from a "Bubbly"
build keeps your logins and settings. The installer is now built automatically
on Windows for each release.

Store-ready screenshots and listing copy for this release are in
[docs/store](docs/store/STORE_LISTING.md).

![Rail before and after](docs/screenshots/0-rail-before-after.png)

### Added
- **Multiple accounts per service.** Add a second (third, …) account of any
  service from its right-click menu, from Settings → Services, or by picking the
  service again in *Add a service*. Each account keeps its own private login,
  has a name (*Work*, *Personal*…) shown on a badge on its bubble and in the
  panel title, and a switcher under the panel header moves between accounts
  with their unread counts. *Rename account* and *Sign out* (deletes only that
  account's saved login) are in the right-click menu. Self-hosted services are
  named after their server address.
- **17 more chat services (29 in all).** Google Messages, Google Voice,
  Bluesky Chat, VK Messenger, Zalo, WeChat, Microsoft Teams (work/school and
  personal), Zoom Team Chat, Webex, Element (Matrix), Wire and DingTalk, plus
  Mattermost, Rocket.Chat, Zulip and Mastodon, which ask for your own server's
  address. *Add a service* is now grouped (Messaging, Social, Work & teams,
  Your own server) with a search box. Webex and VK sign-in pop-ups now stay in
  Social Bubble Central so logins complete.
- **Themes.** Settings → Appearance offers seven themes — Midnight (the
  original look), Graphite, Ocean, Sunset, Forest, Daylight and Paper — plus
  *Match system*, which follows Windows light/dark. Floating bubbles and the
  tray icon follow the theme. Every theme is checked for readable text.
- **Customisable look.** Also under Appearance: an accent colour (eight choices
  or the theme's own), a *Corner roundness* slider from square to extra-round
  for panels, cards, buttons and the rail, a *Bubble shape* choice (circle,
  rounded, square) for service, chat and floating bubbles, *Background opacity*
  for how much of the desktop shows through, and *Reset appearance*.
- **Vertical or horizontal layout.** Settings → Dock → *Layout*: a vertical rail
  on the left/right edge (as before) or a horizontal bar along the top/bottom.
  Dragging snaps to the nearest edge for the chosen layout; the panel opens
  beside, above or below the bar and keeps the *Panel width* setting.
- **Real service logos.** Bubbles show each service's logo, bundled from Simple
  Icons (CC0), so they work offline. Slack, LinkedIn and custom services keep the
  downloaded favicon. Snapchat's yellow gets a dark glyph so it stays readable.
- **Pinned chats as their own bubbles.** Press 📌 in the panel header (or
  right-click a service → *Pin the chat that's open*) to pin the conversation
  you're in. It appears as a smaller bubble right after its service's logo
  bubble, with the chat's initials and a small service badge. Click it to open
  that conversation; right-click to rename, pop it out as a floating chat head,
  open in browser, or unpin. Pinned chats are also listed (and can be unpinned)
  in Settings → Services, and a floating chat head comes back after a restart.
  Not available for WhatsApp and Snapchat, which use one address for every chat.
  Unread counts stay per service: a floating chat head shows a dot rather than
  a number, since the count belongs to the whole service.
- **Floating bubbles come back after a restart.** Chats you popped out as floating
  bubbles reopen when Social Bubble Central launches, at the spot where you left them.
- **Clicking a chat's notification opens that chat.** Social Bubble Central slides out and shows
  the chat in the panel, or expands its floating bubble. (Notifications a site
  sends from a background service worker aren't covered.)
- **Configurable show/hide shortcut.** Settings → System → *Show / hide shortcut*:
  click, then press a new combination (`Esc` cancels). The tray menu, tooltip and
  in-app hints all follow the new shortcut. Combinations that would interfere with
  typing (e.g. `Shift+B` alone) aren't accepted.
- **Shortcut conflict warning.** If another app already owns the shortcut, Social Bubble Central
  says so (message on launch, warning in Settings, tray pop-up on Windows) instead
  of failing silently. Choosing a shortcut that's taken keeps your previous one.
- **Zoom is remembered per service**, and `Ctrl+0` resets to that service's
  default fit (e.g. Discord's 80%) instead of 100%.
- **Unit tests** (`npm test`) for unread-title parsing, the service catalog,
  zoom steps and shortcut recording.

### Fixed
- **Removing a service left its login on disk.** Removing now asks first and
  deletes that account's saved login data.
- **Horizontal bar squeezed when switching layout with the panel open.** The
  bar stayed as narrow as the panel and cut off bubbles; the window now widens
  to fit the bar.
- **Dragging could be undone on Linux.** Late window-move events from Social Bubble Central's
  own slide animation were mistaken for a drag, which could snap the rail back
  or make it creep. Social Bubble Central now recognises its own moves, and a real drag stops
  any slide in progress.
- **Rail clipped with 3+ services.** The collapsed rail stayed at its initial
  320px height, so with more than two services the rest were cut off. It now
  grows to fit every bubble.
- **Unread counts lost when a chat is popped out.** Floating bubbles now report
  their unread count back, so the rail badge and tray total stay correct.
- **Floating bubble head showed no badge when collapsed** until the count
  changed again; it now shows the current count right away.
- **Muting didn't update the total.** Muting or unmuting a service now updates
  the tray count and the red edge glow immediately.
- **`Ctrl +/−/0` didn't work while typing in a chat** (the keys went to the web
  page). They now work in the panel and in floating bubbles.
- **False unread badges.** Counts are read only from a `(n)` at the start or end
  of the page title, so titles like "Notes (2024) draft" no longer show a badge.
- **Removing a service left its floating bubble open**; it now closes too.
- **A chat closed from a floating bubble stopped tracking unreads** until you
  opened it again; it now resumes right away.
- **Broken-image icon in the panel header** when a service's icon can't load
  (e.g. offline); the header now just shows the name.

### Security
- Every chat view is forced into a sandboxed, context-isolated mode, can only
  load `http(s)` pages, and gets only Social Bubble Central's own minimal preload
  (`webview-preload.js`, which relays notification clicks and nothing else).
- The permission handler is installed once per login session instead of once
  per page.

### Screenshots

| | |
| --- | --- |
| ![31 chat services](docs/screenshots/14-services.png) | ![Multiple accounts](docs/screenshots/15-multiple-accounts.png) |
| ![Themes](docs/screenshots/11-themes.png) | ![Appearance settings](docs/screenshots/12-appearance-settings.png) |
| ![Corners and bubble shape](docs/screenshots/13-corners-and-shapes.png) | |
| ![Logos and pinned chats](docs/screenshots/1-overview.png) | ![Open a pinned chat](docs/screenshots/6-pinned-chat-open.png) |
| ![Pin a chat](docs/screenshots/7-pin-dialog.png) | ![Layout setting](docs/screenshots/10-layout-setting.png) |
| ![Horizontal bar](docs/screenshots/8-horizontal-bar.png) | ![Horizontal, panel open](docs/screenshots/9-horizontal-open.png) |
| ![Zoom inside a chat](docs/screenshots/2-zoom.png) | ![Shortcut recorder](docs/screenshots/3-shortcut-recorder.png) |
| ![Shortcut changed](docs/screenshots/4-shortcut-set.png) | ![Shortcut conflict warning](docs/screenshots/5-shortcut-conflict.png) |

Screenshots were taken on Linux with local demo chat pages standing in for the
real services. Screenshots 2–5 predate the bundled logos, so icons there show
as letters; Slack shows a letter everywhere because its favicon couldn't be
downloaded in the test environment.

## [1.0.0] — original release

Initial version: edge rail, floating chat-head bubbles, slide-away idle, ghost
mode, isolated persistent logins, unread badges, per-service mute, passkey
blocking, Windows installer and portable builds.
