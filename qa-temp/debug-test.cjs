const { chromium } = require('playwright');

async function testViewport(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('video', { timeout: 10000 });
  await page.waitForTimeout(2000);

  // Find all links with href="#collection"
  const links = await page.$$eval('a[href="#collection"]', els =>
    els.map(el => ({
      text: el.textContent.trim(),
      href: el.getAttribute('href'),
      className: el.className,
      tagName: el.tagName
    }))
  );

  await browser.close();

  console.log(`\n=== ${label} (${viewport.width}x${viewport.height}) ===`);
  console.log(JSON.stringify(links, null, 2));
}

async function main() {
  await testViewport({ width: 390, height: 844 }, 'mobile');
  await testViewport({ width: 1440, height: 900 }, 'desktop');
}

main().catch(err => console.error(err));