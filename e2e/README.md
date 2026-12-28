# AXIS — end-to-end checks

86 checks in an installed Chrome, driven by [puppeteer-core](https://pptr.dev): routes and reloads, the 404 page, the old History and Settings addresses, the row of dials (swipe, arrow keys, only one left while it runs), a complete Timer session with a shifted clock (pause, reload, ending on time, break), Quick Start and ending early, thoughts, ambient sound (measured at the output: it follows the clock), immersive mode, theme, language and last choices kept after a reload, privacy (only `axis-*` keys), the landing (one task stands out at a time, no number runs, pause, reduced motion, preferences carried to the app, nothing written), a running session and the installed app going straight to Focus, the footer and its install action (iPhone steps, Android dialog, hidden during a session), the opening of the installed app, no horizontal scroll from 320 to 1920 px, accessible names, skip link and focus, the service worker, and a clean console and network.

[`serve.cjs`](serve.cjs) is a small local stand-in for Cloudflare Workers static assets. It serves the production build with the rules from [`public/_headers`](../public/_headers) (Content Security Policy included), compression and the app's not-found mode, so a local run tests the same thing as production.

```bash
# from the repository root
npm run build

# in this folder
npm install
npm run serve                     # serves dist/axis/browser at http://localhost:4330
node e2e.cjs http://localhost:4330  # in a second terminal
node e2e.cjs https://axis.romezvz.com
```

- Chrome is found in its default location on Windows, macOS and Linux. Set `CHROME_PATH` to use another browser, and `CHROME_ARGS` to pass flags separated by `|`.
- Expected result: `86/86 passed`.
- The suite is not part of CI because it needs a real browser and timing; run it before releasing a change.
