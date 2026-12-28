// Visual pass. Usage: npm run build && node tests/shots.mjs <outDir>
import { chromium } from 'playwright-core'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path';
const out = process.argv[2] ?? 'shots', T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/json' };
const srv = createServer(async (q, r) => { const p = decodeURI(q.url.split('?')[0]); try { const b = await readFile(join('dist', p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': T[p === '/' ? '.html' : extname(p)] ?? 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(4179);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
const mk = async (o) => { const c = await b.newContext({ deviceScaleFactor: 1, serviceWorkers: 'block', ...o }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await p.goto('http://localhost:4179/'); return p; };
const snap = async (p, n, full = false) => { await p.waitForTimeout(250); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errs.push(`${n} overflows by ${o}px`); await p.screenshot({ path: `${out}/${n}.png`, fullPage: full }); };
const go = async (p, h) => { await p.evaluate((x) => (location.hash = x), h); };
const p = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await snap(p, '01-welcome'); await p.getByText('Get started').click(); await snap(p, '02-about', true); await p.getByLabel('First name').fill('Sam'); await p.getByText('Continue').click(); await p.getByText('Continue').click(); await snap(p, '03-week', true); await p.getByText('Start training').click();
await snap(p, '04-today', true); await go(p, 'progress'); await snap(p, '05-empty');
await go(p, 'you'); await p.getByRole('switch', { name: 'Sample data' }).click(); await snap(p, '06-you', true);
for (const h of ['progress', 'plan', 'library', 'history']) { await go(p, h); await snap(p, '07-' + h, true); }
await go(p, 'plan'); await p.locator('.daycard').first().click(); await p.getByText('Edit', { exact: true }).first().click(); await snap(p, '08-day', true);
await go(p, 'library'); await p.getByText('Overhead cable triceps extension').first().click(); await snap(p, '09-exercise'); await p.getByLabel('Close').click();
await go(p, 'today'); await p.locator('.week button').first().click(); await snap(p, '10-today-data'); await p.getByText('Start workout').click(); await snap(p, '11-live', true); await p.getByText('Log set').click(); await p.getByText('Log set').click(); await p.getByText('Log set').click(); await snap(p, '12-rest');
await p.getByRole('button', { name: 'Cardio', exact: true }).click(); await snap(p, '13-cardio'); await p.getByRole('button', { name: 'Finish', exact: true }).click(); await snap(p, '14-finish');
const d = await mk({ viewport: { width: 1280, height: 860 }, colorScheme: 'dark' }); await d.getByText('Get started').click(); await d.getByText('Continue').click(); await d.getByText('Continue').click(); await d.getByText('Start training').click(); await go(d, 'you'); await d.getByRole('switch', { name: 'Sample data' }).click();
for (const h of ['today', 'progress', 'plan']) { await go(d, h); await snap(d, '20-dark-' + h); } await go(d, 'today'); await d.locator('.week button').first().click(); await d.getByText('Start workout').click(); await snap(d, '21-dark-live');
const s = await mk({ viewport: { width: 340, height: 680 } }); await s.getByText('Get started').click(); await s.getByText('Continue').click(); await s.getByText('Continue').click(); await s.getByText('Start training').click(); await s.locator('.week button').nth(2).click(); await snap(s, '30-small'); await s.getByText('Start workout').click(); await snap(s, '31-small-live');
console.log(errs.length ? errs : 'no errors, no overflow'); await b.close(); srv.close();
