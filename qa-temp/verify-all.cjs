const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SCREENS = path.join(__dirname, 'screens');
if (!fs.existsSync(SCREENS)) fs.mkdirSync(SCREENS, { recursive: true });

async function testCart(viewport, label) {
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

  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);

  const cartButtonCount = (await page.$$('button[aria-label="Open bag"]')).length;

  const badgeBefore = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]');
    return b ? b.textContent.trim() : '0';
  });

  // Click first product "Order Now"
  await page.click('button[aria-label*="Add"]');
  await page.waitForTimeout(1200);

  // Toast: target the toast element (animate-toast-in), not preloader
  const toast = await page.$('.animate-toast-in');
  const toastVisible = !!toast;
  const toastText = toast ? (await toast.textContent()).trim() : '';
  const toastAriaLive = toast ? await toast.getAttribute('aria-live') : '';

  const badgeAfter = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]');
    return b ? b.textContent.trim() : '0';
  });

  // Screenshot with drawer open + toast visible (drawer auto-opens on add)
  await page.screenshot({ path: path.join(SCREENS, `cart-drawer-open-with-toast-${label}.png`), fullPage: false });

  const drawerVisibleAfterOpen = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);

  // Click drawer Close
  await page.click('aside[role="dialog"] button[aria-label="Close shopping bag"]');
  await page.waitForTimeout(600);
  const drawerVisibleAfterClose = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);

  // Reopen
  await page.click('button[aria-label="Open bag"]');
  await page.waitForTimeout(600);

  // Proceed to checkout
  let checkoutUrl = '';
  const proceed = await page.$('aside[role="dialog"] button[aria-label="Proceed to secure checkout"]');
  if (proceed) {
    await proceed.click();
    await page.waitForTimeout(1500);
    checkoutUrl = page.url();
  }

  // Wordmark + broken image counts (on homepage)
  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2500);

  const wordmarkCount = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let count = 0;
    const hits = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const t = node.textContent.trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const visible = rect.width > 0 && rect.height > 0;
      if (!visible) continue;
      if (/^(Sabr|BY SIMRAN|Sabr by Simran|Sabr By Simran)$/i.test(t)) {
        count++;
        hits.push(t);
      }
    }
    return { count, hits };
  });

  const brokenImageCount = await page.evaluate(() =>
    Array.from(document.images).filter(img => !img.complete || img.naturalWidth === 0).length
  );

  // Navbar + footer screenshots
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SCREENS, `navbar-${label}.png`), fullPage: false, clip: { x: 0, y: 0, width: viewport.width, height: 140 } });

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SCREENS, `footer-${label}.png`), fullPage: false, clip: { x: 0, y: viewport.height - 340, width: viewport.width, height: 340 } });

  await browser.close();

  return {
    viewport: `${viewport.width}x${viewport.height}`,
    pageErrors,
    consoleErrors,
    cartButtonCount,
    drawerVisibleAfterOpen,
    drawerVisibleAfterClose,
    toastVisible,
    toastText,
    toastAriaLive,
    badgeBefore,
    badgeAfter,
    checkoutUrl,
    wordmarkCount: wordmarkCount.count,
    wordmarkHits: wordmarkCount.hits,
    brokenImageCount
  };
}

(async () => {
  const mobile = await testCart({ width: 390, height: 844 }, 'mobile');
  const desktop = await testCart({ width: 1440, height: 900 }, 'desktop');
  const out = { mobile, desktop };
  console.log(JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(__dirname, 'cart-results-final.json'), JSON.stringify(out, null, 2));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
