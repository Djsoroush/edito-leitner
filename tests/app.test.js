// Browser tests: they run the real app in Chromium, with the clock and the saved progress set by the test.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const HOUR = 36e5, DAY = 24 * HOUR;
const NOW = new Date('2026-12-24T15:00:00-05:00').getTime();
const TODAY = Math.floor((NOW - 5 * HOUR) / DAY);
const SETTINGS = { levels: ['A1'], goal: 60, newPerDay: 20, speakOnFlip: true, t: 1, name: 'Test' };
let server, url, browser;

before(async () => {
  server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser.close(); server.close(); });

async function open(t, { p = {}, s = {}, extra = {}, sw = 'block' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Toronto', serviceWorkers: sw });
  t.after(() => ctx.close());
  const page = await ctx.newPage();
  page.errors = []; page.outside = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.route(u => !u.href.startsWith(url), r => { page.outside.push(r.request().url()); return r.abort(); });
  await page.clock.install({ time: new Date(NOW) });
  await page.addInitScript(d => {
    if (localStorage.getItem('edito-leitner-v1')) return;
    localStorage.setItem('edito-leitner-v1', d.main);
    for (const k in d.extra) localStorage.setItem(k, d.extra[k]);
  }, { main: JSON.stringify({ p, s: { ...SETTINGS, ...s } }), extra });
  await page.goto(url);
  await page.waitForSelector('#start');
  return page;
}
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('edito-leitner-v1')).p);
const startText = async page => (await page.textContent('#start')).trim();
// answered today: 40 reviews and 20 new words
const fullDay = () => { const p = {}; for (let i = 0; i < 60; i++) p[i] = [i < 40 ? 3 : 2, TODAY + 3, i < 40 ? 2 : 1, 0, NOW - HOUR, 1, 0]; return p; };

test('answers move cards through the boxes', async t => {
  const page = await open(t, { p: { 0: [1, TODAY, 0, 1, NOW - DAY, 0, 0], 1: [5, TODAY, 5, 0, NOW - 16 * DAY, 1, 0] }, s: { newPerDay: 1 } });
  await page.click('#start');
  const wasNew = [];
  for (let n = 0; n < 3; n++) {
    wasNew.push(await page.evaluate(() => [session.q[session.pos], !S.p[session.q[session.pos]]]));
    await page.click('#flip'); await page.click('#yes');
  }
  const p = await saved(page);
  assert.deepEqual(p[0].slice(0, 2), [2, TODAY + 2]);
  assert.deepEqual(p[1].slice(0, 2), [6, TODAY + 90]);
  const fresh = wasNew.find(x => x[1])[0];
  assert.deepEqual(p[fresh].slice(0, 2), [2, TODAY + 2]);
});

test('a wrong answer goes back to Box 1 and comes back tomorrow', async t => {
  const page = await open(t, { p: { 0: [4, TODAY, 4, 0, NOW - 8 * DAY, 1, 0] }, s: { newPerDay: 0 } });
  await page.click('#start'); await page.click('#flip'); await page.click('#no');
  assert.deepEqual((await saved(page))[0].slice(0, 2), [1, TODAY + 1]);
});

test('"+20 more today" gives 20 cards when reviews and new words are done', async t => {
  const page = await open(t, { p: fullDay() });
  assert.equal(await startText(page), 'Daily goal done ✓');
  await page.click('#more');
  assert.equal(await startText(page), 'Start · 20 cards');
});

test('a new learner can ask for more after the first 20 words', async t => {
  const p = {}; for (let i = 0; i < 20; i++) p[i] = [2, TODAY + 2, 1, 0, NOW - HOUR, 1, 0];
  const page = await open(t, { p });
  await page.click('#more');
  assert.equal(await startText(page), 'Start · 20 cards');
});

test('after missed days the reviews are spread out and new words wait', async t => {
  const p = {}; for (let i = 0; i < 100; i++) p[i] = [1, TODAY - 5, 1, 0, NOW - 6 * DAY, 1, 0];
  const page = await open(t, { p });
  assert.equal(await startText(page), 'Start · 60 cards');
  assert.match(await page.textContent('.note.hi'), /Welcome back, Test.*100 reviews/);
});

test('an app left open overnight shows the new day', async t => {
  const p = {}; for (let i = 0; i < 20; i++) p[i] = [1, TODAY + 1, 0, 1, NOW - HOUR, 0, TODAY];
  const page = await open(t, { p });
  await page.clock.setSystemTime(new Date(NOW + 18 * HOUR));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await startText(page), 'Start · 40 cards');
});

test('keys on the end screen save nothing and break nothing', async t => {
  const page = await open(t, { s: { newPerDay: 1 } });
  await page.click('#start');
  for (const k of ['Space', 'ArrowRight', 'Space', 'ArrowRight', 'ArrowLeft']) await page.keyboard.press(k);
  assert.equal(Object.keys(await saved(page)).length, 1);
  await page.focus('#home'); await page.keyboard.press('Enter');
  await page.waitForSelector('#start');
  assert.deepEqual(page.errors, []);
});

