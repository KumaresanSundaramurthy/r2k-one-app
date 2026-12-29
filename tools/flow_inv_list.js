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

  const p = await ctx.newPage();
  await p.goto(BASE + '/modules/invoices', { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(7000);

  // widen the range so every tab has data
  await p.locator('[aria-label="Choose date range"]').click();
  await p.waitForTimeout(800);
  await p.getByText('Current FY', { exact: true }).first().click();
  await p.waitForTimeout(3000);

  const snap = async (label) => {
    const txt = await p.evaluate(() => document.body.innerText);
    const footer = (txt.match(/(\d+) invoices? shown/) || [])[0] ?? '(no footer)';
    const pills = (txt.match(/Paid|Partial|Issued|Draft|Cancelled/g) || []).length;
    console.log(`[${label}] ${footer}`);
    return txt;
  };

  const clickTab = async (name) => {
    await p.locator(`[aria-label="${name} invoices"]`).first().click();
    await p.waitForTimeout(2600);
  };

  await clickTab('Paid');
  await snap('tab Paid');
  await p.screenshot({ path: `${OUT}/v_inv_tab_paid.png` });

  await clickTab('Drafts');
  const drafts = await snap('tab Drafts');
  console.log('drafts contain Draft pill:', /Draft/.test(drafts), '| DRAFT- labels:', (drafts.match(/DRAFT-\d+/g) || []).slice(0, 3));
  await p.screenshot({ path: `${OUT}/v_inv_tab_drafts.png` });

  await clickTab('Cancelled');
  await snap('tab Cancelled');

  await clickTab('Pending');
  await snap('tab Pending');

  // stat tile tap -> should select the matching tab
  await p.locator('[aria-label="Paid invoices"]').first().click();
  await p.waitForTimeout(2600);
  await snap('stat Paid tap');

  await clickTab('All');

  // search
  await p.locator('[aria-label="Search invoices"]').fill('Santhosh');
  await p.waitForTimeout(2800);
  const searched = await snap('search Santhosh');
  console.log('search shows Santhosh only:', /Santhosh/.test(searched));
  await p.screenshot({ path: `${OUT}/v_inv_search.png` });
  await p.locator('[aria-label="Clear search"]').click();
  await p.waitForTimeout(2400);

  // customer filter
  await p.locator('[aria-label="Filter by customer"]').click();
  await p.waitForTimeout(1500);
  await p.locator('input[placeholder="Search customers…"]').fill('Santhosh');
  await p.waitForTimeout(2000);
  await p.locator('[aria-label="Santhosh"]').first().click();
  await p.waitForTimeout(2800);
  await snap('customer filter');
  await p.screenshot({ path: `${OUT}/v_inv_customer_filter.png` });

  // pay mode filter on top of the customer filter (aria-label targets the sheet row, not a card chip)
  await p.locator('[aria-label="Filter by payment mode"]').click();
  await p.waitForTimeout(1200);
  await p.locator('[role="button"][aria-label="UPI"]').first().click();
  await p.waitForTimeout(2800);
  await snap('customer + UPI mode');
  await p.screenshot({ path: `${OUT}/v_inv_mode_filter.png` });

  // clear everything
  await p.locator('[aria-label="Filter by customer"]').click();
  await p.waitForTimeout(1200);
  await p.getByText('All customers', { exact: true }).first().click();
  await p.waitForTimeout(2400);
  await p.locator('[aria-label="Filter by payment mode"]').click();
  await p.waitForTimeout(1200);
  await p.getByText('Any payment mode', { exact: true }).first().click();
  await p.waitForTimeout(2600);
  await snap('cleared');

  // pay status sheet
  await p.locator('[aria-label="Filter by payment status"]').click();
  await p.waitForTimeout(1200);
  await p.getByText('Partially paid', { exact: true }).first().click();
  await p.waitForTimeout(2800);
  await snap('pay status = partially paid');
  await p.screenshot({ path: `${OUT}/v_inv_paystatus.png` });

  // date sheet -> today only (exercises a different preset)
  await p.locator('[aria-label="Filter by payment status"]').click();
  await p.waitForTimeout(1200);
  await p.getByText('Any payment status', { exact: true }).first().click();
  await p.waitForTimeout(2400);
  await p.locator('[aria-label="Choose date range"]').click();
  await p.waitForTimeout(1000);
  await p.locator('[role="button"][aria-label="This Month"]').first().click();
  await p.waitForTimeout(2800);
  await snap('range = this month');
  await p.screenshot({ path: `${OUT}/v_inv_this_month.png` });

  console.log('console errors:', errs.length, errs.slice(0, 5));
  await p.close();
  await ctx.close();
  await browser.close();
})().catch((e) => { console.error('LIST FLOW FAIL:', e.message); process.exit(1); });
