import { chromium } from 'playwright';

async function testRoute(browser, url, name) {
  const page = await browser.newPage();
  const errors = [];
  const consoleErrors = [];

  page.on('console', m => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', e => {
    errors.push(e.message + '\n' + e.stack);
  });
  page.on('requestfailed', r => {
    if (!r.url().includes('favicon')) {
      errors.push(`REQFAIL: ${r.url()} - ${r.failure()?.errorText}`);
    }
  });

  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    const bodyText = await page.locator('body').innerText();
    const videoCount = await page.locator('video').count();
    await page.screenshot({ path: `diag-${name}.png`, fullPage: true });

    return { name, url, bodyTextLength: bodyText.length, videoCount, errors, consoleErrors };
  } catch (e) {
    return { name, url, bodyTextLength: 0, videoCount: 0, errors: [e.message], consoleErrors };
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();

const routes = [
  { url: 'https://sabar-by-simran.vercel.app/', name: 'home' },
  { url: 'https://sabar-by-simran.vercel.app/product/black-swan', name: 'product' },
  { url: 'https://sabar-by-simran.vercel.app/checkout', name: 'checkout' },
];

const results = [];
for (const route of routes) {
  console.log(`\n=== Testing ${route.name} ===`);
  const result = await testRoute(browser, route.url, route.name);
  results.push(result);
  console.log(`BODY_TEXT_LENGTH: ${result.bodyTextLength}`);
  console.log(`VIDEO_COUNT: ${result.videoCount}`);
  console.log(`ERRORS: ${result.errors.length}`);
  result.errors.forEach(e => console.log('[ERROR]', e));
  result.consoleErrors.forEach(e => console.log('[CONSOLE ERROR]', e));
}

await browser.close();

console.log('\n=== SUMMARY ===');
results.forEach(r => {
  console.log(`${r.name}: body=${r.bodyTextLength} videos=${r.videoCount} errors=${r.errors.length}`);
});