// AXIS end-to-end checks in installed Chrome. Usage: node e2e.cjs [baseUrl]. Env: CHROME_PATH, CHROME_ARGS (separated by |)
// Time is shifted with a patched Date.now (window.__shift, ms), so a 15-minute session can be completed in seconds.
const puppeteer = require('puppeteer-core');

const BASE = process.argv[2] || 'http://localhost:4330';
const ORIGIN = new URL(BASE).origin;
const ROUTES = ['/focus', '/history', '/settings'];
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Installed Chrome per platform; override with CHROME_PATH. */
function defaultChrome() {
  if (process.platform === 'win32') return 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  if (process.platform === 'darwin') return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  return '/usr/bin/google-chrome';
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || defaultChrome(),
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split('|') : [])],
  });
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.evaluateOnNewDocument(() => {
    const realNow = Date.now.bind(Date);
    window.__shift = Number(sessionStorage.getItem('__shift') || 0);
    Date.now = () => realNow() + window.__shift;
  });
  const errors = [];
  const foreign = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(ORIGIN) && !/^(data|blob):/.test(url)) foreign.push(url);
  });
  const go = async (p) => {
    const res = await page.goto(BASE + p, { waitUntil: 'networkidle0' });
    await sleep(300);
    return res;
  };
  const text = (sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());
  const path = () => page.evaluate(() => location.pathname);
  const clickText = (sel, re) =>
    page.evaluate(
      (sel, src) => {
        const el = [...document.querySelectorAll(sel)].find((e) => new RegExp(src).test(e.textContent) && e.offsetParent !== null);
        if (!el) throw new Error('not found: ' + src);
        el.click();
      },
      sel,
      re.source,
    );
  const shift = async (ms) => {
    await page.evaluate((ms) => {
      window.__shift += ms;
      sessionStorage.setItem('__shift', String(window.__shift));
    }, ms);
    await sleep(700);
  };
  const timer = () => text('[role="timer"]');
  const openDialog = () => page.$$eval('dialog', (d) => d.filter((x) => x.open).length);

  await page.setViewport({ width: 390, height: 844 });

  // 1. Routes: direct load, refresh, one h1, titles
  for (const r of ROUTES) {
    const res = await go(r);
    await page.reload({ waitUntil: 'networkidle0' });
    const h1 = await page.$$eval('h1', (h) => h.length);
    check(`direct load + refresh ${r}`, res.status() === 200 && (await path()) === r && h1 === 1, `h1=${h1}`);
  }
  await go('/nope');
  check('unknown route shows the 404 page', (await path()) === '/nope' && (await text('h1')) === 'Page not found' && (await page.title()) === 'Page not found — AXIS');
  check('404 asks not to be indexed', (await page.$('meta[name="robots"][content="noindex"]')) !== null);
  await clickText('a', /Back to Focus/);
  await sleep(300);
  check('404 leads back to Focus', (await path()) === '/focus' && (await page.$('meta[name="robots"]')) === null);
  check('Focus title', (await page.title()) === 'AXIS — One thing at a time.');

  // 2. Navigation: bottom nav on mobile, header nav on desktop
  await page.evaluate(() => [...document.querySelectorAll('app-bottom-nav a')].find((a) => a.getAttribute('href') === '/history').click());
  await sleep(300);
  check('mobile bottom nav → History', (await path()) === '/history' && (await page.title()) === 'History — AXIS');
  check('active link marked', await page.$eval('app-bottom-nav a[href="/history"]', (a) => a.getAttribute('aria-current') === 'page' || a.classList.contains('active')));
  await page.setViewport({ width: 1280, height: 800 });
  await page.evaluate(() => [...document.querySelectorAll('app-site-header nav a')].find((a) => a.getAttribute('href') === '/settings').click());
  await sleep(300);
  check('desktop header nav → Settings', (await path()) === '/settings');
  await page.setViewport({ width: 390, height: 844 });
  check('empty history shows its start state', (await go('/history')) && (await text('h1')) === 'Your focus starts here.');

  // 3. Timer session: start, pause, resume, complete, break, history
  await go('/focus');
  await clickText('[role="radio"]', /^\s*Timer\s*$/);
  await sleep(200);
  await clickText('[role="radio"]', /^\s*15m\s*$/);
  await sleep(200);
  check('Timer at 15 min shows 15:00', (await text('section p.tabular-nums')) === '15:00');
  await page.type('input[enterkeyhint="go"]', 'Write the report');
  await page.keyboard.press('Enter');
  await sleep(600);
  check('Enter in the intention starts', (await page.$('[role="timer"]')) !== null && (await text('h1')) === 'Write the report');
  await shift(60_000);
  check('countdown follows real time (≈14:00)', /^14:0\d$|^13:5\d$/.test(await timer()), await timer());
  check('progress bar', Number(await page.$eval('[role="progressbar"]', (p) => p.getAttribute('aria-valuenow'))) >= 6);
  check('tab title shows the clock', /\d\d:\d\d/.test(await page.title()), await page.title());
  await clickText('button', /Pause/);
  await sleep(300);
  const pausedAt = await timer();
  await shift(120_000);
  check('pause freezes the clock', (await timer()) === pausedAt, `${pausedAt} → ${await timer()}`);
  await clickText('button', /Resume/);
  await sleep(300);
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(500);
  check('session survives reload', (await page.$('[role="timer"]')) !== null && (await text('h1')) === 'Write the report');
  await shift(15 * 60_000);
  await sleep(800);
  const done = await page.evaluate(() => document.body.innerText);
  check('session completes on time', /Session complete\./.test(done));
  if ((await openDialog()) > 0) {
    await page.keyboard.press('Escape');
    await sleep(300);
  }
  await clickText('button', /Start a break/);
  await sleep(400);
  check('break starts', (await text('h1')) === 'Take a moment.');
  await clickText('button', /Skip break/);
  await sleep(400);
  if ((await openDialog()) > 0) {
    await page.keyboard.press('Escape');
    await sleep(300);
  }
  await go('/history');
  const hist = await page.evaluate(() => document.body.innerText);
  check('history records the session', /Write the report/.test(hist) && /15m|15 min/.test(hist), hist.match(/Total focused time\s+\S+/)?.[0]);
  check('breaks are not recorded', (hist.match(/Write the report/g) || []).length === 1);
  check('sessions count is 1', /Sessions\s+1\b/.test(hist));

  // 4. Delete from history with confirmation
  await page.click('button[aria-label^="Delete session"]');
  await sleep(300);
  check('delete asks for confirmation', (await openDialog()) === 1);
  await clickText('dialog[open] button', /^\s*Delete\s*$/);
  await sleep(400);
  check('session deleted', (await text('h1')) === 'Your focus starts here.');

  // 5. Quick Start and ending early
  await go('/focus');
  await clickText('[role="radio"]', /Quick Start/);
  await clickText('button', /Start focus/);
  await sleep(500);
  check('Quick Start runs', (await page.$('[role="timer"]')) !== null);
  await clickText('button', /End session/);
  await sleep(300);
  check('end asks for confirmation', (await openDialog()) === 1 && /under 10 seconds/.test(await page.evaluate(() => document.querySelector('dialog[open]').innerText)));
  await clickText('dialog[open] button', /^\s*End session\s*$/);
  await sleep(400);
  check('short session ends without saving', /Session ended\./.test(await page.evaluate(() => document.body.innerText)));
  await clickText('button', /Done for now/);
  await sleep(300);

  // 6. Quick thought and Captured thoughts
  await clickText('button', /Quick thought/);
  await sleep(300);
  await page.type('dialog[open] textarea', 'Call the bank');
  await page.click('dialog[open] button[type="submit"]');
  await sleep(400);
  check('thought saved, dialog closed', (await openDialog()) === 0);
  check('Thoughts button counts 1 open', await page.$$eval('button[aria-label^="Captured thoughts"]', (b) => b.some((x) => /1 open/.test(x.getAttribute('aria-label')))));
  await page.evaluate(() => [...document.querySelectorAll('button[aria-label^="Captured thoughts"]')].find((b) => b.offsetParent).click());
  await sleep(300);
  check('captured thoughts list shows it', /Call the bank/.test(await page.evaluate(() => document.querySelector('dialog[open]').innerText)));
  await page.click('dialog[open] input[type="checkbox"]');
  await sleep(200);
  await clickText('dialog[open] button', /Clear completed/);
  await sleep(300);
  check('done + clear completed empties the list', /Nothing captured yet\./.test(await page.evaluate(() => document.querySelector('dialog[open]').innerText)));
  await page.keyboard.press('Escape');
  await sleep(300);

  // 7. Ambient sounds
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Ambient/.test(b.getAttribute('aria-label') || b.textContent.trim()) && b.offsetParent).click());
  await sleep(300);
  await clickText('dialog[open] [role="radio"]', /^\s*Rain\s*$/);
  await sleep(600);
  check('ambient sound selected', await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /Ambient: Rain/.test(b.getAttribute('aria-label') || b.textContent))));
  await clickText('dialog[open] [role="radio"]', /^\s*Off\s*$/);
  await page.keyboard.press('Escape');
  await sleep(300);

  // 8. Immersive mode
  await page.setViewport({ width: 1280, height: 800 });
  await page.click('button[aria-label="Enter immersive mode"]');
  await sleep(400);
  check('immersive hides header and nav', (await page.$('button[aria-label="Exit immersive mode"]')) !== null && !(await page.$('app-site-header nav')));
  await page.click('button[aria-label="Exit immersive mode"]');
  await sleep(400);
  check('immersive exits', (await page.$('app-site-header')) !== null);
  await page.setViewport({ width: 390, height: 844 });

  // 9. Settings: theme, language, defaults, persistence, clear all data
  await go('/settings');
  await clickText('[role="radio"]', /^\s*Dark\s*$/);
  await sleep(200);
  check('dark theme applies at once', await page.$eval('html', (h) => h.classList.contains('dark')));
  await clickText('[role="radio"]', /Español/);
  await sleep(300);
  check('Spanish applies at once', (await page.$eval('html', (h) => h.lang)) === 'es' && (await text('h1')) === 'Ajustes');
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(300);
  check('theme and language persist after reload', (await page.$eval('html', (h) => h.classList.contains('dark') && h.lang === 'es')));
  await clickText('[role="radio"]', /Català/);
  await sleep(300);
  check('Catalan applies', (await page.$eval('html', (h) => h.lang)) === 'ca');
  await clickText('[role="radio"]', /English/);
  await sleep(300);
  await clickText('[role="radio"]', /^\s*Flow\s*$/);
  await sleep(200);
  await go('/focus');
  check('default mode used on Focus', /Find your rhythm\./.test(await page.evaluate(() => document.body.innerText)));
  await go('/settings');
  check('version shown', /Version \d+\.\d+\.\d+/.test(await page.evaluate(() => document.body.innerText)));
  await clickText('button', /Credits & licenses/);
  await sleep(300);
  check('credits dialog', /Inter/.test(await page.evaluate(() => document.querySelector('dialog[open]')?.innerText || '')));
  await page.keyboard.press('Escape');
  await sleep(300);
  await clickText('button', /Clear all data/);
  await sleep(300);
  await clickText('dialog[open] button', /Clear all data/);
  await sleep(500);
  const afterClear = await page.evaluate(() => Object.keys(localStorage));
  check('clear all data keeps only the language', afterClear.every((k) => k === 'axis-lang'), afterClear.join(','));

  // 10. Privacy
  const store = await page.evaluate(() => ({ cookies: document.cookie, idb: indexedDB.databases ? indexedDB.databases() : [] }));
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== '__shift'));
  check('only axis-* keys in localStorage', keys.every((k) => k.startsWith('axis-')), keys.join(','));
  check('no cookies', !store.cookies);

  // 11. Layout and accessibility basics
  const overflow = [];
  for (const r of ['/', ...ROUTES]) {
    await go(r);
    for (const w of [320, 375, 390, 600, 768, 820, 1024, 1280, 1440, 1920]) {
      await page.setViewport({ width: w, height: 900 });
      await sleep(100);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) overflow.push(`${w}${r}`);
    }
  }
  check('no horizontal scroll 320–1920', overflow.length === 0, overflow.join(' '));
  await page.setViewport({ width: 390, height: 844 });
  await go('/focus');
  const unnamed = await page.$$eval('button, input, select, textarea, a[href]', (els) =>
    els
      .filter((e) => {
        if (e.closest('dialog:not([open])') || e.offsetParent === null) return false;
        const name = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.textContent.trim() || e.closest('label')?.textContent.trim() || e.title;
        return !name;
      })
      .map((e) => e.outerHTML.slice(0, 80)),
  );
  check('every control has a name', unnamed.length === 0, unnamed.join(' | '));
  await page.keyboard.press('Tab');
  check('first Tab reaches the skip link', /Skip to content/.test(await page.evaluate(() => document.activeElement.textContent)));
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return s.boxShadow !== 'none' || s.outlineStyle !== 'none';
  });
  check('visible focus ring', ring);

  // 12. Landing
  const landing = await go('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  const clock = () => text('[data-clock]');
  const CTA = 'main a[href="/focus"]';
  check('landing at / with one h1 and the way in', landing.status() === 200 && (await path()) === '/' && (await text('h1')) === 'One thing at a time.' && (await page.$$('h1')).length === 1 && (await page.$(CTA)) !== null);
  const below = [];
  for (const [w, h] of [[320, 568], [360, 640], [390, 664], [390, 844], [768, 1024], [1280, 720], [1440, 900]]) {
    await page.setViewport({ width: w, height: h });
    await sleep(100);
    if (!(await page.$eval(CTA, (a) => a.getBoundingClientRect().bottom <= innerHeight))) below.push(w + 'x' + h);
  }
  check('call to action on screen without scrolling', below.length === 0, below.join(' '));
  await page.setViewport({ width: 390, height: 844 });
  await go('/');
  // Digits, ring and dot read in the same frame, with their real time. All in seconds left.
  const sample = () =>
    page.evaluate(() => {
      const digits = document.querySelector('[data-clock]');
      const [m, s] = digits.textContent.trim().split(':').map(Number);
      const angle = Number(/rotate\(([\d.]+)/.exec(document.querySelector('[data-dot]').getAttribute('transform'))[1]);
      return {
        at: performance.now() / 1000,
        digits: m * 60 + s,
        ring: Number(document.querySelector('[data-ring]').getAttribute('stroke-dashoffset')) - 1500,
        dot: 1500 - (angle / 360) * 1500,
      };
    });
  const a = await sample();
  await sleep(5000);
  const b = await sample();
  check('countdown starts at 25:00 and keeps real time', a.digits >= 1495 && Math.abs(a.ring - b.ring - (b.at - a.at)) < 0.25, (a.ring - b.ring).toFixed(2) + 's in ' + (b.at - a.at).toFixed(2) + 's');
  check('digits, ring and dot agree', [a, b].every((x) => Math.ceil(x.ring - 1e-6) === x.digits && Math.abs(x.ring - x.dot) < 0.01));
  await page.click('button[aria-label="Pause the animation"]');
  const held = await clock();
  await sleep(1500);
  check('pause stops it', (await clock()) === held);
  await page.click('button[aria-label="Play the animation"]');
  await sleep(1500);
  check('resume continues', (await clock()) < held);
  // The whole composition is the pause button; its icon shows only under a mouse, with keyboard focus or while paused.
  const dial = await (await browser.createBrowserContext()).newPage();
  const icon = async () => {
    await sleep(400);
    return dial.$eval('app-living-timer .hint', (i) => getComputedStyle(i).opacity === '1');
  };
  await dial.setViewport({ width: 1280, height: 800 });
  await dial.goto(BASE + '/', { waitUntil: 'networkidle0' });
  const seen = [await icon()];
  await dial.hover('app-living-timer button');
  seen.push(await icon());
  await dial.mouse.move(5, 5);
  seen.push(await icon());
  await dial.focus('app-living-timer button');
  await dial.keyboard.press('Space');
  seen.push(await icon());
  check('pause icon hidden at rest, shown under the mouse and while paused', seen.join() === 'false,true,false,true', seen.join());
  await dial.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await dial.goto(BASE + '/', { waitUntil: 'networkidle0' });
  const touched = [await icon()];
  await dial.tap('app-living-timer button');
  touched.push(await icon());
  await dial.tap('app-living-timer button');
  touched.push(await icon());
  check('a tap pauses and shows how to resume, another hides it', touched.join() === 'false,true,false', touched.join());
  await dial.close();
  check('landing writes nothing', (await page.evaluate(() => localStorage.length)) === 0);
  await page.click('app-language-menu button');
  await sleep(200);
  await clickText('[role="menuitemradio"]', /Español/);
  await page.click('app-theme-toggle button');
  await sleep(200);
  const dark = () => page.$eval('html', (h) => h.classList.contains('dark'));
  const chosen = await dark();
  check('landing in Spanish', (await text('h1')) === 'Una cosa a la vez.' && (await page.title()) === 'AXIS — Una cosa a la vez.' && /Un espacio para concentrarte sin distracciones/.test(await text('main')));
  await page.click(CTA);
  await page.waitForSelector('app-focus-page');
  await sleep(500);
  check('the way in opens Focus without starting a session', (await path()) === '/focus' && (await page.$('[role="timer"]')) === null);
  check('language and theme carried to the app', (await page.$eval('html', (h) => h.lang)) === 'es' && (await dark()) === chosen);
  await page.evaluate(() => localStorage.setItem('axis-lang', 'en'));
  await go('/focus');
  await clickText('button', /Start focus/);
  await sleep(500);
  await go('/');
  check('a running session goes before the landing', (await path()) === '/focus' && (await page.$('[role="timer"]')) !== null);
  const visit = async (setup) => {
    const p = await (await browser.createBrowserContext()).newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await setup(p);
    await p.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await sleep(1500);
    return p;
  };
  const app = await visit((p) =>
    p.evaluateOnNewDocument(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => real(q.includes('standalone') ? 'all' : q);
    }),
  );
  check('the installed app starts at Focus, also from /', (await app.evaluate(() => location.pathname)) === '/focus' && (await app.$('app-focus-page')) !== null);
  await app.close();
  const calm = await visit((p) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]));
  check('reduced motion rests at 25:00, with nothing to pause', (await calm.$eval('[data-clock]', (e) => e.textContent.trim())) === '25:00' && (await calm.$('app-living-timer button')) === null);
  await calm.close();
  await page.bringToFront();

  // 13. Service worker, console and network
  const sw = await page.evaluate(async () => {
    const r = await Promise.race([navigator.serviceWorker.ready, new Promise((x) => setTimeout(() => x(null), 40000))]);
    return r?.active?.state ?? 'none';
  });
  check('service worker activates', sw === 'activated', sw);
  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('no third-party requests', foreign.length === 0, [...new Set(foreign)].slice(0, 3).join(' '));

  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
