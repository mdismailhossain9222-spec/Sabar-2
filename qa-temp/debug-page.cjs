const { chromium } = require('playwright');

async function debugPage(viewport, label) {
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

  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);

  // Get full HTML
  const html = await page.content();

  // Check for cart button in HTML
  const hasCartButton = html.includes('aria-label="Open bag"');
  const hasWordmark = html.includes('Wordmark') || html.includes('logo.jpeg');

  // Find all buttons
  const buttons = await page.$$eval('button', els =>
    els.map(el => ({
      text: el.textContent.trim().slice(0, 50),
      className: el.className,
      ariaLabel: el.getAttribute('aria-label')
    }))
  );

  // Find all a tags
  const links = await page.$$eval('a', els =>
    els.map(el => ({
      text: el.textContent.trim().slice(0, 50),
      href: el.getAttribute('href')
    }))
  );

  await browser.close();

  console.log(`\n=== ${label} (${viewport.width}x${viewport.height}) ===`);
  console.log('Page errors:', errors);
  console.log('Console errors:', consoleErrors);
  console.log('Has cart button in HTML:', hasCartButton);
  console.log('Has Wordmark/logo in HTML:', hasWordmark);
  console.log('\nButtons:');
  buttons.filter(b => b.text || b.ariaLabel).forEach(b => console.log('  ', b));
  console.log('\nLinks (first 20):');
  links.slice(0, 20).forEach(l => console.log('  ', l));
}

async function main() {
  await debugPage({ width: 390, height: 844 }, 'mobile');
  await debugPage({ width: 1440, height: 900 }, 'desktop');
}

main().catch(err => console.error(err));