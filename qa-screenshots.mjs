import { chromium, webkit } from 'playwright';
import fs from 'fs';
import path from 'path';

const URL = 'https://sabar-by-simran.vercel.app/';
const OUT_DIR = path.join(process.cwd(), 'qa-phase-final');

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR);

const contexts = [
  { name: 'desktop-navbar', browser: chromium, viewport: { width: 1440, height: 900 }, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', isMobile: false },
  { name: 'mobile-navbar', browser: webkit, viewport: { width: 390, height: 844 }, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15', isMobile: true, hasTouch: true },
  { name: 'loading-screen', browser: webkit, viewport: { width: 390, height: 844 }, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15', isMobile: true, hasTouch: true },
  { name: 'footer', browser: chromium, viewport: { width: 1440, height: 900 }, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', isMobile: false },
  { name: 'brand-section', browser: chromium, viewport: { width: 1440, height: 900 }, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', isMobile: false },
];

async function main() {
  for (const ctx of contexts) {
    const browser = await ctx.browser.launch({ headless: true });
    const context = await browser.newContext({
      viewport: ctx.viewport,
      userAgent: ctx.ua,
      isMobile: ctx.isMobile,
      hasTouch: ctx.hasTouch || false,
      deviceScaleFactor: ctx.isMobile ? 3 : 1
    });
    const page = await context.newPage();
    
    await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
    
    if (ctx.name === 'loading-screen') {
      // Wait for loading screen to appear then capture
      await page.waitForSelector('img[src="/logo.jpeg"]', { timeout: 5000 });
      await new Promise(r => setTimeout(r, 500));
    } else if (ctx.name === 'footer') {
      // Scroll to footer
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await new Promise(r => setTimeout(r, 1000));
    } else if (ctx.name === 'brand-section') {
      // Scroll to brand section (collection)
      await page.waitForSelector('#collection', { timeout: 5000 });
      await page.evaluate(() => document.getElementById('collection')?.scrollIntoView());
      await new Promise(r => setTimeout(r, 1000));
    } else {
      await new Promise(r => setTimeout(r, 2000));
    }
    
    const filename = `${ctx.name}.png`;
    const screenshotPath = path.join(OUT_DIR, filename);
    await page.screenshot({ path: screenshotPath, fullPage: ctx.name !== 'loading-screen' });
    const stats = fs.statSync(screenshotPath);
    console.log(`Screenshot: ${screenshotPath} (${stats.size} bytes)`);
    await browser.close();
  }
}

main().catch(console.error);
