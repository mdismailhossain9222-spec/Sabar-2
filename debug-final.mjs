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

// Task A: Currency pill
const page = await browser.newPage();
await page.goto('https://sabar-by-simran.vercel.app/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const svgInPill = await page.evaluate(() => {
  const el = Array.from(document.querySelectorAll('div,button,span,svg')).find(x => x.textContent?.trim() === 'AED' && x.querySelectorAll('*').length < 3);
  return el ? el.querySelectorAll('svg').length : -1;
});
console.log('[A] svg in AED pill:', svgInPill);

// Check dropdown behavior
const dropdownBefore = await page.locator('[role=menu], [role=listbox]').count();
await page.evaluate(() => {
  const els = Array.from(document.querySelectorAll('button, div'));
  els.find(e => e.textContent?.trim() === 'AED')?.click();
});
await page.waitForTimeout(500);
const dropdownAfter = await page.locator('[role=menu], [role=listbox]').count();
console.log('[A] dropdown before/after click:', dropdownBefore, '/', dropdownAfter);

// Task B: Product card overlap
const cardsOverlap = await page.evaluate(() => {
  return Array.from(document.querySelectorAll('article, [data-product-card]')).map((c, i) => {
    const para = c.querySelector('p'), btn = c.querySelector('button');
    if (!para || !btn) return `card${i}: missing`;
    const pR = para.getBoundingClientRect(), bR = btn.getBoundingClientRect();
    return `card${i}: overlap=${pR.bottom > bR.top}, paraBottom=${pR.bottom.toFixed(1)}, btnTop=${bR.top.toFixed(1)}`;
  });
});
console.log('[B]', cardsOverlap);

// Task D: Videos initial state
const vidsInitial = await page.evaluate(() => Array.from(document.querySelectorAll('video')).map(v => ({
  src: v.src.split('/').pop(), ct: +v.currentTime.toFixed(2), dur: +v.duration.toFixed(1), paused: v.paused, err: v.error?.code ?? null
})));
console.log('[D] initial videos:', JSON.stringify(vidsInitial));

await page.waitForTimeout(15000);

const vidsAfter = await page.evaluate(() => Array.from(document.querySelectorAll('video')).map(v => ({
  src: v.src.split('/').pop(), ct: +v.currentTime.toFixed(2), paused: v.paused
})));
console.log('[D] after 15s:', JSON.stringify(vidsAfter));

// Task C: Product page buttons
await page.goto('https://sabar-by-simran.vercel.app/product/black-swan', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const addBtn = await page.locator('button:has-text("ADD TO CART")').boundingBox().catch(() => null);
const chkBtn = await page.locator('button:has-text("Checkout")').boundingBox().catch(() => null);
const overlapButtons = addBtn && chkBtn ? (addBtn.x + addBtn.width > chkBtn.x + 2) && Math.abs(addBtn.y - chkBtn.y) < 20 : false;
console.log('[C] addBtn:', addBtn, 'chkBtn:', chkBtn, 'overlap:', overlapButtons);

// Task C: Checkout Place Order
await page.goto('https://sabar-by-simran.vercel.app/checkout', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const poBtn = await page.locator('button:has-text("Place Order")').boundingBox().catch(() => null);
const bodyLen = (await page.locator('body').innerText()).length;
console.log('[C] PlaceOrder:', poBtn, 'bodyLen:', bodyLen);
console.log('[C] height>=50:', poBtn ? poBtn.height >= 50 : 'missing');

await browser.close();

console.log('\n=== SUMMARY ===');
results.forEach(r => {
  console.log(`${r.name}: body=${r.bodyTextLength} videos=${r.videoCount} errors=${r.errors.length}`);
});
const allErrors = results.flatMap(r => r.errors);
console.log(`TOTAL PAGEERRORS: ${allErrors.length}`);
if (allErrors.length > 0) {
  allErrors.forEach(e => console.log('[PAGEERROR]', e));
}