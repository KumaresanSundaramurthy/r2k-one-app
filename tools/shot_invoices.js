const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 'http://localhost:8081';
const OUT = 'C:/Users/Kumar/AppData/Local/Temp/opencode';
const TOKEN = process.argv[2] || '';
const ONLY = process.argv[3] || '';

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`try { localStorage.setItem('r2k.auth.token', '${TOKEN}'); } catch (e) {}`);
  ctx.on('page', (p) => {
    p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${p.url().split('/').pop()}] console: ${m.text().slice(0, 400)}`); });
    p.on('pageerror', (e) => errors.push(`[${p.url().split('/').pop()}] pageerror: ${String(e).slice(0, 400)}`));
  });

  const scrollInfo = async (p) => p.evaluate(() => {
    const out = [];
    document.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 20) {
        out.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), sh: el.scrollHeight, ch: el.clientHeight });
      }
    });
    return out;
  });

  async function scrollInner(p, y) {
    await p.evaluate((top) => {
      let best = null;
      document.querySelectorAll('*').forEach((el) => {
        const cs = getComputedStyle(el);
        if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 40) {
          if (!best || el.scrollHeight > best.scrollHeight) best = el;
        }
      });
      if (best) best.scrollTop = top === -1 ? best.scrollHeight : top;
    }, y);
    await p.waitForTimeout(900);
  }

  /* 1) invoice list */
  if (!ONLY || ONLY === 'list') {
    const p = await ctx.newPage();
    await p.goto(BASE + '/modules/invoices', { waitUntil: 'load', timeout: 90000 });
    await p.waitForTimeout(8000);
    console.log('list url:', p.url(), 'scrollables:', JSON.stringify(await scrollInfo(p)));
    await p.screenshot({ path: `${OUT}/v_inv_index.png` });
    await p.close();
  }

  /* 2) new invoice form */
  if (!ONLY || ONLY === 'new') {
    const p = await ctx.newPage();
    await p.goto(BASE + '/modules/invoices/new', { waitUntil: 'load', timeout: 90000 });
    await p.waitForTimeout(8000);
    console.log('new url:', p.url(), 'scrollables:', JSON.stringify(await scrollInfo(p)));
    await p.screenshot({ path: `${OUT}/v_inv_form_top.png` });
    await scrollInner(p, -1);
    await p.screenshot({ path: `${OUT}/v_inv_form_bottom.png` });
    await p.close();
  }

  /* 3) edit invoice 461 */
  if (!ONLY || ONLY === 'edit') {
    const p = await ctx.newPage();
    await p.goto(BASE + '/modules/invoices/461', { waitUntil: 'load', timeout: 90000 });
    await p.waitForTimeout(8000);
    console.log('edit url:', p.url(), 'scrollables:', JSON.stringify(await scrollInfo(p)));
    await p.screenshot({ path: `${OUT}/v_inv_edit_top.png` });
    await scrollInner(p, -1);
    await p.screenshot({ path: `${OUT}/v_inv_edit_bottom.png` });
    await p.close();
  }

  await ctx.close();
  await browser.close();
  fs.writeFileSync(`${OUT}/v_inv_errors.txt`, errors.join('\n') || 'no console errors');
  console.log('errors captured:', errors.length);
  if (errors.length) console.log(errors.slice(0, 12).join('\n'));
})().catch((e) => { console.error('HARNESS FAIL:', e.message); process.exit(1); });
