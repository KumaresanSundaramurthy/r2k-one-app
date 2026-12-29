const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 'http://localhost:8081';
const OUT = 'C:/Users/Kumar/AppData/Local/Temp/opencode';
const TOKEN = fs.readFileSync(`${OUT}/htok.txt`, 'utf8').trim();

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`try { localStorage.setItem('r2k.auth.token', '${TOKEN}'); } catch (e) {}`);
  const errs = [];
  ctx.on('page', (p) => {
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  });

  const money = async (p) => {
    const t = await p.evaluate(() => document.body.innerText);
    const grab = (label) => (t.match(new RegExp(label + '\\s*\\n?\\s*₹?([\\d.,]+)')) || [])[1] ?? null;
    return {
      subtotal: grab('Subtotal'), taxable: grab('Taxable value'), gst: grab('GST'),
      round: grab('Round off'), total: (t.match(/Total\s*\n?\s*₹\s*([\d.,]+)/) || [])[1] ?? null,
      balance: (t.match(/Balance due[\s\S]{0,40}?₹\s*([\d.,]+)/) || [])[1] ?? null,
    };
  };

  const p = await ctx.newPage();
  await p.goto(BASE + '/modules/invoices/new', { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(7000);

  // customer + two items
  await p.locator('[aria-label="Select customer"]').click();
  await p.waitForTimeout(1200);
  await p.locator('input[placeholder="Search customers…"]').fill('Bug');
  await p.waitForTimeout(1800);
  await p.locator('[aria-label="Bug Fixed by Kumar"]').first().click();
  await p.waitForTimeout(900);
  await p.locator('[aria-label="Add item"]').first().click();
  await p.waitForTimeout(1200);
  await p.locator('input[placeholder="Search product or part number…"]').fill('bearing');
  await p.waitForTimeout(1800);
  await p.locator('[aria-label^="Bearing – 5206"]').first().click();
  await p.waitForTimeout(900);

  console.log('with GST 18%:', JSON.stringify(await money(p)));

  // GST slab 18 -> 5 through the item sheet
  await p.locator('[aria-label="Edit Bearing – 5206 2RS"]').click();
  await p.waitForTimeout(900);
  await p.locator('[role="button"][aria-label="GST 5 percent"]').click();
  await p.waitForTimeout(700);
  console.log('item sheet after 5%:', JSON.stringify(await money(p)));
  await p.screenshot({ path: `${OUT}/v_inv_sheet_gst5.png` });
  await p.locator('[aria-label="Done editing item"]').click();
  await p.waitForTimeout(800);

  // Without GST segment
  await p.locator('[aria-label="Without GST invoice"]').click();
  await p.waitForTimeout(900);
  console.log('without GST:', JSON.stringify(await money(p)));
  await p.screenshot({ path: `${OUT}/v_inv_without_gst.png` });
  await p.locator('[aria-label="Regular GST invoice"]').click();
  await p.waitForTimeout(900);
  console.log('back to regular:', JSON.stringify(await money(p)));

  // calendar: move the invoice date, due date should keep the same net gap
  const before = await p.evaluate(() => document.body.innerText);
  console.log('dates before ->', (before.match(/INVOICE DATE\s*\n\s*([^\n]+)[\s\S]*?DUE DATE\s*\n\s*([^\n]+)/) || []).slice(1, 3));
  await p.locator('[aria-label*="Invoice date"]').click();
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/v_inv_calendar.png` });
  await p.locator('[role="button"][aria-label="15 December 2026"]').click();
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => document.body.innerText);
  console.log('dates after  ->', (after.match(/INVOICE DATE\s*\n\s*([^\n]+)[\s\S]*?DUE DATE\s*\n\s*([^\n]+)/) || []).slice(1, 3));
  console.log('gap label    ->', (after.match(/Net \d+ days|Due today/) || [])[0]);
  await p.screenshot({ path: `${OUT}/v_inv_after_date.png` });

  await p.close();

  // list pagination on the biggest tab (84 cancelled)
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '/modules/invoices', { waitUntil: 'load', timeout: 90000 });
  await p2.waitForTimeout(7000);
  await p2.locator('[aria-label="Choose date range"]').click();
  await p2.waitForTimeout(800);
  await p2.getByText('Current FY', { exact: true }).first().click();
  await p2.waitForTimeout(2600);
  await p2.locator('[aria-label="Cancelled invoices"]').first().click();
  await p2.waitForTimeout(3000);
  const countRows = async () => p2.evaluate(() => document.querySelectorAll('[aria-label^="Invoice INV-"]').length);
  console.log('cancelled page 1 rows:', await countRows());
  for (let i = 0; i < 3; i++) {
    await p2.evaluate(() => {
      const sc = [...document.querySelectorAll('*')].filter((el) => {
        const cs = getComputedStyle(el);
        return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 40;
      }).sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
      if (sc) sc.scrollTop = sc.scrollHeight;
    });
    await p2.waitForTimeout(2200);
  }
  console.log('after scrolling:', await countRows(), 'rows');
  await p2.screenshot({ path: `${OUT}/v_inv_cancelled.png` });
  await p2.close();

  console.log('console errors:', errs.length, errs.slice(0, 6));
  await ctx.close();
  await browser.close();
})().catch((e) => { console.error('FORM FLOW FAIL:', e.message); process.exit(1); });
