const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function testCart(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  const errors = [];
  const consoleErrors = [];

  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  try {
    await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Check cart button exists
    const cartButton = await page.$('button[aria-label="Open bag"]');
    const cartButtonCount = cartButton ? 1 : 0;

    // Get initial badge count
    const badgeBefore = await page.evaluate(() => {
      const badge = document.querySelector('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]');
      return badge ? badge.textContent.trim() : '0';
    });

    // Click first product card "Order Now" button (this also opens drawer via openCart())
    const orderNowButton = await page.$('button[aria-label*="Add"]');
    if (!orderNowButton) {
      throw new Error('Add to cart button not found');
    }
    await orderNowButton.click();
    await page.waitForTimeout(1500);

    // Check toast
    const toast = await page.$('[role="status"]');
    const toastVisible = !!toast;
    const toastText = toast ? (await toast.textContent()).trim() : '';
    const toastAriaLive = toast ? await toast.getAttribute('aria-live') : '';

    // Get badge count after
    const badgeAfter = await page.evaluate(() => {
      const badge = document.querySelector('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]');
      return badge ? badge.textContent.trim() : '0';
    });

    // Wait for toast auto-dismiss (~2.5s)
    await page.waitForTimeout(3000);

    // Close drawer first (it opened automatically when we clicked Order Now)
    const closeButton = await page.$('aside[role="dialog"] button[aria-label="Close shopping bag"]');
    if (closeButton) {
      await closeButton.click();
      await page.waitForTimeout(500);
    }

    // Verify drawer closed
    const drawerClosed = await page.$eval('aside[role="dialog"]', el => false).catch(() => true);

    // Now click [aria-label="Open bag"] to open drawer
    await page.click('button[aria-label="Open bag"]');
    await page.waitForTimeout(500);

    const drawerVisibleAfterOpen = await page.$eval('aside[role="dialog"]', el => el ? true : false).catch(() => false);

    // Click Drawer Close button
    const closeBtn = await page.$('aside[role="dialog"] button[aria-label="Close shopping bag"]');
    if (closeBtn) {
      await closeBtn.click();
      await page.waitForTimeout(500);
    }

    const drawerVisibleAfterClose = await page.$eval('aside[role="dialog"]', el => el ? true : false).catch(() => false);

    // Reopen drawer
    await page.click('button[aria-label="Open bag"]');
    await page.waitForTimeout(500);

    // Check if drawer is visible again
    const drawerReopened = await page.$eval('aside[role="dialog"]', el => el ? true : false).catch(() => false);

    // Click "Proceed to secure checkout"
    const proceedButton = await page.$('aside[role="dialog"] button[aria-label="Proceed to secure checkout"]');
    let checkoutUrl = '';
    if (proceedButton) {
      await proceedButton.click();
      await page.waitForTimeout(2000);
      checkoutUrl = page.url();
    }

    await browser.close();

    return {
      viewport: `${viewport.width}x${viewport.height}`,
      pageErrors: errors,
      consoleErrors: consoleErrors,
      cartButtonCount,
      badgeBefore,
      badgeAfter,
      toastVisible,
      toastText,
      toastAriaLive,
      drawerVisibleAfterOpen,
      drawerVisibleAfterClose,
      drawerReopened,
      proceedButton: !!proceedButton,
      checkoutUrl
    };
  } catch (e) {
    await browser.close();
    throw e;
  }
}

async function main() {
  console.log('Testing mobile viewport (390x844)...');
  const mobile = await testCart({ width: 390, height: 844 }, 'mobile');

  console.log('Testing desktop viewport (1440x900)...');
  const desktop = await testCart({ width: 1440, height: 900 }, 'desktop');

  const results = { mobile, desktop };

  console.log('\n=== RESULTS ===');
  console.log(JSON.stringify(results, null, 2));

  fs.writeFileSync(path.join(__dirname, 'cart-results-final.json'), JSON.stringify(results, null, 2));

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});