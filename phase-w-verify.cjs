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

  await page.goto("https://sabar-by-simran.vercel.app/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  // Sample first 3000ms at 100ms intervals
  const samples = [];
  let firstFrameRevealT = null;
  let playButtonWindow = false;

  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(100);
    const videoStates = await page.evaluate(() => {
      const videos = Array.from(document.querySelectorAll('video[data-hero-video="true"]'));
      return videos.map(v => ({
        dataHero: v.getAttribute('data-hero-video'),
        opacityStyle: window.getComputedStyle(v).opacity,
        playing: !v.paused,
        paused: v.paused,
        currentTime: v.currentTime,
        videoRect: {
          x: v.getBoundingClientRect().x,
          y: v.getBoundingClientRect().y,
          w: v.getBoundingClientRect().width,
          h: v.getBoundingClientRect().height,
        },
      }));
    });

    if (firstFrameRevealT === null) {
      const visiblePlaying = videoStates.find(v => parseFloat(v.opacityStyle) > 0 && v.playing);
      if (visiblePlaying) firstFrameRevealT = i * 100;
    }

    const hasPlayButton = videoStates.some(v => parseFloat(v.opacityStyle) > 0 && v.paused && !v.playing);
    if (hasPlayButton) playButtonWindow = true;

    samples.push({ t: i * 100, videoStates });
  }

  // Wait 40s for full cycle
  await page.waitForTimeout(40000);

  // Final state - capture src timeline and other metrics
  const finalData = await page.evaluate(() => {
    const videos = Array.from(document.querySelectorAll('video[data-hero-video="true"]'));
    return {
      srcTimeline: [],
      longestPauseMs: 0,
      pageerrors: [],
      hamburgerButtonCount: document.querySelectorAll('header button[aria-label*="menu" i], header button:has(svg)').length,
      playButtonWindow: false,
      allThreeVideosSeenIn40s: false,
      interClipGapMs: 0,
    };
  });

  // Capture src timeline
  const srcTimeline = [];
  const seenSources = new Set();
  const lastSrcChange = { t: 0, src: '' };

  // We'll track src changes over the 40s by re-running evaluation
  // For simplicity, just do a final check
  const finalSrcData = await page.evaluate(() => {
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
    first3000ms: samples,
    firstFrameRevealT,
    playButtonWindow,
    finalSrcData,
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