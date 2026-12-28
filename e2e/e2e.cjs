// AXIS end-to-end checks in installed Chrome. Usage: node e2e.cjs [baseUrl]. Env: CHROME_PATH, CHROME_ARGS (separated by |)
// Time is shifted with a patched Date.now (window.__shift, ms), so a 15-minute session can be completed in seconds.
const puppeteer = require('puppeteer-core');

const BASE = process.argv[2] || 'http://localhost:4330';
const ORIGIN = new URL(BASE).origin;
const ROUTES = ['/focus'];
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
  /** The checks read the English copy; the app itself starts in Spanish (checked on its own, with nothing saved). */
  const inEnglish = (p) =>
    p.evaluateOnNewDocument(() => {
      try {
        if (!localStorage.getItem('axis-lang')) localStorage.setItem('axis-lang', 'en');
      } catch {
        // about:blank has no storage.
      }
    });
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await inEnglish(page);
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

  // 2. One screen: no navigation, and the old addresses still work
  check('no navigation, History or Settings', (await page.$('nav, a[href="/history"], a[href="/settings"]')) === null);
  for (const old of ['/history', '/settings']) {
    await go(old);
    check(`${old} opens Focus`, (await path()) === '/focus' && (await page.$('app-focus-page')) !== null);
  }

  // 3. Timer session: start, pause, resume, complete, break
  await go('/focus');
  const shown = () => text('app-focus-page .current [data-clock]');
  const pick = (key) => page.$eval(`app-focus-page section [data-dial="${key}"]`, (b) => b.click());
  const swipe = async (from, to) => {
    await page.mouse.move(from, 400);
    await page.mouse.down();
    await page.mouse.move(to, 400, { steps: 5 });
    await page.mouse.up();
    await sleep(700);
    return shown();
  };
  const swiped = [await shown(), await swipe(300, 150), await swipe(300, 150), await swipe(300, 150), await swipe(100, 110)];
  check('swiping the row changes the time, up to Flow', swiped.join() === '25:00,45:00,00:00,00:00,00:00', swiped.join());
  await page.focus('app-focus-page .current');
  const keyed = [];
  for (const key of ['Home', 'ArrowRight']) {
    await page.keyboard.press(key);
    await sleep(100);
    keyed.push(await page.evaluate(() => document.activeElement.getAttribute('aria-label') + ' ' + document.activeElement.getAttribute('aria-checked')));
  }
  check('arrow keys choose a dial and keep the focus on it', keyed.join() === 'Quick Start, 5 min true,15 min true', keyed.join());
  check('15 min shows 15:00', (await shown()) === '15:00');
  await page.type('textarea[enterkeyhint="go"]', 'Write the report');
  await page.keyboard.press('Enter');
  await sleep(600);
  check('while it runs only its dial stays', await page.$$eval('app-focus-page section [data-dial]', (all) => all.filter((d) => getComputedStyle(d).opacity === '1').length === 1 && !!all[0].closest('[inert]')));
  check('Enter in the intention starts', (await page.$('[role="timer"]')) !== null && (await text('h1')) === 'Write the report');
  await shift(60_000);
  check('countdown follows real time (≈14:00)', /^14:0\d$|^13:5\d$/.test(await timer()), await timer());
  check('progress bar', Number(await page.$eval('[role="progressbar"]', (p) => p.getAttribute('aria-valuenow'))) >= 6);
  check('tab title shows the clock', /\d\d:\d\d/.test(await page.title()), await page.title());
  check('it tells when it ends', /^Ends at \d{1,2}:\d\d [AP]M$/.test(await text('[data-hint]')), await text('[data-hint]'));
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
  await pick('break-10');
  await sleep(200);
  await clickText('button', /Take a 10 min break/);
  await sleep(400);
  check('break starts', (await text('h1')) === 'Take a moment.' && /^(10:00|09:5\d)$/.test(await timer()));
  await clickText('button', /Skip break/);
  await sleep(400);
  if ((await openDialog()) > 0) {
    await page.keyboard.press('Escape');
    await sleep(300);
  }
  check('no log of past sessions is stored', (await page.evaluate(() => Object.keys(localStorage).filter((k) => /history/.test(k)).length)) === 0);

  // 4. Quick Start and ending early
  await go('/focus');
  await pick('quick');
  await clickText('button', /Start focus/);
  check('no footer during a session', (await page.$('app-site-footer')) === null);
  await sleep(500);
  check('Quick Start runs', (await page.$('[role="timer"]')) !== null);
  await clickText('button', /End session/);
  await sleep(300);
  check('end asks for confirmation', (await openDialog()) === 1 && /Keep focusing/.test(await page.evaluate(() => document.querySelector('dialog[open]').innerText)));
  await clickText('dialog[open] button', /^\s*End session\s*$/);
  await sleep(400);
  check('session ends early', /Session ended\./.test(await page.evaluate(() => document.body.innerText)));
  await clickText('button', /Done for now/);
  await sleep(300);

  // 5. Quick thought and Captured thoughts
  await clickText('button', /^\s*Thoughts/);
  await sleep(300);
  await page.type('dialog[open] textarea', 'Call the bank');
  await page.click('dialog[open] button[type="submit"]');
  await sleep(400);
  check('thought saved, dialog closed', (await openDialog()) === 0);
  check('Thoughts button counts 1 open', await page.$$eval('button[aria-label^="Thoughts"]', (b) => b.some((x) => /1 open/.test(x.getAttribute('aria-label')))));
  await page.evaluate(() => [...document.querySelectorAll('button[aria-label^="Thoughts"]')].find((b) => b.offsetParent).click());
  await sleep(300);
  await clickText('dialog[open] button', /Captured thoughts \(1\)/);
  await sleep(300);
  check('captured thoughts list shows it', /Call the bank/.test(await page.evaluate(() => document.querySelector('dialog[open]').innerText)));
  await page.click('dialog[open] input[type="checkbox"]');
  await sleep(200);
  await clickText('dialog[open] button', /Clear completed/);
  await sleep(300);
  check('done + clear completed empties the list', /Nothing captured yet\./.test(await page.evaluate(() => document.querySelector('dialog[open]').innerText)));
  await page.keyboard.press('Escape');
  await sleep(300);

  // 5b. Nothing written is lost: a closed note keeps its text, a deleted thought can come back.
  const noteText = () => page.$eval('dialog[open] textarea', (e) => e.value);
  await clickText('button', /^\s*Thoughts/);
  await sleep(300);
  await page.type('dialog[open] textarea', 'Half a thought');
  await page.keyboard.press('Escape');
  await sleep(300);
  await clickText('button', /^\s*Thoughts/);
  await sleep(300);
  const afterEscape = await noteText();
  await clickText('dialog[open] button', /Captured thoughts/);
  await sleep(300);
  await clickText('dialog[open] button', /New thought/);
  await sleep(300);
  check('a note closed without saving keeps its text', afterEscape === 'Half a thought' && (await noteText()) === 'Half a thought');
  await page.click('dialog[open] button[type="submit"]');
  await sleep(300);
  await clickText('button', /^\s*Thoughts/);
  await sleep(300);
  const cleared = (await noteText()) === '';
  await clickText('dialog[open] button', /Captured thoughts/);
  await sleep(300);
  const listed = () => page.evaluate(() => /Half a thought/.test(document.querySelector('dialog[open]').innerText));
  await page.click('dialog[open] button[aria-label^="Delete thought"]');
  await sleep(200);
  const gone = !(await listed());
  await clickText('dialog[open] button', /^\s*Undo\s*$/);
  await sleep(200);
  check('a deleted thought can be brought back', cleared && gone && (await listed()));
  await page.click('dialog[open] button[aria-label^="Delete thought"]');
  await page.keyboard.press('Escape');
  await sleep(300);

  // 5c. On touch screens: the clock keeps its place, actions stay on screen sideways, the screen stays on.
  const touch = await (await browser.createBrowserContext()).newPage();
  touch.on('pageerror', (e) => errors.push(e.message));
  await inEnglish(touch);
  await touch.evaluateOnNewDocument(() => {
    window.__awake = 0;
    const request = async () => {
      window.__awake++;
      return { released: false, release: async () => void window.__awake-- };
    };
    Object.defineProperty(navigator, 'wakeLock', { value: { request } });
  });
  await touch.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await touch.goto(BASE + '/focus', { waitUntil: 'networkidle0' });
  const tapText = (src) =>
    touch.evaluate((src) => [...document.querySelectorAll('button')].find((b) => new RegExp(src).test(b.textContent.trim()) && b.offsetParent).click(), src);
  const top = () => touch.$eval('app-focus-page .current', (e) => Math.round(e.getBoundingClientRect().top));
  const awake = () => touch.evaluate(() => window.__awake);
  const offScreen = async (src) => {
    const out = [];
    for (const [width, height] of [[667, 375], [844, 390]]) {
      await touch.setViewport({ width, height, isMobile: true, hasTouch: true });
      await sleep(150);
      if (!(await touch.evaluate((src) => { const r = [...document.querySelectorAll('button')].find((b) => new RegExp(src).test(b.textContent.trim())).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, src))) out.push(src + ' ' + width);
    }
    await touch.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await sleep(150);
    return out;
  };
  check('typing does not zoom the page on iPhone (16 px)', (await touch.$$eval('input[type="text"], textarea', (all) => all.every((e) => parseFloat(getComputedStyle(e).fontSize) >= 16))));
  const hidden = await offScreen('Start focus');
  const [topBefore, awakeBefore] = [await top(), await awake()];
  await tapText('Start focus');
  await sleep(400);
  check('the clock stays in place when a session starts', Math.abs((await top()) - topBefore) <= 1, `${topBefore} → ${await top()}`);
  hidden.push(...(await offScreen('Pause')));
  check('sideways, start and pause are on screen', hidden.length === 0, hidden.join(', '));
  const awakeRunning = await awake();
  await tapText('Pause');
  await sleep(300);
  check('the screen stays on only while the clock runs', [awakeBefore, awakeRunning, await awake()].join() === '0,1,0', [awakeBefore, awakeRunning, await awake()].join());
  await touch.close();
  await page.bringToFront();

  // 6. Ambient sounds
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Ambient/.test(b.getAttribute('aria-label') || b.textContent.trim()) && b.offsetParent).click());
  await sleep(300);
  await clickText('dialog[open] [role="radio"]', /^\s*Piano\s*$/);
  await sleep(600);
  check('ambient sound selected', await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /Ambient: Piano/.test(b.getAttribute('aria-label') || b.textContent))));
  await clickText('dialog[open] [role="radio"]', /^\s*Off\s*$/);
  await page.keyboard.press('Escape');
  await sleep(300);

  // 6b. The sound follows the clock. What reaches the speakers is measured, not just the label.
  const listener = await (await browser.createBrowserContext()).newPage();
  listener.on('pageerror', (e) => errors.push(e.message));
  await inEnglish(listener);
  await listener.evaluateOnNewDocument(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...rest) {
      if (target instanceof AudioDestinationNode) {
        window.__meter ??= new AnalyserNode(this.context, { fftSize: 32768 });
        connect.call(this, window.__meter);
      }
      return connect.call(this, target, ...rest);
    };
  });
  /** Heard (or silent) within a few seconds, and still so half a second later. */
  const hears = async (want) => {
    const loud = () =>
      listener.evaluate(() => {
        if (!window.__meter) return false;
        const wave = new Float32Array(window.__meter.fftSize);
        window.__meter.getFloatTimeDomainData(wave);
        return Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) > 0.0005;
      });
    for (let i = 0; i < 30; i++) {
      if ((await loud()) === want) {
        await sleep(500);
        if ((await loud()) === want) return true;
      }
      await sleep(200);
    }
    return false;
  };
  const press = (re) =>
    listener.evaluate((src) => {
      const all = [...(document.querySelector('dialog[open]') ?? document).querySelectorAll('button')];
      all.find((b) => new RegExp(src).test(b.textContent.trim()) && b.offsetParent !== null).click();
    }, re.source);
  await listener.goto(BASE + '/focus', { waitUntil: 'networkidle0' });
  check('Lofi is the default sound, silent until a session starts', /Ambient: Lofi/.test(await listener.evaluate(() => document.body.innerText)) && (await hears(false)));
  await press(/^Start focus$/);
  check('starting a session starts the music', await hears(true));
  await press(/^Pause$/);
  check('pausing the session silences it', await hears(false));
  await press(/^Resume$/);
  check('resuming brings it back', await hears(true));
  await press(/^End session$/);
  await sleep(300);
  await press(/^End session$/);
  check('ending the session stops it', await hears(false));
  await press(/^Done for now$/);
  await sleep(300);
  await press(/^Ambient/);
  await sleep(300);
  await press(/^Piano$/);
  check('choosing a sound without a session plays it', await hears(true));
  await listener.keyboard.press('Escape');
  check('and it stops when the panel closes', await hears(false));
  await press(/^Ambient/);
  await sleep(300);
  await press(/^Off$/);
  await listener.keyboard.press('Escape');
  await sleep(300);
  await press(/^Start focus$/);
  await sleep(1500);
  check('Off is respected when a session starts', await hears(false));
  await listener.close();
  await page.bringToFront();

  // 7. Immersive mode
  await page.setViewport({ width: 1280, height: 800 });
  await page.click('button[aria-label="Enter immersive mode"]');
  await sleep(400);
  check('immersive hides the header', (await page.$('button[aria-label="Exit immersive mode"]')) !== null && !(await page.$('app-site-header')));
  await page.click('button[aria-label="Exit immersive mode"]');
  await sleep(400);
  check('immersive exits', (await page.$('app-site-header')) !== null);
  await page.setViewport({ width: 390, height: 844 });

  // 8. Theme, language and last choices persist
  const isDark = () => page.$eval('html', (h) => h.classList.contains('dark'));
  const language = async (name) => {
    await page.click('app-language-menu button');
    await sleep(200);
    await clickText('[role="menuitemradio"]', name);
    await sleep(300);
  };
  const was = await isDark();
  await page.click('app-theme-toggle button');
  await sleep(200);
  check('theme changes at once', (await isDark()) !== was);
  await language(/Español/);
  await pick('flow');
  await sleep(200);
  await page.reload({ waitUntil: 'networkidle0' });
  await sleep(300);
  check('theme, language and mode persist after reload', (await isDark()) !== was && (await page.$eval('html', (h) => h.lang)) === 'es' && /Encuentra tu ritmo\./.test(await page.evaluate(() => document.body.innerText)));
  await language(/Català/);
  check('Catalan applies', (await page.$eval('html', (h) => h.lang)) === 'ca');
  await language(/English/);

  // 9. Privacy
  const store = await page.evaluate(() => ({ cookies: document.cookie, idb: indexedDB.databases ? indexedDB.databases() : [] }));
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== '__shift'));
  check('only axis-* keys in localStorage', keys.every((k) => k.startsWith('axis-')), keys.join(','));
  check('no cookies', !store.cookies);

  // 10. Layout and accessibility basics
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

  // 11. Landing
  const landing = await go('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  const CTA = 'main a[href="/focus"]';
  check('landing at / with one h1 and the way in', landing.status() === 200 && (await path()) === '/' && (await text('h1')) === 'One thing at a time.' && (await page.$$('h1')).length === 1 && (await page.$(CTA)) !== null);
  const below = [];
  for (const [w, h] of [[320, 568], [360, 640], [390, 664], [390, 844], [768, 1024], [1280, 720], [1440, 900], [667, 375], [844, 390]]) {
    await page.setViewport({ width: w, height: h });
    await sleep(100);
    if (!(await page.$eval(CTA, (a) => a.getBoundingClientRect().bottom <= innerHeight))) below.push(w + 'x' + h);
  }
  check('call to action on screen without scrolling', below.length === 0, below.join(' '));
  await page.setViewport({ width: 390, height: 844 });
  await go('/');
  // A row of tasks: one stands out at a time and no number runs.
  const state = () =>
    page.evaluate(() => ({
      task: document.querySelector('[data-task]').textContent,
      current: [...document.querySelectorAll('.current [data-clock]')].map((e) => e.textContent),
      shown: [...new Set([...document.querySelectorAll('[data-clock]')].map((e) => e.textContent))].sort().join(' '),
      width: document.documentElement.scrollWidth - innerWidth,
    }));
  const first = await state();
  check('the landing opens with a task and its time', first.task === 'Write the report' && first.current.join() === '25:00', JSON.stringify(first));
  const row = [];
  for (let i = 0; i < 65; i++) {
    row.push(await state());
    await sleep(100);
  }
  check('one task stands out at a time and no number runs', row.every((s) => s.current.length === 1 && s.shown === '05:00 15:00 25:00 45:00' && s.width <= 0) && row.at(-1).current[0] === '15:00' && row.some((s) => s.task === 'Answer emails'), row.at(-1).current.join());
  await page.click('button[aria-label="Pause the animation"]');
  const held = await state();
  await sleep(6500);
  check('pause stops it', JSON.stringify(await state()) === JSON.stringify(held));
  await page.click('button[aria-label="Play the animation"]');
  await sleep(6500);
  check('resume continues', (await state()).current[0] !== held.current[0]);
  // The dial in the middle is the pause button; its icon shows only under a mouse, with keyboard focus or while paused.
  const dial = await (await browser.createBrowserContext()).newPage();
  const icon = async () => {
    await sleep(400);
    return dial.$eval('app-task-row .hint', (i) => getComputedStyle(i).opacity === '1');
  };
  await dial.setViewport({ width: 1280, height: 800 });
  await dial.goto(BASE + '/', { waitUntil: 'networkidle0' });
  const seen = [await icon()];
  await dial.hover('app-task-row button');
  seen.push(await icon());
  await dial.mouse.move(5, 5);
  seen.push(await icon());
  await dial.focus('app-task-row button');
  await dial.keyboard.press('Space');
  seen.push(await icon());
  check('pause icon hidden at rest, shown under the mouse and while paused', seen.join() === 'false,true,false,true', seen.join());
  await dial.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await dial.goto(BASE + '/', { waitUntil: 'networkidle0' });
  const touched = [await icon()];
  await dial.tap('app-task-row button');
  touched.push(await icon());
  await dial.tap('app-task-row button');
  touched.push(await icon());
  check('a tap pauses and shows how to resume, another hides it', touched.join() === 'false,true,false', touched.join());
  await dial.close();
  check('landing writes nothing', (await page.evaluate(() => Object.keys(localStorage).join())) === 'axis-lang');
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
  check('reduced motion rests at the first task, with nothing to pause', (await calm.$eval('.current [data-clock]', (e) => e.textContent.trim())) === '25:00' && (await calm.$('app-task-row button')) === null);
  await calm.close();
  await page.bringToFront();

  // 12. Footer: the signature alone where the app cannot be installed; elsewhere, also the install action
  const desktop = await (await browser.createBrowserContext()).newPage();
  await desktop.setViewport({ width: 1280, height: 800 });
  await desktop.goto(BASE + '/focus', { waitUntil: 'networkidle0' });
  check('desktop footer is only the signature', await desktop.evaluate(() => !document.querySelector('[data-install]') && document.querySelector('app-site-footer a')?.target === '_blank'));
  await desktop.close();
  const phone = async (setup, as = null) => {
    const p = await (await browser.createBrowserContext()).newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    if (as) await p.setUserAgent({ userAgent: as });
    await p.setViewport({ width: 390, height: 664, isMobile: true, hasTouch: true });
    await inEnglish(p);
    await p.evaluateOnNewDocument(setup);
    await p.goto(BASE + '/focus', { waitUntil: 'networkidle0' });
    await sleep(300);
    return p;
  };
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  const ios = await phone(() => {}, IPHONE);
  await ios.tap('[data-install]');
  const steps = await ios.$eval('app-site-footer dialog', (d) => ({ open: d.open, title: d.querySelector('h2').textContent, steps: d.querySelectorAll('li').length, fits: d.getBoundingClientRect().bottom <= innerHeight && d.getBoundingClientRect().top >= 0 }));
  check('iPhone: install explains the three steps', steps.open && steps.steps === 3 && steps.title === 'Add AXIS to your home screen' && steps.fits, JSON.stringify(steps));
  await ios.tap('app-site-footer dialog button');
  check('the steps close and give focus back', await ios.evaluate(() => !document.querySelector('app-site-footer dialog').open && document.activeElement?.hasAttribute('data-install')));
  await ios.close();
  const android = await phone(() => {
    // The browser's offer arrives before the app has started.
    document.addEventListener('DOMContentLoaded', () => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      event.prompt = async () => { window.__prompted = true; };
      event.userChoice = Promise.resolve({ outcome: 'accepted' });
      dispatchEvent(event);
    });
  });
  const offered = (await android.$('[data-install]')) !== null;
  await android.tap('[data-install]');
  await sleep(200);
  check('Android: install opens the browser dialog, then only the signature stays', offered && (await android.evaluate(() => window.__prompted && !document.querySelector('[data-install]') && !!document.querySelector('app-site-footer a'))));
  await android.close();
  const added = await phone(() => Object.defineProperty(navigator, 'standalone', { value: true }), IPHONE);
  check('installed: no install action', (await added.$('[data-install]')) === null && (await added.$('app-site-footer a')) !== null);
  await added.close();
  // Opening of the installed app
  const opened = await phone(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    const log = (window.__opening = {});
    const watch = () => {
      const cover = document.querySelector('app-opening');
      if (cover?.classList.contains('run')) log.from ??= performance.now();
      if (!cover && log.from) log.to ??= performance.now();
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await opened.waitForFunction(() => window.__opening.to, { timeout: 8000 }).catch(() => {});
  const lasted = await opened.evaluate(() => Math.round(window.__opening.to - window.__opening.from));
  check('installed: the opening plays for two seconds', lasted > 1900 && lasted < 2400, `${lasted} ms`);
  await opened.goto(opened.url(), { waitUntil: 'domcontentloaded' });
  await opened.waitForSelector('app-opening.run');
  await opened.waitForSelector('app-opening span');
  const same = await opened.evaluate(() => {
    const [cover, dial] = ['app-opening span', 'app-focus-page .current [data-clock]'].map((s) => document.querySelector(s));
    const [a, b] = [cover, dial.closest('.dial')].map((e) => e.getBoundingClientRect());
    return cover.textContent === dial.textContent && getComputedStyle(cover).fontSize === getComputedStyle(dial).fontSize && Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < 1;
  });
  check('the opening shows the chosen time where its dial is', same);
  await opened.touchscreen.tap(195, 400);
  await sleep(150);
  const skipped = (await opened.$('app-opening')) === null && (await opened.evaluate(() => performance.now() - window.__opening.from < 1500));
  await opened.reload({ waitUntil: 'networkidle0' });
  check('a tap skips the opening, and a reload does not play it', skipped && (await opened.evaluate(() => !window.__opening.from)));
  await opened.evaluate(() => document.querySelector('app-focus-page .btn-primary').click());
  await sleep(300);
  await opened.goto(opened.url(), { waitUntil: 'networkidle0' });
  await opened.goto(opened.url(), { waitUntil: 'domcontentloaded' });
  await opened.waitForSelector('.dial.current');
  const off = [];
  for (let i = 0; i < 6; i++) {
    off.push(await opened.$eval('.dial.current', (d) => Math.abs(d.getBoundingClientRect().left + d.offsetWidth / 2 - innerWidth / 2)));
    await sleep(40);
  }
  check('a session opens with its dial already in the middle', off.every((d) => d < 1), off.map(Math.round).join());
  await sleep(500);
  check('with a session running there is no opening', await opened.evaluate(() => !!document.querySelector('[role=timer]') && !window.__opening.from));
  await opened.close();
  await page.bringToFront();

  // Back may restore the landing from the back/forward cache (no load event): it must not show old preferences.
  const returning = await (await browser.createBrowserContext()).newPage();
  returning.on('pageerror', (e) => errors.push(e.message));
  await returning.goto(BASE + '/', { waitUntil: 'networkidle0' });
  await Promise.all([returning.waitForNavigation({ waitUntil: 'networkidle0' }), returning.click('main a[href="/focus"]')]);
  await returning.evaluate(() => {
    localStorage.setItem('axis-lang', 'ca');
    localStorage.setItem('axis-theme', 'dark');
    setTimeout(() => history.back());
  });
  await sleep(2500);
  check('Back returns to the landing, up to date with the app', await returning.evaluate(() => location.pathname === '/' && document.documentElement.lang === 'ca' && document.documentElement.classList.contains('dark')));
  await returning.close();
  await page.bringToFront();

  const fresh = await (await browser.createBrowserContext()).newPage();
  await fresh.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await fresh.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });
  await fresh.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'language', { value: 'en-US' }));
  const themes = [];
  for (const u of ['/', '/focus']) {
    await fresh.goto(BASE + u, { waitUntil: 'networkidle0' });
    themes.push(await fresh.$eval('html', (h) => h.classList.contains('dark') || h.lang !== 'es' || (location.pathname === '/' && localStorage.length > 0)));
  }
  check('light and in Spanish by default, whatever the system uses, and the landing stores nothing', themes.every((dark) => dark === false), themes.join(' '));
  await fresh.close();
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
