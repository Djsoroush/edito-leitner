// Makes the README pictures from the real app: npm run pictures
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'screenshots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const NOW = new Date('2026-12-20T18:30:00-05:00').getTime(), DAY = 864e5, TODAY = Math.floor((NOW - 5 * 36e5) / DAY);

(async () => {
  const server = http.createServer((q, r) => { const f = path.join(ROOT, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  // invented progress
  const p = {}; let i = 0;
  const put = (n, box, due, last) => { for (let k = 0; k < n; k++, i++) p[i] = [box, due + (k % 3), box, k % 7 ? 0 : 2, last, 1, 0]; };
  put(24, 1, TODAY, NOW - DAY); put(46, 2, TODAY, NOW - 2 * DAY); put(70, 3, TODAY + 1, NOW - 3 * DAY); put(88, 4, TODAY + 2, NOW - 5 * DAY); put(64, 5, TODAY + 5, NOW - 9 * DAY); put(110, 6, TODAY + 40, NOW - 30 * DAY);
  async function phone({ theme = 'light', state = p, height = 800 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height }, deviceScaleFactor: 2, timezoneId: 'America/Toronto', serviceWorkers: 'block' });
    const page = await ctx.newPage(); await page.clock.install({ time: new Date(NOW) });
    await page.addInitScript(d => localStorage.setItem('edito-leitner-v1', d), JSON.stringify({ p: state, s: { levels: ['A1', 'A2'], goal: 60, newPerDay: 20, t: 1, name: 'Soroush', theme } }));
    await page.goto(url); await page.waitForSelector('#start'); await page.evaluate(() => document.fonts.ready); return page;
  }
  const card = (page, w, flipped, pos = 'n') => page.evaluate(([w, f, pos]) => { const k = DATA.findIndex(r => r[0] === w && r[2] === pos); const q = [...Array(12).fill(k)]; session = { q, pos: 4, flipped: f, missed: new Set() }; renderStudy(); }, [w, flipped, pos]);
  const shot = async (page, sel) => { await page.clock.runFor(1000); await page.waitForTimeout(600); return 'data:image/png;base64,' + (await (sel ? page.locator(sel) : page).screenshot()).toString('base64'); };
  const light = await phone(), dark = await phone({ theme: 'dark' });
  const late = {}; for (let k = 0; k < 140; k++) late[k] = [1 + k % 3, TODAY - 4, 2, 0, NOW - 6 * DAY, 1, 0];
  const S = {};
  S.home = await shot(light); const back = await phone({ state: late }); S.back = await shot(back);
  S.noteHTML = await shot(back, '.note.hi');
  await light.click('[data-tab=words]'); await light.fill('#q', 'ecole'); await light.fill('#q', 'eur'); S.words = await shot(light);
  await card(light, 'chanteur', false); S.front = await shot(light); await card(light, 'chanteur', true); S.answer = await shot(light);
  await card(dark, 'chaussure', true); S.dark = await shot(dark);
  for (const w of ['chaussure', 'musicien', 'journaliste']) { await card(light, w, true); S['c_' + w] = await shot(light, '#card'); }

  const page = await browser.newPage({ deviceScaleFactor: 1.5 });
  const css = `<style>${fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8').match(/@font-face\{.*?\}/g).join('').replaceAll('fonts/', url + 'fonts/')}
    *{box-sizing:border-box}body{margin:0;font-family:Inter,sans-serif;color:#172033}.w{width:1280px;padding:48px;background:#eef1f6;display:flex;gap:28px;justify-content:center}
    .ph{border-radius:38px;border:8px solid #0f1420;display:block;box-shadow:0 18px 40px rgba(23,32,51,.22)}figure{margin:0;text-align:center}figcaption{font-weight:600;font-size:19px;margin-top:18px}
    h1{font:700 78px/1 "Bricolage Grotesque";margin:0 0 20px;letter-spacing:-.02em}</style>`;
  async function make(name, html, w = 1280) { await page.setViewportSize({ width: w, height: 400 }); await page.goto(url + 'manifest.webmanifest'); await page.setContent(css + html); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); await page.locator('body > div').screenshot({ path: path.join(OUT, name), type: 'jpeg', quality: 88 }); }
  const banner = `<div class="w" style="background:#2346c9;color:#fff;height:H;padding:0 70px;align-items:center;justify-content:space-between;overflow:hidden">
    <div style="width:560px"><h1>Édito Leitner</h1><div style="font-size:29px;line-height:1.35;opacity:.95">3,123 French words, the right ones each day, with <b>le</b> and <b>la</b> you remember.</div>
    <div style="display:flex;gap:10px;margin-top:30px;flex-wrap:wrap;font-weight:600;font-size:19px;color:#2346c9">${['A1 · A2 · B1', 'Persian meanings', 'Works offline'].map(t => `<span style="background:#fff;border-radius:99px;padding:9px 18px">${t}</span>`).join('')}</div></div>
    <div style="position:relative;width:520px;height:100%"><img class="ph" src="${S.home}" style="position:absolute;left:0;top:70px;width:270px"><img class="ph" src="${S.dark}" style="position:absolute;left:235px;top:30px;width:290px"></div></div>`;
  await make('banner.jpg', banner.replace('height:H', 'height:560px'));
  await make('gender.jpg', `<div class="w" style="align-items:flex-start">${[['c_chaussure', 'Feminine in red: la'], ['c_musicien', 'Both forms, side by side'], ['c_journaliste', 'Same word, two articles']].map(([k, t]) => `<figure><img src="${S[k]}" style="width:370px;display:block"><figcaption>${t}</figcaption></figure>`).join('')}</div>`);
  await make('screens.jpg', `<div class="w">${[['home', 'Today'], ['front', 'Question'], ['answer', 'Answer'], ['words', 'Word list'], ['back', 'After missed days']].map(([k, t]) => `<figure><img class="ph" style="width:216px;border-width:6px;border-radius:30px" src="${S[k]}"><figcaption>${t}</figcaption></figure>`).join('')}</div>`);
  // picture shown when the link is shared
  await page.close(); const sp = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await sp.goto(url + 'manifest.webmanifest'); await sp.setContent(css + banner.replace('height:H', 'height:630px;width:1200px;zoom:1')); await sp.evaluate(() => document.fonts.ready); await sp.waitForTimeout(300); await sp.screenshot({ path: path.join(ROOT, 'share.png') });
  await browser.close(); server.close();
})();
