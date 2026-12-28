<p align="center">
  <a href="https://axis.romezvz.com"><img src="docs/cover.png" alt="axis. — three dials, 05:00, 25:00 and 15:00, with only the middle one standing out. One thing at a time." width="100%"></a>
</p>

<p align="center">
  <strong>One thing at a time.</strong><br>
  <a href="https://axis.romezvz.com">axis.romezvz.com</a>
</p>

AXIS is a minimal focus timer: start working, stay with one thing and set distractions aside. Generative ambient sound and a place to park stray thoughts, all on one screen. It is a free, installable web app and fully local-first: no account, no backend, every piece of data stays in your browser.

<p align="center">
  <img src="docs/screenshots/desktop.png" alt="AXIS focus screen on desktop with a 25 minute timer" width="600">
  <img src="docs/screenshots/mobile.png" alt="AXIS focus screen on a phone" width="173">
</p>

<p align="center">
  <img src="docs/screenshots/mobile-session.png" alt="A session in progress, with 15:31 left" width="200">
  <img src="docs/screenshots/mobile-ambient.png" alt="Ambient sounds: music, nature and noise" width="200">
  <img src="docs/screenshots/mobile-dark.png" alt="AXIS focus screen in the dark theme" width="200">
</p>

## Features

- **Three ways to focus:** Quick Start (5 minutes, then keep going or finish), Timer (15, 25 or 45 minutes) and Flow (counts up). Pause, resume, or end early with confirmation.
- **Breaks** of 5, 10 or 15 minutes after a session, always skippable.
- **Immersive mode:** the same session with nothing else on screen, full screen when available.
- **Quick thoughts:** park a thought without leaving the session and come back to it later. A draft survives closing the note, and a deletion can be undone.
- **Ambient sound,** synthesised live with the Web Audio API: generative music (Lofi, Calm), nature (rain, ocean, forest, fireplace) and noise (white, brown). No audio files, no streaming, never the same loop twice. The chosen sound (Lofi at first) starts and stops with the clock.
- **End of session:** a completion tone, the next step, and a system notification when AXIS is in the background (the browser asks for permission the first time you start).
- **Made for phones:** the screen stays awake while the clock runs, and the controls stay in reach with the phone held sideways.
- **No settings screen:** language (Spanish by default, English, Catalan) and theme (light by default) are in the header, and AXIS opens with the mode and length you used last.
- **PWA:** installable (from the footer on phones and tablets, with the steps on iPhone), and works offline after the first visit. The installed app opens with a two-second animation of its own (never with a session running); a tap skips it.

## Privacy

AXIS has no server-side code. The current session, your thoughts and your choices live in `localStorage` under `axis-*` keys and never leave your device. Past sessions are not logged. There are no cookies, no analytics and no third-party requests: the font and icons are self-hosted. The end-to-end suite checks it.

## How the timer stays reliable

- **Time comes from timestamps, not ticks.** Elapsed time is `accumulatedMs` plus the time since `resumedAt`. The 250 ms interval only repaints, and only while a session is active.
- **Sessions survive anything.** The session is saved on every change, so it outlives reloads and closed tabs. A countdown that ran out while the app was closed is completed at its exact due time.
- **Every tab agrees.** Tabs share the session through the `storage` event, so two tabs always show the same one.
- **On time in the background.** Background tabs throttle repeating intervals, so a single timeout is also set for the exact end time; the chime and notification are not late.
- **Honest time away.** An open-ended session that stayed hidden for 30 minutes or more asks whether to keep or remove the time away.
- **The session model is pure.** [`session.ts`](src/app/focus/session.ts) has no Angular in it and is fully unit-tested.

The sound engine ([`src/app/ambient/synth/`](src/app/ambient/synth/)) is also free of Angular. It schedules notes ahead of the audio clock so they stay in time when timers are throttled, and each sound was level-matched by rendering it offline and measuring its RMS.

## The landing

