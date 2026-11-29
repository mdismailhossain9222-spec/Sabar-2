const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SCREENS = path.join(__dirname, 'live');
if (!fs.existsSync(SCREENS)) fs.mkdirSync(SCREENS, { recursive: true });

const URL = 'https://sabar-by-simran.vercel.app';

(async () => {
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

  const badgeBefore = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]');
    return b ? b.textContent.trim() : '0';
  });

  // Step 1: click "Order Now" -> auto-opens drawer + toast
  await page.click('button[aria-label*="Add"]');
  await page.waitForTimeout(1500);

  const toastVisible = !!await page.$('.animate-toast-in');
  const badgeAfter = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]');
    return b ? b.textContent.trim() : '0';
  });

  // Screenshot drawer+toast (drawer auto-opened by add)
  await page.screenshot({ path: path.join(SCREENS, 'cart-drawer-open.png'), fullPage: false });

  // Drawer is open now from add-to-cart -> measure
  const drawerVisibleAfterAdd = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);

  // Close drawer
  await page.click('aside[role="dialog"] button[aria-label="Close shopping bag"]');
  await page.waitForTimeout(700);
  const drawerVisibleAfterClose = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);

  // Step: click [aria-label="Open bag"]
  await page.click('button[aria-label="Open bag"]');
  await page.waitForTimeout(700);
  const drawerVisibleAfterOpen = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);

  // Click Proceed to checkout
  const proceed = await page.$('aside[role="dialog"] button[aria-label="Proceed to secure checkout"]');
  let checkoutUrl = '';
  if (proceed) {
    await proceed.click();
    await page.waitForTimeout(2500);
    checkoutUrl = page.url();
  }

  // Footer screenshot from homepage
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SCREENS, 'footer.png'), fullPage: false, clip: { x: 0, y: 844 - 340, width: 390, height: 340 } });

  await browser.close();

  console.log(JSON.stringify({ pageErrors, consoleErrors, badgeBefore, badgeAfter, toastVisible, drawerVisibleAfterAdd, drawerVisibleAfterOpen, drawerVisibleAfterClose, checkoutUrl }, null, 2));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });