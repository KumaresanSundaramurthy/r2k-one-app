const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 'http://localhost:8081';
const OUT = 'C:/Users/Kumar/AppData/Local/Temp/opencode';
const TOKEN = process.argv[2] || '';

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  async function page_(ctxInit, label) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    ctx.on('page', p => {
      p.on('console', m => { if (m.type() === 'error') errors.push(`[${label}] console: ${m.text().slice(0, 300)}`); });
      p.on('pageerror', e => errors.push(`[${label}] pageerror: ${String(e).slice(0, 300)}`));
    });
    if (ctxInit) await ctx.addInitScript(ctxInit);
    return ctx;
  }

  // ── 1) logged-out: expect the login screen ──
  let ctx = await page_(null, 'login');
  let p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: `${OUT}/v_login.png` });
  console.log('login url:', p.url());
  await ctx.close();

  // ── 2) seeded session: dashboard + stock ──
  const init = `try { localStorage.setItem('r2k.auth.token', '${TOKEN}'); } catch (e) {}`;
  ctx = await page_(init, 'authed');
  p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(9000); // boot -> session -> slide -> dashboard fetches
  await p.screenshot({ path: `${OUT}/v_dashboard.png` });
  console.log('dashboard url:', p.url());

  // stock tab via direct route (verifies the stock screen design renders)
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '/stock', { waitUntil: 'load', timeout: 90000 });
  await p2.waitForTimeout(6000);
  await p2.screenshot({ path: `${OUT}/v_stock.png` });
  console.log('stock url:', p2.url());
  await p2.close();

  // scrolled dashboard: verify dock never hides content at the bottom
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUT}/v_dash_bottom.png` });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(600);

  // dock click test: from home, tap the Moves tab item
  const dock = await p.$('[aria-label="Moves"]');
  if (dock) { await dock.click(); await p.waitForTimeout(3500); }
  await p.screenshot({ path: `${OUT}/v_dockclick.png` });
  console.log('after dock click url:', p.url());
  await ctx.close();

  await browser.close();
  fs.writeFileSync(`${OUT}/v_errors.txt`, errors.join('\n') || 'no console errors');
  console.log('errors captured:', errors.length);
})().catch(e => { console.error('HARNESS FAIL:', e.message); process.exit(1); });
