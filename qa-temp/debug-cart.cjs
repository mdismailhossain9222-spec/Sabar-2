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

  // Find all buttons
  const buttons = await page.$$eval('button', els =>
    els.map(el => ({
      text: el.textContent.trim().slice(0, 50),
      className: el.className,
      ariaLabel: el.getAttribute('aria-label')
    }))
  );

  // Find all links
  const links = await page.$$eval('a', els =>
    els.map(el => ({
      text: el.textContent.trim().slice(0, 50),
      href: el.getAttribute('href')
    }))
  );

  // Check cart button
  const cartButton = await page.$('button[aria-label="Open bag"]');

  // Scroll down to collection
  await page.evaluate(() => window.scrollTo(0, 1000));
  await page.waitForTimeout(1000);

  const buttonsAfterScroll = await page.$$eval('button', els =>
    els.map(el => ({
      text: el.textContent.trim().slice(0, 50),
      className: el.className,
      ariaLabel: el.getAttribute('aria-label')
    }))
  );

  await browser.close();

  console.log(`\n=== ${label} (${viewport.width}x${viewport.height}) ===`);
  console.log('Cart button exists:', !!cartButton);
  console.log('\nButtons (initial):');
  buttons.filter(b => b.text).forEach(b => console.log('  ', b));
  console.log('\nButtons (after scroll):');
  buttonsAfterScroll.filter(b => b.text).forEach(b => console.log('  ', b));
}

async function main() {
  await debugCart({ width: 390, height: 844 }, 'mobile');
  await debugCart({ width: 1440, height: 900 }, 'desktop');
}

main().catch(err => console.error(err));