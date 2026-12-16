# AXIS

One thing at a time. A minimal focus web app and PWA: start working, stay with one thing and set distractions aside. Free, private and local-first: no account, no backend, every piece of data stays in the browser.

Project documentation (brief, decisions, Stitch references) lives outside this repository, in the NOX project folder.

## Features

- **Focus:** Quick Start (5 min, then keep going or finish), Timer (15/25/45/60/90 min) and Flow (counts up). Pause, resume, end early with confirmation.
- **Breaks:** 5/10/15 min after a session, skippable.
- **Immersive mode:** the same session without header, footer or navigation, fullscreen when available.
- **Quick thought / Captured thoughts:** park a thought without leaving the session; a Thoughts button with the open count is always visible (top bar in immersive mode). Mark done, delete, clear completed.
- **Ambient sounds:** generative music (Lofi, Calm), nature (rain, ocean, forest, fireplace) and noise (white, brown), all synthesized live with Web Audio: no audio files, no streaming, never the same loop twice. Volume, and a limiter so nothing clips.
- **End of a session:** a completion popup on any page (and in immersive mode) with the next step, the completion tone, and an optional system notification when AXIS is in the background. Settings can play the tone and send a test notification.
- **History:** total focused time, sessions, weekly chart, sessions by day, delete with confirmation.
- **Settings:** theme, language (English, Spanish, Catalan), focus defaults, completion sound, notifications, clear all data, an install card (a button where the browser supports it, instructions on iPhone and iPad, hidden once installed) and an about signature with credits.
- **PWA:** installable and works offline after the first visit.

## Stack

- Angular 22 standalone components with signals, zoneless, client-side only. Routing with lazy-loaded pages. `@angular/service-worker` for offline support.
- Tailwind CSS 3.4 ([tailwind.config.js](tailwind.config.js)) with the `forms` plugin.
- TypeScript in strict mode, with strict templates.
- Vitest unit tests, Prettier formatting, npm 11.
- Cloudflare Workers static assets for hosting ([wrangler.jsonc](wrangler.jsonc)); security headers in [public/_headers](public/_headers).

## Structure

- [src/styles.css](src/styles.css): **design tokens** and shared component classes. Colours are RGB channels in CSS variables, one set on `:root` (light) and one on `.dark`, mapped by Tailwind to semantic names (`bg-background`, `bg-surface`, `text-secondary`, `border-border`, `bg-primary`…). Component classes: `btn-*`, `card`, `field`, `switch`, `icon-button`, `focus-ring`, `.app-dialog`.
- [src/app/core/](src/app/core/)
  - `storage.ts`: `storedSignal`, a signal mirrored in `localStorage` (`axis-*` keys) and synced across tabs.
  - `i18n.ts` + `language.service.ts`: typed dictionaries for `en`, `es`, `ca`.
  - `theme.service.ts`, `preferences.service.ts`, `audio.service.ts`, `immersive.service.ts`, `install.service.ts`.
  - `notification.service.ts`: permission and system notifications (through the service worker registration when there is one, as Android requires).
  - `format.ts`: clock and duration formatting, date helpers.
  - `icon.ts`: inline Lucide icons. `title-strategy.ts`: translated tab titles, with the clock while a session runs.
- [src/app/ui/](src/app/ui/): shell (`site-header`, `bottom-nav`, `site-footer`), `dialog` (native `<dialog>`: bottom sheet on mobile, modal from 768 px) and `segmented` (radio group with arrow keys).
- [src/app/focus/](src/app/focus/)
  - `session.ts`: the pure session model (create, pause, resume, end, settle, away time). No Angular, fully unit-tested.
  - `focus-session.service.ts`: the current session, persistence, ticking and recording to history.
  - `focus-page.ts`: setup, running, complete and break views, plus immersive layout.
  - `completion-popup.ts`: the popup shown when a session runs out while AXIS is open (`FocusSessionService.finished`), mounted in the app shell.
- [src/app/ambient/synth/](src/app/ambient/synth/): the sound engine, free of Angular so it can be rendered offline.
  - `kit.ts`: voice lifecycle (fade in/out, stop everything) and helpers; `schedule()` composes ahead of the audio clock, so notes stay in time even when timers are throttled.
  - `buffers.ts`: generated noise, crackle, rain and reverb impulses, made on first use.
  - `music.ts`: Lofi (FM electric piano, bass, swung drums, vinyl, tape wobble) and Calm (pads, drone, chimes).
  - `nature.ts`: rain, ocean, forest with varied birdsong, fireplace, white and brown noise.
  - `index.ts`: menu groups and per-sound trims. Trims were set by rendering each sound offline and measuring RMS (−22 to −24 dBFS); re-measure after changing a sound.
