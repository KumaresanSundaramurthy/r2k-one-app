/* Renders design/mockup.html to PNGs with Playwright (Chromium headless).
   Outputs: design/invoice-{index,form-top,form-bottom}.png (full-bleed 780x1688)
            design/invoice-overview.png (presentation board)               */
const { chromium } = require('playwright');
const path = require('path');
const { pathToFileURL } = require('url');

(async () => {
  const dir = __dirname;
  const html = pathToFileURL(path.join(dir, 'mockup.html')).href;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 2 });
  await page.goto(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  // board overview
  await page.screenshot({ path: path.join(dir, 'invoice-overview.png'), fullPage: true });

  // individual full-bleed screens
  const ids = ['screen-index', 'screen-form-top', 'screen-form-bottom'];
  const names = ['invoice-index', 'invoice-form-top', 'invoice-form-bottom'];
  await page.addStyleTag({ content: `
    body { padding: 0 !important; background: #FAF8F5 !important; }
    .frame { gap: 0 !important; }
    .cap { display: none !important; }
    .board { gap: 0 !important; }
    .screen { border-radius: 0 !important; box-shadow: none !important; }
  ` });
  for (let i = 0; i < ids.length; i++) {
    await page.locator('#' + ids[i]).screenshot({ path: path.join(dir, names[i] + '.png') });
  }
  await browser.close();
  console.log('rendered mockups');
})().catch(e => { console.error(e); process.exit(1); });
