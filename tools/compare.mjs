// usage: node compare.mjs <left.png> <right.png> <out.png> [leftLabel] [rightLabel]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const data = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64');
const [l, r, out, ll = 'web', rl = 'iOS'] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 860, height: 930 }, deviceScaleFactor: 1.5 });
await p.setContent(`<body style="margin:0;background:#888;font:14px system-ui;display:flex;gap:16px;padding:12px">
${[[l, ll], [r, rl]].map(([f, t]) => `<div><div style="color:#fff;padding-bottom:4px">${t}</div><img src="${data(f)}" style="width:402px;display:block"></div>`).join('')}</body>`);
await p.waitForLoadState('networkidle');
await p.screenshot({ path: out });
await b.close();
