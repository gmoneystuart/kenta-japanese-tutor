# Kenta: Japanese tutor

A personal Japanese tutor web app. You talk with 健太 (Kenta), a 24-year-old from Fukuoka, by voice, with Japanese subtitles; follow a 28-day lesson plan (Dec 8 to Jan 4); and review flashcards scheduled with FSRS, the algorithm Anki uses.

Everything runs in your browser. There is no server and no account: your Gemini API key and progress stay on your device.

## Features

- **Talk**: live voice conversation (Gemini Live), Japanese subtitles for both sides, tap a line for readings and a translation, "slower", "again" and "English" buttons. When you make a real mistake, Kenta explains it in English, has you repeat the correct sentence, then replays his line so you can try again. Each correction is saved as a flashcard.
- **Lessons**: one per plan day. Each has a grammar point, example sentences, a casual dialogue (Kenta and Yui) with audio for shadowing, 20 new words with emoji, pitch accent and mnemonics, and drills. "Add flashcards" creates the lesson's deck. "Practice by voice" starts a guided speaking lesson.
- **Cards**: FSRS scheduling with Again / Hard / Good / Easy, 20 new cards a day by default, native-sounding audio on every card, and keyboard shortcuts (space, 1 to 4).
- **Class decks**: ready-made decks such as Section 11 (colors, clothes, food, wearing verbs, sentences, shopping words). Add one from the Cards tab, study it with its own daily new-card limit, and remove it when you're done.
- **Known words**: import your JALUP / Anki deck so Kenta uses words you know and lessons skip them.
- **Fukuoka flavor**: Hakata-ben off, light (default) or strong.
- **Backup**: export on one device, import on another.

## Setup (about 5 minutes)

1. Get a free Gemini API key at https://aistudio.google.com/apikey.
2. Open the app, go to **Settings**, paste the key, tap **Save and check**.
3. Export your JALUP deck from Anki desktop: File → Export → "Notes in Plain Text (.txt)". In Settings → "Words you already know", choose that file and tap **Add words**.
4. Install it: on Android Chrome, menu → "Add to Home screen". On Windows (Chrome or Edge), the install icon in the address bar.

Use headphones when talking so Kenta doesn't hear himself.

## Costs and privacy

The Gemini free tier covers this app's normal use. On the free tier, Google may use your inputs to improve its products. If you outgrow the free limits, the paid tier costs roughly a few dollars a month at this usage.

## Files

- `index.html`, `styles.css`: the app shell
- `js/app.js`: screens (Today, Lessons, Talk, Cards, Settings)
- `js/live.js`, `js/mic-worklet.js`: Gemini Live voice session
- `js/prompts.js`: Kenta's persona, correction loop and lesson prompts
- `js/curriculum.js`: the Dec 8 to Jan 4 plan
- `js/srs.js`: FSRS flashcards (uses `vendor/ts-fsrs.mjs`, MIT license)
- `js/gemini.js`, `js/audio.js`: model discovery, lesson generation, text-to-speech with caching
- `js/db.js`: on-device storage (IndexedDB)
