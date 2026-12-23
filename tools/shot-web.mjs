// usage: node shot.mjs <url> <out.png> [width] [height] [scheme] [tapTestId]
import { chromium } from 'playwright';
const [url, out, w = '402', h = '874', scheme = 'light', tap] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: +w < 768, isMobile: +w < 768 });
const p = await ctx.newPage();
const errors = [];
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(url, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
if (tap) for (const id of tap.split(',')) { await p.getByTestId(id).click(); await p.waitForTimeout(300); }
await p.screenshot({ path: out });
console.log(JSON.stringify({ url: p.url(), title: await p.title(), added: await p.getByTestId('added-count').textContent().catch(() => null), errors }));
await b.close();
