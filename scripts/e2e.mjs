// End-to-end check of the built site in a real browser, plus the screenshots in assets/.
//   npm run build && CHROME_PATH=/path/to/chrome npm run e2e
// Serves dist/ locally, drives the core flow, fails on console errors or wrong numbers.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const out = join(root, 'assets');
mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME_PATH;
if (!CHROME) { console.error('Set CHROME_PATH'); process.exit(2); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' });
  createReadStream(p).pipe(res);
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-mock-keychain', '--password-store=basic'] });
const errors = [];
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); if (!ok) failed++; };

async function page(viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(url + (opts.hash ?? ''));
  await p.waitForFunction(() => document.documentElement.classList.contains('ready'));
  await p.evaluate(() => document.fonts.ready);
  return p;
}
const setSlider = (p, key, v) => p.$eval(`#s-${key}`, (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const settle = (p) => p.waitForTimeout(1100);

/* desktop: the core flow */
const d = await page({ width: 1440, height: 900 });
await settle(d);
const s0 = await d.textContent('#sentence');
check(/194\slitres/.test(s0) && /10\scans/.test(s0), `default day reads 194 litres, 10 cans: "${s0.trim()}"`);
check((await d.textContent('.ring-big')) === '5 h', 'ring shows 5 h for 10 trips of 30 min');
check((await d.$$eval('.can', (c) => c.length)) === 10, '10 cans drawn');
await d.screenshot({ path: join(out, '01-your-day-desktop.png') });

await setSlider(d, 'people', 4);
await settle(d);
const big = await d.textContent('.ring-big');
check(big === '19 h 30 min', `household of 4: ring shows 19 h 30 min (got ${big})`);
check(await d.$eval('#ring', (r) => r.classList.contains('is-over')), 'ring flags hours past the waking day');
check((await d.$$eval('.can', (c) => c.length)) === 39, '39 cans for 776 litres');
await d.screenshot({ path: join(out, '02-household-overflows-the-day.png') });

await d.check('input[name="fixtures"][value="saving"]', { force: true });
await settle(d);
const s2 = await d.textContent('#sentence');
check(/Your household of 4 uses 590\slitres/.test(s2), `water-saving fixtures lower the total: "${s2.trim()}"`);
await d.check('input[name="fixtures"][value="standard"]', { force: true });
await setSlider(d, 'people', 1);

/* who carries water: World, then a search */
const scrollTo = (p, sel) => p.evaluate((sel) => window.scrollTo({ top: document.querySelector(sel).getBoundingClientRect().top + scrollY - 64, behavior: 'instant' }), sel);
await scrollTo(d, '#who');
await d.waitForTimeout(900);
const w = await d.textContent('#who-count');
check(w.trim() === '696 million', `World below basic in 2024 = 696 million (got ${w})`);
await d.screenshot({ path: join(out, '03-who-carries-water-world.png') });
await d.click('#country-input');
await d.keyboard.type('Ethio');
await d.waitForTimeout(200);
check((await d.textContent('#country-list li')).startsWith('Ethiopia'), 'search finds Ethiopia');
await d.keyboard.press('Enter');
await d.waitForTimeout(1000);
const eth = await d.textContent('#who-count');
check(eth.trim() === '58.6 million', `Ethiopia below basic = 58.6 million (got ${eth})`);
await d.screenshot({ path: join(out, '04-ethiopia.png') });
check(/c=Ethiopia/.test(await d.evaluate(() => location.hash)), 'country is kept in the URL hash');

await d.click('#country-input');
await d.keyboard.type('Malaysia');
await d.keyboard.press('Enter');
await d.waitForTimeout(1000);
const mys = await d.$$eval('.carry-row .carry-num', (n) => n.map((x) => x.textContent.trim()));
check(mys.includes('no estimate'), `Malaysia shows "no estimate" for surface water (rows: ${mys.join(' | ')})`);
check(/At least/.test(await d.textContent('.who-line')), 'partial totals say "At least"');
await d.click('#country-input');
await d.keyboard.type('zzzz');
check((await d.textContent('#country-list')).includes('No match'), 'empty search says No match');
await d.keyboard.press('Escape');

await scrollTo(d, '#method');
await d.waitForTimeout(400);
await d.screenshot({ path: join(out, '05-method-and-sources.png') });

/* shared link restores state */
const shared = await page({ width: 1440, height: 900 }, { hash: '#p=3&r=30&c=Chad' });
await settle(shared);
check((await shared.textContent('.ring-big')) === '15 h', `shared link #p=3&r=30 restores 15 h (got ${await shared.textContent('.ring-big')})`);
check((await shared.inputValue('#country-input')) === 'Chad', 'shared link restores the country');

/* phone width */
const m = await page({ width: 390, height: 844 });
await settle(m);
const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
check(!overflow, 'no horizontal scroll at 390 px');
await m.screenshot({ path: join(out, '06-phone.png') });
await m.locator('#controls').scrollIntoViewIfNeeded();
await m.waitForTimeout(300);
await m.screenshot({ path: join(out, '07-phone-sliders.png') });

/* reduced motion still computes */
const r = await page({ width: 1000, height: 800 }, { reduced: true });
await setSlider(r, 'showerMin', 20);
check(/308\slitres/.test(await r.textContent('#sentence')), 'reduced motion: values update instantly');

check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
server.close();
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