- [src/app/thoughts/](src/app/thoughts/), [src/app/ambient/](src/app/ambient/), [src/app/history/](src/app/history/), [src/app/settings/](src/app/settings/): one folder per feature.

## How the timer stays reliable

- Time comes from timestamps (`accumulatedMs` plus `resumedAt`), never from counting ticks. The 250 ms interval only repaints, and only while a session is active.
- The session is saved on every change, so it survives reloads and closed tabs. A countdown that ran out while the app was closed is completed at its exact due time.
- Every tab shows the same session through the `storage` event. History entries are written by session id, so a session is never recorded twice.
- An open-ended session (Flow, Quick Start continued) that was hidden for 30 minutes or more asks whether to keep or remove the time away.
- A single timeout is also set for the exact end time: background tabs throttle repeating intervals, but a fresh timeout still fires close to time, so the chime and notification are not late. Phones suspend background pages, so there the notification can only arrive while AXIS is still running.
- Sessions shorter than 10 seconds are not recorded; short ones show as seconds (`45s`). Breaks are never recorded. History also shows the session in progress, linked to Focus.

## Conventions

- **Layout:** one responsive DOM. Below 768 px: header and a bottom navigation above the safe area. From 768 px: navigation in the header and a footer with today's summary.
- **Language menu:** "EN ⌄" menu button in the header, as in ROMEZVZ and PROOF ([language-menu.ts](src/app/ui/language-menu.ts)); Settings also offers the three languages.
- **Sharing:** Open Graph and Twitter card tags in `index.html`, image in `public/og-image.png` (1200 × 630). Production URL: https://axis.romezvz.com/ (https://axis.romezvz.workers.dev/ keeps working as a fallback).
- **Theme:** `dark` class on `<html>`. Preference `light`, `dark` or `system` (default) in `axis-theme`; an inline script in `index.html` applies it, and the language (`axis-lang`), before first paint.
- **Copy:** every UI string lives in [i18n.ts](src/app/core/i18n.ts); the `Dictionary` type makes a missing translation a build error. English is primary. Sentence case; title case only for navigation and mode names. The tagline stays in English in every language.
- **Icons:** `<svg [appIcon]="'target'" class="size-4"></svg>`. To add one, copy its inner markup from [lucide-static](https://www.npmjs.com/package/lucide-static) into `ICONS` in [icon.ts](src/app/core/icon.ts).
- **Fonts:** Inter variable (OFL), self-hosted in `public/fonts`. The app makes no third-party requests.
- **Colour use:** `muted` does not reach WCAG AA for small text; use `secondary`. Focus rings use `primary`.
- **Unknown addresses:** a 404 page of its own (`not-found/`, `noindex`) with a way back to Focus; Workers answer every path with the app (SPA mode).
- **Headers:** `public/_headers` is the same file in PROOF, AXIS and LORE: HSTS, CSP limited to the own origin, COOP and the other security headers. Enabling Cloudflare Web Analytics needs `static.cloudflareinsights.com` and `cloudflareinsights.com` added to the CSP.
- **Audio:** the AudioContext is created only when something is going to sound (a session starts, a sound is chosen), never at startup.
- **Accessibility:** one `h1` per view, skip link, `aria-current` navigation, 44 px touch targets on mobile, `role="timer"` and a polite live region for state changes, keyboard-operable radio groups, `prefers-reduced-motion` respected.

## Testing

1. `npm run lint && npm test && npm run build` must pass.
2. End-to-end: the Chrome suite (52 checks, with a shifted clock to complete real sessions) lives in the NOX project folder (`03_TECHNICAL/QA`). Run it against a local build or production.

## Commands

```bash
npm start          # dev server at http://localhost:4200
npm run start:lan  # same, reachable from a phone on the local network
npm run build      # production build in dist/axis/browser (with service worker)
npm test           # unit tests (Vitest), single run
npm run lint       # Prettier check + strict typecheck of app and specs
npm run format     # Prettier over src
npm run preview    # production build served locally by wrangler (http://localhost:8787)
npm run deploy     # manual deploy; a push to main already deploys through Workers Builds
```
