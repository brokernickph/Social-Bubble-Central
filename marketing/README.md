# Marketing kit

Everything here is generated, so it can be rebuilt after the app changes. The finished files live in Google Drive.

- `source/cards.js` holds every still image. `node marketing/source/build.js [name]` rebuilds them.
- `source/video.js` holds both videos. `node marketing/source/build-video.js reel` or `youtube` rebuilds them (needs ffmpeg).
- `source/voice/` holds the scripts, the narration and its timing. `prepare.py` turns a new recording into a timed track and captions.
- **Narrator:** VoiceStudio Lite, voice `default`, whole script in one take. Don't use the saved "designed" voice: it is only a description, so the speaker changes between paragraphs.
- `guide/index.html` is the showcase and guide page. `posts.html` has the post text.
- `source/shots/` holds screenshots of the real app at 1.4.0. The conversations in them are made up.

House rules: no price and no download link anywhere in the kit. Say only what the app does today.
