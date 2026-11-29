import { chromium, webkit } from 'playwright';
import fs from 'fs';
import path from 'path';

const URL = 'https://sabar-by-simran.vercel.app/';
const OUT_DIR = path.join(process.cwd(), 'qa-live-logo');

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR);

async function checkLogo(page, name) {
  const logoImgs = await page.$$('img[src*="logo.jpeg"]');
  const wordmarks = await page.$$eval('*', els =>
    els.filter(el => {
      const text = (el.textContent || '').trim();
      return text.match(/^(Sabr|SABR|BY SIMRAN|Sabr by Simran|Sabr By Simran)$/i) &&
             el.offsetWidth > 0 && el.offsetHeight > 0;
    }).map(el => el.outerHTML)
  );
  const brokenImgs = await page.$$eval('img', imgs =>
    imgs.filter(img => !img.complete || img.naturalWidth === 0).map(img => img.src)
  );
  return { logoCount: logoImgs.length, wordmarkCount: wordmarks.length, wordmarks, brokenImages: brokenImgs };
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));

  // Check desktop navbar
  console.log('=== DESKTOP NAVBAR ===');
  const navbar = await checkLogo(page, 'navbar');
  console.log(JSON.stringify(navbar, null, 2));
  await page.screenshot({ path: path.join(OUT_DIR, 'desktop-navbar.png'), fullPage: false });

  // Check loading screen
  console.log('\n=== LOADING SCREEN ===');
  await page.reload({ waitUntil: 'networkidle' });
  await new Promise(r => setTimeout(r, 500));
  const loading = await checkLogo(page, 'loading');
  console.log(JSON.stringify(loading, null, 2));
  await page.screenshot({ path: path.join(OUT_DIR, 'loading-screen.png'), fullPage: true });

  // Check homepage brand section
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));
  await page.waitForSelector('#collection');
  await page.evaluate(() => document.getElementById('collection')?.scrollIntoView());
  await new Promise(r => setTimeout(r, 1000));
  console.log('\n=== BRAND SECTION ===');
  const brand = await checkLogo(page, 'brand');
  console.log(JSON.stringify(brand, null, 2));
  await page.screenshot({ path: path.join(OUT_DIR, 'brand-section.png'), fullPage: false });

  // Check footer
  console.log('\n=== FOOTER ===');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await new Promise(r => setTimeout(r, 1000));
  const footer = await checkLogo(page, 'footer');
  console.log(JSON.stringify(footer, null, 2));
  await page.screenshot({ path: path.join(OUT_DIR, 'footer.png'), fullPage: false });

  // Check mobile navbar
  console.log('\n=== MOBILE NAVBAR ===');
  await browser.close();
  const mobileBrowser = await webkit.launch({ headless: true });
  const mobileContext = await mobileBrowser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));
  const mobileNavbar = await checkLogo(mobilePage, 'mobile-navbar');
  console.log(JSON.stringify(mobileNavbar, null, 2));
  await mobilePage.screenshot({ path: path.join(OUT_DIR, 'mobile-navbar.png'), fullPage: true });

  // Check product detail
  await mobilePage.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));
  const productLinks = await mobilePage.$$('a[href*="/product/"]');
  if (productLinks.length > 0) {
    await productLinks[0].click();
    await new Promise(r => setTimeout(r, 2000));
    console.log('\n=== PRODUCT DETAIL ===');
    const product = await checkLogo(mobilePage, 'product');
    console.log(JSON.stringify(product, null, 2));
    await mobilePage.screenshot({ path: path.join(OUT_DIR, 'product-detail.png'), fullPage: false });
  }

  await mobileBrowser.close();
  console.log('\nDONE');
}

main().catch(console.error);