const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SCREENS = path.join(__dirname, 'local');
if (!fs.existsSync(SCREENS)) fs.mkdirSync(SCREENS, { recursive: true });

const URL = 'http://localhost:4173';

async function checkHomepage(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // Check video
  const videoCount = await page.$$eval('video', els => els.length);
  const videoSrc = await page.$eval('video', v => v.getAttribute('src'));
  const videoPaused = await page.$eval('video', v => v.paused);

  // Check cart button
  const cartButtonCount = (await page.$$('button[aria-label="Open bag"]')).length;

  // Check product card for overlay text
  const cardOverlayTextCount = await page.$$eval('article', articles => {
    let count = 0;
    articles.forEach(article => {
      const text = article.textContent || '';
      // Check for removed strings
      const removed = [
        "A silhouette of its own", "The new feminine", "The details do the talking", "An edit worth remembering",
        "SIGNATURE", "NEW IN", "LIMITED",
        "EVENINGWEAR / NOIR SILK", "OCCASION / BLUSH SATIN", "TAILORING / ESPRESSO", "TWEED / CRÈME BOUCLÉ",
        "Bias-cut liquid satin with a hand-draped neckline", "A soft rose column, finished with a sculptural bow",
        "Sharp, feminine tailoring in a warm chocolate palette", "Cream bouclé and pearl detailing, made to be kept",
        "Nº 01", "Nº 02", "Nº 03", "Nº 04"
      ];
      removed.forEach(r => {
        if (text.includes(r)) count++;
      });
    });
    return count;
  });

  // Check card description lines
  const cardDescriptionLineCount = await page.$$eval('article p', ps => {
    let count = 0;
    ps.forEach(p => {
      const text = p.textContent || '';
      // Count one-line descriptions that should be removed
      const removed = [
        "Bias-cut liquid satin with a hand-draped neckline.", "A soft rose column, finished with a sculptural bow.",
        "Sharp, feminine tailoring in a warm chocolate palette.", "Cream bouclé and pearl detailing, made to be kept."
      ];
      removed.forEach(r => {
        if (text.includes(r)) count++;
      });
    });
    return count;
  });

  // Check card meta rows
  const cardHasMetaRow = await page.$$eval('article', articles => {
    let found = false;
    articles.forEach(article => {
      const text = article.textContent || '';
      if (text.includes("EVENINGWEAR / NOIR SILK") ||
          text.includes("OCCASION / BLUSH SATIN") ||
          text.includes("TAILORING / ESPRESSO") ||
          text.includes("TWEED / CRÈME BOUCLÉ")) {
        found = true;
      }
    });
    return found;
  });

  // Get visible text inside one product card
  const cardVisibleTexts = await page.$$eval('article', articles => {
    if (articles.length === 0) return [];
    const text = articles[0].textContent || '';
    return text.trim().split('\n').map(t => t.trim()).filter(t => t.length > 0);
  });

  const docHeight = await page.evaluate(() => document.body.scrollHeight);

  await page.screenshot({ path: path.join(SCREENS, `card-cleanup-${label}.png`), fullPage: false });

  await browser.close();

  return {
    viewport: `${viewport.width}x${viewport.height}`,
    pageErrors,
    consoleErrors,
    videoCount,
    videoSrc,
    videoPaused,
    cartButtonCount,
    cardOverlayTextCount,
    cardDescriptionLineCount,
    cardHasMetaRow,
    cardVisibleTexts,
    docHeightPx: docHeight,
    screenshotPath: path.join(SCREENS, `card-cleanup-${label}.png`)
  };
}

async function checkProductDetail(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  await page.goto(`${URL}/product/black-swan`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);

  // Get description text
  const productDescriptionText = await page.$eval('p[class*="leading-[1.9]"]', p => p.textContent).catch(() => '');

  await page.screenshot({ path: path.join(SCREENS, `product-detail-${label}.png`), fullPage: false });

  await browser.close();

  return { pageErrors, consoleErrors, productDescriptionText };
}

async function clickFlow() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 390, height: 844 });

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // Step 1: Click product card image -> navigate to /product/
  await page.click('article');
  await page.waitForTimeout(2000);
  const productUrl = page.url();
  const productDescriptionText = await page.$eval('p[class*="leading-[1.9]"]', p => p.textContent).catch(() => '');

  // Step 2: Click size "M"
  await page.click('button[role="radio"]:has-text("M")');
  await page.waitForTimeout(500);
  const sizeAriaPressed = await page.$eval('button[role="radio"]:has-text("M")', b => b.getAttribute('aria-checked'));

  // Step 3: Click "Add to Bag"
  await page.click('button:has-text("Add to Bag")');
  await page.waitForTimeout(1000);
  const drawerVisibleAfterOpen = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);
  const urlAfterAdd = page.url();

  // Step 4: Click drawer "Proceed to checkout"
  await page.click('aside[role="dialog"] button[aria-label="Proceed to secure checkout"]');
  await page.waitForTimeout(2000);
  const checkoutUrl1 = page.url();

  // Step 5: Return to product detail
  await page.goto(`${URL}/product/black-swan`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.click('button[role="radio"]:has-text("M")');
  await page.waitForTimeout(500);

  // Step 6: Click "Order Now"
  await page.click('button:has-text("Order Now")');
  await page.waitForTimeout(2000);
  const checkoutUrl2 = page.url();
  const drawerOpen = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);

  // Step 7: Check checkout page
  await page.goto(`${URL}/checkout`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  const checkoutPageErrors = [...pageErrors];
  const checkoutConsoleErrors = [...consoleErrors];
  const formFields = await page.$$eval('input, select', els => els.map(el => el.id || el.name || el.type).filter(Boolean));

  await page.screenshot({ path: path.join(SCREENS, `checkout-page.png`), fullPage: false });

  await browser.close();

  return {
    pageErrors,
    consoleErrors,
    productUrl,
    productDescriptionText,
    sizeAriaPressed,
    drawerVisibleAfterOpen,
    urlAfterAdd,
    checkoutUrl1,
    checkoutUrl2,
    drawerOpen,
    checkoutPageErrors,
    checkoutConsoleErrors,
    formFieldsCount: formFields.length,
    formFields
  };
}

(async () => {
  const mobile = await checkHomepage({ width: 390, height: 844 }, 'mobile');
  const desktop = await checkHomepage({ width: 1440, height: 900 }, 'desktop');
  const pd = await checkProductDetail({ width: 1440, height: 900 }, 'desktop');
  const flow = await clickFlow();

  const out = { mobile, desktop, productDetail: pd, clickFlow: flow };
  console.log(JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(__dirname, 'local-results.json'), JSON.stringify(out, null, 2));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });