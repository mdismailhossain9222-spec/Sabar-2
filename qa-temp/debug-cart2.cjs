const { chromium } = require('playwright');

async function debugCart(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);

  // Click first Order Now button
  const orderNowButton = await page.$('button[aria-label*="Add"]:has-text("Order Now")');
  if (orderNowButton) {
    console.log('Clicking Order Now...');
    await orderNowButton.click();
    await page.waitForTimeout(2000);
  }

  // Check all toasts
  const toasts = await page.$$('[role="status"]');
  console.log(`Toasts found: ${toasts.length}`);
  for (const toast of toasts) {
    const text = await toast.textContent();
    console.log('Toast text:', text);
    const ariaLive = await toast.getAttribute('aria-live');
    console.log('Toast aria-live:', ariaLive);
  }

  // Check badge
  const badge = await page.$eval('button[aria-label="Open bag"] span[class*="bg-"][class*="text-"]', el => el.textContent.trim()).catch(() => 'none');
  console.log('Badge:', badge);

  // Open drawer
  await page.click('button[aria-label="Open bag"]');
  await page.waitForTimeout(500);

  // Check drawer content
  const drawer = await page.$('aside[role="dialog"]');
  if (drawer) {
    const drawerHtml = await drawer.innerHTML();
    console.log('Drawer HTML (first 2000):', drawerHtml.slice(0, 2000));

    // Find all buttons in drawer
    const drawerButtons = await drawer.$$('button');
    console.log('Drawer buttons:', drawerButtons.length);
    for (const btn of drawerButtons) {
      const text = await btn.textContent();
      const aria = await btn.getAttribute('aria-label');
      console.log('  Button:', text.trim().slice(0, 50), '| aria-label:', aria);
    }

    // Find all links in drawer
    const drawerLinks = await drawer.$$('a');
    console.log('Drawer links:', drawerLinks.length);
    for (const link of drawerLinks) {
      const text = await link.textContent();
      const href = await link.getAttribute('href');
      console.log('  Link:', text.trim().slice(0, 50), '| href:', href);
    }
  }

  await browser.close();
}

async function main() {
  await debugCart({ width: 1440, height: 900 }, 'desktop');
}

main().catch(err => console.error(err));