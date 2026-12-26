// Opens every main screen in a real browser, at phone and desktop width, and fails when two blocks touch:
// stacked neighbours with under 4px between them where one has a visible edge (a field, a chip row, a card).
// Needs the local stack running: pnpm db, pnpm network, pnpm web. Usage: pnpm check:ui
import { chromium } from 'playwright';

const BASE = process.env.CHECK_URL ?? 'http://127.0.0.1:3100';
const WIDTHS = [['desktop', { width: 1440, height: 1000 }], ['phone', { width: 402, height: 874 }]];

async function signIn(page) {
  await page.goto(`${BASE}/more`, { waitUntil: 'networkidle' });
  await page.getByTestId('handle-input').fill('alice.test');
  await page.getByTestId('sign-in').click();
  await page.waitForURL(/2583/, { timeout: 60000 });
  await page.locator('input[type="password"]').fill('alice-pass');
  await page.keyboard.press('Enter');
  const allow = page.getByRole('button', { name: /authorize|accept|allow/i }).first();
  await allow.waitFor({ timeout: 60000 });
  await allow.click();
  await page.waitForURL((url) => url.href.startsWith(BASE), { timeout: 60000 });
}

/** Gives the test account a library, so screens that need one have something to show. Returns a title to open. */
async function prepare(page) {
  return page.evaluate(async () => {
    const get = async (path) => (await fetch(path)).json();
    const library = await get('/api/library');
    const picks = [...(await get('/api/recommend?media=anime')).picks, ...(await get('/api/recommend?media=anime&offset=10')).picks];
    if ((library.items ?? []).length < 9) {
      for (const [i, pick] of picks.slice(0, 10).entries()) {
        await fetch(`/api/titles/${pick.title.id}/entry`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'completed', progress: pick.title.total ?? 0, score: 7 + (i % 4), review: null }) });
      }
      const manga = (await get('/api/recommend?media=manga')).picks;
      for (const pick of manga.slice(0, 2)) {
        await fetch(`/api/titles/${pick.title.id}/entry`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'inProgress', progress: 1, score: null, review: null }) });
      }
    }
    const first = picks[0]?.title;
    return first ? { id: first.id, word: first.title.split(' ')[0] } : null;
  });
}

function touching() {
  const seen = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && c.display !== 'none' && !['fixed', 'absolute', 'sticky'].includes(c.position); };
  const boxed = (e) => { const c = getComputedStyle(e); const bg = c.backgroundColor; return ['INPUT', 'TEXTAREA', 'BUTTON'].includes(e.tagName) || parseFloat(c.borderTopWidth) > 0 || parseFloat(c.borderBottomWidth) > 0 || (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent'); };
  // Whether the block's own top or bottom edge is something drawn, looking a few levels in.
  const edged = (e, bottom) => { let cur = e; for (let i = 0; i < 6; i++) { if (boxed(cur)) return true; const kids = [...cur.children].filter(seen); const k = bottom ? kids[kids.length - 1] : kids[0]; if (!k) return false; const a = cur.getBoundingClientRect(); const b = k.getBoundingClientRect(); if (Math.abs(bottom ? a.bottom - b.bottom : a.top - b.top) > 1) return false; cur = k; } return boxed(cur); };
  const name = (e) => `${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}]` : ''}.${[...e.classList].filter((c) => c !== 'pf-box' && c !== 'pf-pressable').slice(0, 2).join('.')}`;
  const out = new Set();
  for (const parent of document.querySelectorAll('main, main *')) {
    if (parent.closest('button, a, [role="tablist"], [role="radiogroup"]')) continue;
    const kids = [...parent.children].filter(seen);
    for (let i = 0; i + 1 < kids.length; i++) {
      const a = kids[i]; const b = kids[i + 1];
      // Rows of one list are meant to sit together.
      if (a.className === b.className || (a.tagName === 'LI' && b.tagName === 'LI')) continue;
      const ra = a.getBoundingClientRect(); const rb = b.getBoundingClientRect();
      const gap = rb.top - ra.bottom;
      if (gap < -1 || gap >= 4) continue;
      if (Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) < 8) continue;
      if (!edged(a, true) && !edged(b, false)) continue;
      out.add(`${Math.round(gap)}px between ${name(a)} and ${name(b)}, inside ${name(parent)}`);
    }
  }
  return [...out];
}

const browser = await chromium.launch();
let bad = 0;
try {
  for (const [label, viewport] of WIDTHS) {
    const page = await (await browser.newContext({ viewport })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page);
    const title = await prepare(page);
    const paths = ['/', '/discover', '/discover/3x3', '/my-fiction', '/more', '/import/crunchyroll', '/discover/tag/comedy', ...(title ? [`/search?q=${encodeURIComponent(title.word)}`, `/title/${title.id}`] : [])];
    for (const path of paths) {
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      const found = await page.evaluate(touching);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (wide > 0) found.push(`the page is ${wide}px wider than the screen`);
      for (const e of errors.splice(0)) found.push(`page error: ${e}`);
      bad += found.length;
      for (const f of found) console.log(`${label} ${path}: ${f}`);
    }
    await page.context().close();
  }
} finally {
  await browser.close();
}
console.log(bad ? `check-ui: ${bad} problems` : 'check-ui: every screen is clean');
process.exit(bad ? 1 : 0);
