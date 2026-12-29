const { chromium } = require('playwright');
const fs = require('fs');

const BASE = 'http://localhost:8081';
const OUT = 'C:/Users/Kumar/AppData/Local/Temp/opencode';
const TOKEN = process.argv[2] || '';
const MODE = process.argv[3] || 'draft'; // draft | save | list

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`try { localStorage.setItem('r2k.auth.token', '${TOKEN}'); } catch (e) {}`);

  const posts = [];
  ctx.on('request', (r) => {
    if (r.method() === 'POST' && /invoices\/(addInvoice|updateInvoice|deleteInvoice|recordInvoicePayment)/.test(r.url())) {
      posts.push({ url: r.url(), body: r.postData() });
    }
  });
  ctx.on('response', async (r) => {
    if (r.request().method() === 'POST' && /invoices\/(addInvoice|updateInvoice|deleteInvoice)/.test(r.url())) {
      let body = '';
      try { body = (await r.text()).slice(0, 1200); } catch {}
      console.log('POST RESPONSE', r.url().split('/').pop(), r.status(), body);
    }
  });
  ctx.on('page', (p) => {
    p.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
    p.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 400)));
  });

  const scrollBottom = async (p) => {
    await p.evaluate(() => {
      let best = null;
      document.querySelectorAll('*').forEach((el) => {
        const cs = getComputedStyle(el);
        if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 40) {
          if (!best || el.scrollHeight > best.scrollHeight) best = el;
        }
      });
      if (best) best.scrollTop = best.scrollHeight;
    });
    await p.waitForTimeout(800);
  };

  const step = async (name, fn) => {
    try { await fn(); console.log('OK', name); }
    catch (e) { console.log('FAIL', name, String(e).slice(0, 300)); throw e; }
  };

  const p = await ctx.newPage();

  if (MODE === 'list') {
    await p.goto(BASE + '/modules/invoices', { waitUntil: 'load', timeout: 90000 });
    await p.waitForTimeout(8000);
    // open date sheet and pick Current FY
    await step('open date sheet', async () => {
      await p.locator('[aria-label="Choose date range"]').click();
      await p.waitForTimeout(900);
    });
    await step('pick Current FY', async () => {
      await p.getByText('Current FY', { exact: true }).first().click();
      await p.waitForTimeout(3500);
    });
    await p.screenshot({ path: `${OUT}/v_inv_index_fy.png` });
    console.log('BODY:', (await p.evaluate(() => document.body.innerText)).slice(0, 900).replace(/\n+/g, ' | '));
    await p.close();
    await browser.close();
    return;
  }

  await p.goto(BASE + '/modules/invoices/new', { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(8000);

  await step('open customer picker', async () => {
    await p.locator('[aria-label="Select customer"]').click();
    await p.waitForTimeout(1200);
  });
  await step('search customer', async () => {
    const inp = p.locator('input[placeholder="Search customers…"]');
    await inp.fill('Bug');
    await p.waitForTimeout(1800);
    await p.screenshot({ path: `${OUT}/v_inv_customer_sheet.png` });
  });
  await step('pick customer', async () => {
    await p.locator('[aria-label="Bug Fixed by Kumar"]').first().click();
    await p.waitForTimeout(1000);
  });

  await step('open product picker', async () => {
    await p.locator('[aria-label="Add item"]').first().click();
    await p.waitForTimeout(1200);
  });
  await step('search + pick product 1', async () => {
    const inp = p.locator('input[placeholder="Search product or part number…"]');
    await inp.fill('bearing');
    await p.waitForTimeout(1800);
    await p.screenshot({ path: `${OUT}/v_inv_product_sheet.png` });
    await p.locator('[aria-label^="Bearing"]').first().click();
    await p.waitForTimeout(1000);
  });
  await step('add product 2', async () => {
    await p.locator('[aria-label="Add another item"]').click();
    await p.waitForTimeout(1200);
    const inp = p.locator('input[placeholder="Search product or part number…"]');
    await inp.fill('oil');
    await p.waitForTimeout(1800);
    await p.locator('[aria-label^="140 Grade"]').first().click().catch(async () => {
      // fall back to the first result row
      await p.locator('input[placeholder="Search product or part number…"]').press('Enter');
    });
    await p.waitForTimeout(1200);
  });

  await p.screenshot({ path: `${OUT}/v_inv_form_items.png` });

  await step('edit first item qty', async () => {
    const editBtns = p.locator('[aria-label^="Edit "]');
    console.log('edit buttons:', await editBtns.count());
    await editBtns.first().click();
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}/v_inv_item_sheet.png` });
    await p.locator('[aria-label="Increase quantity"]').click();
    await p.waitForTimeout(500);
    await p.locator('[aria-label="Done editing item"]').click();
    await p.waitForTimeout(700);
  });

  await scrollBottom(p);
  await p.screenshot({ path: `${OUT}/v_inv_form_bottom_items.png` });

  if (MODE === 'draft') {
    await step('save draft', async () => {
      await p.locator('[aria-label="Save as draft"]').click();
      await p.waitForTimeout(4500);
    });
    console.log('after draft url:', p.url());
    await p.screenshot({ path: `${OUT}/v_inv_after_save.png` });
  } else if (MODE === 'save') {
    await step('enter amount + pick mode', async () => {
      await p.locator('[aria-label="Amount received"]').fill('300');
      await p.waitForTimeout(700);
    });
    await p.screenshot({ path: `${OUT}/v_inv_form_payment.png` });
    await step('save invoice', async () => {
      await p.locator('[aria-label="Save invoice"]').click();
      await p.waitForTimeout(12000);
    });
    console.log('after save url:', p.url());
    await p.screenshot({ path: `${OUT}/v_inv_after_save.png` });
  }

  fs.writeFileSync(`${OUT}/v_inv_posts.json`, JSON.stringify(posts, null, 2));
  await p.close();
  await browser.close();
})().catch((e) => { console.error('FLOW FAIL:', e.message); process.exit(1); });
