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

    // Click first product card "Order Now" button
    const orderNowButton = await page.$('button[aria-label*="Add"]:has-text("Order Now")');
    if (!orderNowButton) {
      // Try more specific selector
      const buttons = await page.$$('button');
      for (const btn of buttons) {
        const aria = await btn.getAttribute('aria-label');
        const text = await btn.textContent();
        if (aria && aria.includes('Add') && text.includes('Order Now')) {
          await btn.click();
          break;
        }
      }
    } else {
      await orderNowButton.click();
    }
    await page.waitForTimeout(1500);

    // Check toast
    const toastVisible = await page.$eval('[role="status"]', el => el ? true : false).catch(() => false);
    const toastText = toastVisible ? await page.$eval('[role="status"]', el => el.textContent.trim()) : '';

    // Get badge count after
    const badgeAfter = await page.evaluate(() => {
      const badge = document.querySelector('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]');
      return badge ? badge.textContent.trim() : '0';
    });

    // Wait for drawer to potentially close (toast auto-dismisses)
    await page.waitForTimeout(3000);

    // Click cart button to open drawer
    await page.click('button[aria-label="Open bag"]');
    await page.waitForTimeout(500);

    // Check drawer visible
    const drawerVisibleAfterOpen = await page.$eval('aside[role="dialog"], [class*="CartDrawer"], aside.absolute.inset-y-0', el => el ? true : false).catch(() => false);

    // Find close button in drawer and click
    const closeButton = await page.$('aside[role="dialog"] button[aria-label*="Close" i], aside[role="dialog"] button[aria-label*="Dismiss" i], aside button svg[aria-hidden="true"]');
    let drawerVisibleAfterClose = false;
    if (closeButton) {
      await closeButton.click();
      await page.waitForTimeout(500);
      drawerVisibleAfterClose = await page.$eval('aside[role="dialog"], [class*="CartDrawer"], aside.absolute.inset-y-0', el => el ? true : false).catch(() => false);
    } else {
      // Try pressing Escape
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      drawerVisibleAfterClose = await page.$eval('aside[role="dialog"], [class*="CartDrawer"], aside.absolute.inset-y-0', el => el ? true : false).catch(() => false);
    }

    // Reopen drawer
    await page.click('button[aria-label="Open bag"]');
    await page.waitForTimeout(500);

    // Click "Proceed to checkout" or similar
    const checkoutButton = await page.$('aside[role="dialog"] button:has-text("Proceed"), aside[role="dialog"] a:has-text("Proceed"), aside[role="dialog"] button:has-text("Checkout"), aside[role="dialog"] a:has-text("Checkout")');
    let checkoutUrl = '';
    if (checkoutButton) {
      await checkoutButton.click();
      await page.waitForTimeout(1000);
      checkoutUrl = page.url();
    }

    // Get wordmark count (visible text only)
    const wordmarkCount = await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
      let count = 0;
      const nodeTexts = [];
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent.trim();
        if (text.match(/Sabr by Simran|Sabr By Simran|BY SIMRAN|^Sabr$/i) && text.length < 50) {
          count++;
          nodeTexts.push(text);
        }
      }
      return { count, texts: nodeTexts };
    });

    // Check broken images
    const brokenImageCount = await page.evaluate(() => {
      const images = Array.from(document.images);
      return images.filter(img => !img.complete || img.naturalWidth === 0).length;
    });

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
      drawerVisibleAfterOpen,
      drawerVisibleAfterClose,
      checkoutUrl,
      wordmarkCount: wordmarkCount.count,
      wordmarkTexts: wordmarkCount.texts,
      brokenImageCount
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

  fs.writeFileSync(path.join(__dirname, 'cart-results.json'), JSON.stringify(results, null, 2));

  // Take screenshots
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const page = await browser.newPage();
    await page.setViewportSize(viewport);
    await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Click a product to get toast + open drawer
    const orderNowButton = await page.$('button[aria-label*="Add"]:has-text("Order Now")');
    if (orderNowButton) {
      await orderNowButton.click();
      await page.waitForTimeout(1500);
    }

    // Open cart drawer for screenshot
    await page.click('button[aria-label="Open bag"]');
    await page.waitForTimeout(500);

    const label = viewport.width === 390 ? 'mobile' : 'desktop';
    await page.screenshot({ path: path.join(__dirname, 'screens', `cart-drawer-open-with-toast-${label}.png`), fullPage: true });

    // Close drawer for navbar screenshot
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    // Navbar screenshot
    await page.screenshot({ path: path.join(__dirname, 'screens', `navbar-${label}.png`), fullPage: false, clip: { x: 0, y: 0, width: viewport.width, height: 120 } });

    // Footer screenshot - scroll to bottom
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(__dirname, 'screens', `footer-${label}.png`), fullPage: false, clip: { x: 0, y: viewport.height - 300, width: viewport.width, height: 300 } });

    await page.close();
  }

  await browser.close();
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});