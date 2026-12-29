// Every body drawing, on every screen that shows one: each muscle must sit exactly where its separate pieces belong. Usage: npm run build && node tests/bodies.mjs
import { chromium } from 'playwright-core'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path'; import assert from 'node:assert/strict';
const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/json' }, raw = JSON.parse(await readFile('src/data/bodies.json', 'utf8'));
const srv = createServer(async (q, r) => { const p = q.url.split('?')[0], f = p === '/' ? '/index.html' : p; try { const b = await readFile(join('dist', f)); r.writeHead(200, { 'content-type': T[extname(f)] ?? 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(4187);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
/** Measures the drawings on screen against the original pieces, each drawn on its own. */
const check = (p, figure) => p.evaluate(([figure, raw]) => {
  const NS = 'http://www.w3.org/2000/svg', box = { '0 0 724 1448': 'front', '724 0 724 1448': 'back', '-50 -40 734 1538': 'front', '756 0 774 1448': 'back' }, bad = []; let drawings = 0, shapes = 0;
  const scratch = document.body.appendChild(document.createElementNS(NS, 'svg')); scratch.style.cssText = 'position:absolute;left:-9999px';
  const union = (bs) => { const x = Math.min(...bs.map((r) => r.x)), y = Math.min(...bs.map((r) => r.y)); return [x, y, Math.max(...bs.map((r) => r.x + r.width)) - x, Math.max(...bs.map((r) => r.y + r.height)) - y]; };
  document.querySelectorAll('svg').forEach((svg) => { const side = box[svg.getAttribute('viewBox')]; if (!side || svg.closest('.tapmap')) return; drawings++; const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
    const parts = raw[figure][side]; [...svg.querySelectorAll('path')].forEach((el, i) => { const r = el.getBBox(), got = [r.x, r.y, r.width, r.height]; if (r.x < vx - 1 || r.y < vy - 1 || r.x + r.width > vx + vw + 1 || r.y + r.height > vy + vh + 1) bad.push(`${side} shape ${i} leaves the drawing`); shapes++;
      if (i >= parts.length) return; const want = union(parts[i][1].map((d) => { const e = scratch.appendChild(document.createElementNS(NS, 'path')); e.setAttribute('d', d); return e.getBBox(); })); if (want.some((v, k) => Math.abs(v - got[k]) > 0.5)) bad.push(`${side} ${parts[i][0]}: ${got.map(Math.round)} should be ${want.map(Math.round)}`); }); });
  scratch.remove(); return { drawings, shapes, bad };
}, [figure, raw]);
for (const [name, figure] of [['Male', 'male'], ['Female', 'female']]) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(5000); let drawings = 0, shapes = 0;
  const look = async (where) => { await p.waitForTimeout(150); const r = await check(p, figure); assert(r.drawings > 0, `no drawing on ${where}`); assert.deepEqual(r.bad, [], `${name}, ${where}`); drawings += r.drawings; shapes += r.shapes; };
  await p.goto('http://localhost:4187/'); await p.getByText('Get started').click(); await p.getByRole('radio', { name, exact: true }).click(); for (const t of ['Continue', 'Continue', 'Start training']) await p.getByText(t).click();
  for (let d = 0; d < 7; d++) { await p.locator('.week button').nth(d).click(); await look(`today, day ${d + 1}`); }
  await p.evaluate(() => (location.hash = 'library')); for (const t of ['Incline dumbbell press', 'Lat pulldown', 'Romanian deadlift', 'Hack squat', 'Cable crunch', 'Standing calf raise']) { await p.locator('input[type=search]').fill(t); await p.locator('.lrow').first().click(); await look(`exercise page, ${t}`); await p.getByLabel('Close').click(); await p.waitForTimeout(260); }
  console.log(`ok: ${name}: ${drawings} drawings, ${shapes} shapes, all in place`); await c.close();
}
await b.close(); process.exit(0);