`/` is a quiet home page: a task is typed and the dial with its time stands out while the others wait in grey. No number runs; the app starts at `/focus`. [`main.ts`](src/main.ts) picks one by path. The landing has its own small chunk and runs without the router or the session service, so it cannot start, finish or record anything. The installed app, and any browser with a session running or paused, goes straight to Focus.

Every dial is an hour with its minutes drawn over it: a line, ticks, an arc or blocks. The dial in the middle is the pause button. With `prefers-reduced-motion` the row rests at its first task.

## Stack

- [Angular 22](https://angular.dev): standalone components, signals, zoneless, client-side only, lazy-loaded routes, `@angular/service-worker`.
- TypeScript in strict mode with strict templates.
- [Tailwind CSS 3.4](https://tailwindcss.com) with design tokens as CSS variables for the light and dark themes.
- Web Audio API, Notifications API, the native `<dialog>` element.
- [Vitest](https://vitest.dev) unit tests, [Prettier](https://prettier.io), and a [Puppeteer](https://pptr.dev) end-to-end suite.
- Hosted as static assets on [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/).

## Getting started

Requirements: Node.js 24 (see [`.nvmrc`](.nvmrc)) and npm 11.

```bash
git clone https://github.com/romezvz/axis.git
cd axis
npm ci
npm start          # http://localhost:4200
```

## Commands

```bash
npm start          # dev server at http://localhost:4200
npm run start:lan  # same, reachable from a phone on your network
npm run build      # production build in dist/axis/browser (with service worker)
npm test           # unit tests, single run
npm run lint       # Prettier check + strict type check of app and specs
npm run format     # format src with Prettier
npm run preview    # production build served by Wrangler at http://localhost:8787
```

## Project structure

```text
src/
├── styles.css            # design tokens (light and dark) and shared component classes
└── app/
    ├── core/             # storage-backed signals, i18n, theme, audio, notifications, install, formatting
    ├── focus/            # session model, session service, focus page, completion popup
    ├── ambient/synth/    # Web Audio sound engine (music, nature, noise)
    ├── landing/          # home page at /, with its row of tasks
    ├── thoughts/
    └── ui/               # header, footer, language and theme, dialog, segmented control
public/_headers           # security and caching headers for Cloudflare
e2e/                      # end-to-end suite (Puppeteer + installed Chrome)
```

## Quality

- **CI:** every push and pull request runs the Prettier check, the strict type check, the unit tests and a production build ([workflow](.github/workflows/ci.yml)).
- **End-to-end:** 80 checks in a real Chrome, including the landing, complete timer sessions with a shifted clock, reloads mid-session, breaks, thoughts, ambient sound, immersive mode, the install action, the opening of the installed app, privacy, layouts from 320 to 1920 px, accessible names and focus. See [`e2e/`](e2e/).
- **Accessibility:** one `h1` per view, skip link, 44 px touch targets, `role="timer"` with a polite live region, keyboard-operable radio groups, and `prefers-reduced-motion` respected.
- **Security:** a strict Content Security Policy limited to the app's own origin, HSTS, COOP and the usual hardening headers in [`public/_headers`](public/_headers). No runtime dependencies beyond Angular.
- **Dependencies:** Dependabot opens grouped monthly updates.

## Deployment

The app is a static build. Production runs on Cloudflare Workers static assets ([`wrangler.jsonc`](wrangler.jsonc)) with single-page-app fallback, and deploys on every push to `main` through Workers Builds. To deploy your own copy, change the Worker `name` and remove the `routes` block in `wrangler.jsonc`.

## Contributing

Issues and suggestions are welcome. Pull requests are not being accepted for now. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

The code is released under the [MIT License](LICENSE). The AXIS name, logo, wordmark and icons are not covered by it: see [BRAND.md](BRAND.md). The bundled font and icons keep their own licences, listed in [public/licenses.txt](public/licenses.txt).

---

<p align="center"><sub>Built by <a href="https://romezvz.com">ROMEZVZ</a> · part of a small family of free, private apps with <a href="https://github.com/romezvz/proof">PROOF</a> and <a href="https://github.com/romezvz/lore">LORE</a>.</sub></p>