test('a broken card saved by an older version is removed, and reset works', async t => {
  const page = await open(t, { p: { 0: [2, TODAY + 2, 1, 0, NOW - HOUR, 1, 0], undefined: [2, TODAY, 1, 0, NOW, 1, 0] } });
  await page.click('#openSettings'); await page.click('#reset'); await page.click('#reset');
  assert.deepEqual(await saved(page), {});
  assert.deepEqual(page.errors, []);
});

test('Enter presses the focused button while studying', async t => {
  const page = await open(t);
  await page.click('#start'); await page.focus('#quit'); await page.keyboard.press('Enter');
  await page.waitForSelector('#home');
});

test('search ignores accents, œ and Arabic letter forms', async t => {
  const page = await open(t, { s: { levels: ['A1', 'A2', 'B1'] } });
  await page.click('[data-tab=words]');
  const find = async q => { await page.fill('#q', q); return page.locator('.item').count(); };
  for (const [a, b] of [['ecole', 'école'], ['coeur', 'cœur'], ['HOPITAL', 'hôpital'], ['كتاب', 'کتاب']]) {
    const n = await find(b); assert.ok(n > 0, b); assert.equal(await find(a), n, a);
  }
});

test('articles follow the French rules for h and y', async t => {
  const page = await open(t);
  const got = await page.evaluate(() => [['yaourt', 'm'], ['yourte', 'f'], ['hippopotame', 'm'], ['hotte', 'f'], ['handicap', 'm'], ['haute couture', 'f'], ["hors-d'œuvre", 'm'], ['HLM', 'm'], ['hôpital', 'm'], ['école', 'f'], ['œuf', 'm'], ['yeux', 'pm'], ['chat', 'm']].map(x => article(...x) + x[0]));
  assert.deepEqual(got, ['le yaourt', 'la yourte', "l'hippopotame", 'la hotte', 'le handicap', 'la haute couture', "le hors-d'œuvre", 'le HLM', "l'hôpital", "l'école", "l'œuf", 'les yeux', 'le chat']);
});

test('two words with the same spelling show noun, verb… on the front', async t => {
  const page = await open(t);
  const n = await page.evaluate(() => { const i = DATA.findIndex(r => r[0] === 'neuf'), j = DATA.findIndex(r => r[0] === 'chat'); return [i, j].map(k => { session = { q: [k], pos: 0, flipped: false, missed: new Set() }; renderStudy(); return document.querySelectorAll('.front .tag').length; }); });
  assert.deepEqual(n, [1, 0]);
});

test('backup from one device can be restored on another', async t => {
  const page = await open(t);
  const backup = { app: 'edito-leitner', v: 1, p: { 5: [3, TODAY + 4, 2, 0, NOW, 1, 0] }, s: { ...SETTINGS, t: 2, goal: 80 } };
  await page.click('#openSettings');
  await page.setInputFiles('#rs', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => S.p[5]);
  assert.equal((await saved(page))[5][0], 3);
});

test('sync: the newest answer wins, card by card', async t => {
  const page = await open(t);
  const r = await page.evaluate(() => {
    S.p = { 1: [2, 0, 1, 0, 100], 2: [2, 0, 1, 0, 300] };
    syMerge({ 1: [5, 0, 4, 0, 200], 2: [1, 0, 0, 1, 200], 3: [4, 0, 3, 0, 50], undefined: [2, 0, 1, 0, 999] }, {});
    return [S.p[1][0], S.p[2][0], S.p[3][0], Object.keys(S.p).length];
  });
  assert.deepEqual(r, [5, 2, 4, 3]);
});

test('nothing is sent to other websites when sync is off', async t => {
  const page = await open(t);
  await page.click('#start'); await page.click('#flip'); await page.click('#yes');
  assert.deepEqual(page.outside, []);
});

test('works without internet after the first visit', async t => {
  const page = await open(t, { sw: 'allow' });
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.context().setOffline(true);
  await page.reload(); await page.waitForSelector('#start');
  assert.ok(await page.evaluate(async () => { await document.fonts.load('600 15px Inter'); await document.fonts.load('16px Vazirmatn', 'س'); return document.fonts.check('600 15px Inter') && [...document.fonts].filter(f => f.status === 'loaded').length >= 2; }));
});

test('fits small phones, large phones and computers', async t => {
  const page = await open(t);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px`);
  }
});

test('no card is cut off at the edge, even with long examples', async t => {
  const page = await open(t);
  const cut = await page.evaluate(() => { const bad = []; for (let i = 0; i < DATA.length; i++) { session = { q: [i], pos: 0, flipped: true, missed: new Set() }; renderStudy(); const c = document.querySelector('.face.back'); if (c.scrollWidth > c.clientWidth + 1) bad.push(DATA[i][0]); } return bad; });
  assert.deepEqual(cut, []);
});
