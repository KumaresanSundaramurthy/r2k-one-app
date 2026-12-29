const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 'http://localhost:8081';
const OUT = 'C:/Users/Kumar/AppData/Local/Temp/opencode';
const TOKEN = fs.readFileSync(`${OUT}/htok.txt`, 'utf8').trim();

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`try { localStorage.setItem('r2k.auth.token', '${TOKEN}'); } catch (e) {}`);
  const pages = [];
  ctx.on('request', (r) => {
    const m = r.url().match(/getPageDetails\/103\/(\d+)/);
    if (m) pages.push(m[1]);
  });

  const p = await ctx.newPage();
  await p.goto(BASE + '/modules/invoices', { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(7000);
  await p.locator('[aria-label="Choose date range"]').click();
  await p.waitForTimeout(800);
  await p.getByText('Current FY', { exact: true }).first().click();
  await p.waitForTimeout(2600);
  pages.length = 0;
  await p.locator('[aria-label="Cancelled invoices"]').first().click();
  await p.waitForTimeout(3000);
  console.log('after tab click, pages requested:', pages.join(', '));

  for (let i = 0; i < 12; i++) {
    await p.evaluate(() => {
      const sc = [...document.querySelectorAll('*')].filter((el) => {
        const cs = getComputedStyle(el);
        return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 40;
      }).sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
      if (sc) sc.scrollTop = sc.scrollHeight;
    });
    await p.waitForTimeout(1400);
  }
  console.log('all pages requested:', pages.join(', '));
  const txt = await p.evaluate(() => document.body.innerText);
  console.log('footer text:', (txt.match(/\d+ invoices? shown|Keep scrolling for more/) || [])[0]);
  await p.screenshot({ path: `${OUT}/v_inv_pagination.png` });

  await p.close();
  await ctx.close();
  await browser.close();
})().catch((e) => { console.error('PAGER FAIL:', e.message); process.exit(1); });
