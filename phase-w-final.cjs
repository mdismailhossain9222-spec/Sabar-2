const { chromium, webkit } = require("playwright");

const devices = [
  { name: "webkit-iphone14-390x844", browser: webkit, viewport: { width: 390, height: 844 }, context: { isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1" } },
  { name: "chromium-pixel5-393x851", browser: chromium, viewport: { width: 393, height: 851 }, context: { isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 10; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36" } },
  { name: "chromium-desktop-1440x900", browser: chromium, viewport: { width: 1440, height: 900 } },
];

async function testDevice(dev, index) {
  const { name, browser, viewport, context } = dev;
  const b = await browser.launch();
  const page = await b.newContext({
    ...context,
    viewport,
  }).then((ctx) => ctx.newPage());

  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("https://sabar-by-simran.vercel.app/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  // Track src changes over 40s
  const srcTimeline = [];
  const seenSources = new Set();
  let lastVisibleSrc = null;
  let hamburgerButtonCount = 0;

  for (let i = 0; i < 400; i++) {
    await page.waitForTimeout(100);
    const data = await page.evaluate(() => {
      const videos = Array.from(document.querySelectorAll('video[data-hero-video="true"]'));
      const visible = videos.find(v => parseFloat(window.getComputedStyle(v).opacity) > 0 && !v.paused);
      return {
        visibleSrc: visible ? (visible.currentSrc || visible.src) : null,
        hamburgerCount: document.querySelectorAll('header button[aria-label*="menu" i], header button:has(svg)').length,
      };
    });

    if (data.visibleSrc && data.visibleSrc !== lastVisibleSrc) {
      srcTimeline.push({ t: i * 100, src: data.visibleSrc });
      lastVisibleSrc = data.visibleSrc;
    }

    if (i === 0) {
      hamburgerButtonCount = data.hamburgerCount;
    }
  }

  const finalData = await page.evaluate(() => {
    const videos = Array.from(document.querySelectorAll('video[data-hero-video="true"]'));
    return videos.map(v => ({
      src: v.currentSrc || v.src,
      opacity: window.getComputedStyle(v).opacity,
      playing: !v.paused,
      paused: v.paused,
      currentTime: v.currentTime,
    }));
  });

  console.log(`=== ${name} ===`);
  console.log(JSON.stringify({
    srcTimeline,
    hamburgerButtonCount,
    finalVideoStates: finalData,
    pageerrors: errors,
  }, null, 2));

  await page.screenshot({ path: `/tmp/qa-phase-w/hero-${name}-200ms.png`, fullPage: true });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `/tmp/qa-phase-w/hero-${name}-1000ms.png`, fullPage: true });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `/tmp/qa-phase-w/hero-${name}-10000ms.png`, fullPage: true });
  await page.waitForTimeout(30000);
  await page.screenshot({ path: `/tmp/qa-phase-w/hero-${name}-40000ms.png`, fullPage: true });

  await b.close();
}

(async () => {
  require("fs").mkdirSync("/tmp/qa-phase-w", { recursive: true });
  for (let i = 0; i < devices.length; i++) {
    await testDevice(devices[i], i);
  }
})();