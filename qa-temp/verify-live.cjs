const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SCREENS = path.join(__dirname, 'live');
if (!fs.existsSync(SCREENS)) fs.mkdirSync(SCREENS, { recursive: true });

const URL = 'https://sabar-by-simran.vercel.app';

async function liveCheck(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // Verify video exists
  const videoCount = await page.$$eval('video', els => els.length);
  const videoSrc = await page.$eval('video', v => v.getAttribute('src'));
  const videoPaused = await page.$eval('video', v => v.paused);

  // wordmarkCount - standalone text words
  const wordmarkCount = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let count = 0;
    while (walker.nextNode()) {
      const t = walker.currentNode.textContent.trim();
      if (!t) continue;
      const el = walker.currentNode.parentElement;
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const visible = rect.width > 0 && rect.height > 0;
      if (!visible) continue;
      if (/^(Sabr|BY SIMRAN|Sabr by Simran|Sabr By Simran)$/i.test(t)) count++;
    }
    return count;
  });

  const marqueeCount = await page.evaluate(() => {
    const els = document.querySelectorAll('[class*="marquee"], [class*="animate-marquee"]');
    return els.length;
  });

  const docHeight = await page.evaluate(() => document.body.scrollHeight);

  await page.screenshot({ path: path.join(SCREENS, `${label}-hero.png`), fullPage: false });

  const cartButtonCount = (await page.$$('button[aria-label="Open bag"]')).length;

  await browser.close();

  return {
    viewport: `${viewport.width}x${viewport.height}`,
    pageErrors,
    consoleErrors,
    videoCount,
    videoSrc,
    videoPaused,
    cartButtonCount,
    wordmarkCount,
    marqueeCount,
    docHeightPx: docHeight,
    screenshotPath: path.join(SCREENS, `${label}-hero.png`)
  };
}

(async () => {
  const mobile = await liveCheck({ width: 390, height: 844 }, 'mobile');
  const desktop = await liveCheck({ width: 1440, height: 900 }, 'desktop');
  console.log(JSON.stringify({ mobile, desktop }, null, 2));
  process.exit(0);
})();