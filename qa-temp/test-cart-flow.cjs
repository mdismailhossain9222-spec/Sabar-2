const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const consoleErrors = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  
  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  // Initial badge count
  const badgeBefore = await page.locator('[aria-label="Open bag"] span').textContent().catch(() => '0');
  console.log('Badge before:', badgeBefore);

  // Click "Order Now" on first product card
  await page.locator('button:has-text("Order Now")').first().click();
  await page.waitForTimeout(1000);

  // Check toast
  const toastVisible = await page.locator('[role="status"][aria-live="polite"]').isVisible().catch(() => false);
  const toastText = toastVisible ? await page.locator('[role="status"][aria-live="polite"]').textContent() : null;
  console.log('Toast visible:', toastVisible);
  console.log('Toast text:', toastText);

  // Check badge after
  const badgeAfter = await page.locator('[aria-label="Open bag"] span').textContent().catch(() => '0');
  console.log('Badge after:', badgeAfter);

  // Click cart button to open drawer
  await page.locator('[aria-label="Open bag"]').click();
  await page.waitForTimeout(500);
  
  const drawerVisible = await page.locator('[role="dialog"][aria-modal="true"]').isVisible().catch(() => false);
  console.log('Drawer visible after click:', drawerVisible);

  // Close drawer - use the X button in header, not the backdrop
  await page.locator('[aria-label="Close shopping bag"]:has(svg)').click();
  await page.waitForTimeout(500);
  
  const drawerClosed = !(await page.locator('[role="dialog"][aria-modal="true"]').isVisible().catch(() => false));
  console.log('Drawer closed:', drawerClosed);

  // Re-open drawer and click "Proceed to checkout"
  await page.locator('[aria-label="Open bag"]').click();
  await page.waitForTimeout(500);
  
  await page.locator('button:has-text("Proceed to secure checkout")').click();
  await page.waitForTimeout(1000);
  
  const finalUrl = page.url();
  console.log('Final URL:', finalUrl);
  console.log('Contains /checkout:', finalUrl.includes('/checkout'));
  
  console.log('Console errors:', consoleErrors);
  
  await browser.close();
}

run();
