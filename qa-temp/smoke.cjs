const { chromium } = require('playwright');

async function runSmoke(viewport) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage({ viewport });
  const pageErrors = [];
  const consoleErrors = [];

  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  try {
    await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Video checks
    const videoCount = await page.locator('video').count();
    const videoSrc = videoCount > 0 ? await page.locator('video').first().getAttribute('src') : null;
    const videoPaused = videoCount > 0 ? await page.locator('video').first().evaluate(v => v.paused) : null;
    const videoComputedOpacity = videoCount > 0 ? await page.locator('video').first().evaluate(v => window.getComputedStyle(v).opacity) : null;

    // Cart button count
    const cartButtonCount = await page.locator('[aria-label="Open bag"]').count();

    // Old wordmark count (text "Sabr" or "SABR" or "BY SIMRAN" etc)
    const oldWordmarkCount = await page.locator('text=/Sabr|SABR|BY SIMRAN|Sabr by Simran|Sabr By Simran/i').count();

    // Marquee count
    const marqueeCount = await page.locator('.animate-marquee, [class*="marquee"]').count();

    // Document height
    const docHeightPx = await page.evaluate(() => document.body.scrollHeight);

    await browser.close();

    return {
      viewport,
      pageErrors,
      consoleErrors,
      videoCount,
      videoSrc,
      videoPaused,
      videoComputedOpacity: videoComputedOpacity ? parseFloat(videoComputedOpacity) : null,
      cartButtonCount,
      oldWordmarkCount,
      marqueeCount,
      docHeightPx
    };
  } catch (e) {
    await browser.close();
    return { viewport, error: e.message };
  }
}

(async () => {
  const mobile = await runSmoke({ width: 390, height: 844 });
  const desktop = await runSmoke({ width: 1440, height: 900 });
  console.log(JSON.stringify({ mobile, desktop }, null, 2));
})();