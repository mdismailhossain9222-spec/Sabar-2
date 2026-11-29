import { chromium, webkit } from 'playwright';

const URL = 'https://sabar-by-simran.vercel.app/';

async function runTest() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1
  });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));

  // Video check
  const video = await page.$('video[data-hero-video="true"]');
  const videoState = video ? await page.evaluate(v => ({
    src: v.currentSrc || v.src,
    paused: v.paused,
    currentTime: v.currentTime,
    computedOpacity: parseFloat(getComputedStyle(v).opacity)
  }, video)) : null;

  // Cart button check
  const cartButtons = await page.$$('button[aria-label="Open bag"]');
  const cartButtonCount = cartButtons.length;

  // Wordmark count
  const wordmarkCount = await page.$$eval('*', els =>
    els.filter(el => {
      const text = (el.textContent || '').trim();
      return text.match(/^(Sabr|SABR|BY SIMRAN|Sabr by Simran|Sabr By Simran)$/i) &&
             el.offsetWidth > 0 && el.offsetHeight > 0;
    }).length
  );

  // Marquee count
  const marquee = await page.$('section[aria-label="Brand notes"]');
  const marqueeCount = marquee ? 1 : 0;

  // Card overlay text count
  const cardOverlayText = await page.$$eval('*', els =>
    els.filter(el => {
      const text = (el.textContent || '').trim();
      return text.match(/Nº\s+\d+/) && el.offsetWidth > 0 && el.offsetHeight > 0;
    }).length
  );

  await browser.close();

  return {
    videoCount: video ? 1 : 0,
    videoSrc: videoState?.src || null,
    videoPaused: videoState?.paused || null,
    videoCurrentTime: videoState?.currentTime || null,
    videoOpacity: videoState?.computedOpacity || null,
    cartButtonCount,
    wordmarkCount,
    marqueeCount,
    cardOverlayTextCount: cardOverlayText,
    pageerrors: errors
  };
}

async function runMobileTest() {
  const browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3
  });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));

  // Video check
  const video = await page.$('video[data-hero-video="true"]');
  const videoState = video ? await page.evaluate(v => ({
    src: v.currentSrc || v.src,
    paused: v.paused,
    currentTime: v.currentTime,
    computedOpacity: parseFloat(getComputedStyle(v).opacity)
  }, video)) : null;

  // Cart button check
  const cartButtons = await page.$$('button[aria-label="Open bag"]');
  const cartButtonCount = cartButtons.length;

  // Wordmark count
  const wordmarkCount = await page.$$eval('*', els =>
    els.filter(el => {
      const text = (el.textContent || '').trim();
      return text.match(/^(Sabr|SABR|BY SIMRAN|Sabr by Simran|Sabr By Simran)$/i) &&
             el.offsetWidth > 0 && el.offsetHeight > 0;
    }).length
  );

  // Marquee count
  const marquee = await page.$('section[aria-label="Brand notes"]');
  const marqueeCount = marquee ? 1 : 0;

  // Card overlay text count
  const cardOverlayText = await page.$$eval('*', els =>
    els.filter(el => {
      const text = (el.textContent || '').trim();
      return text.match(/Nº\s+\d+/) && el.offsetWidth > 0 && el.offsetHeight > 0;
    }).length
  );

  await browser.close();

  return {
    videoCount: video ? 1 : 0,
    videoSrc: videoState?.src || null,
    videoPaused: videoState?.paused || null,
    videoCurrentTime: videoState?.currentTime || null,
    videoOpacity: videoState?.computedOpacity || null,
    cartButtonCount,
    wordmarkCount,
    marqueeCount,
    cardOverlayTextCount: cardOverlayText,
    pageerrors: errors
  };
}

async function main() {
  console.log('Testing desktop (1440x900)...');
  const desktop = await runTest();
  console.log('Desktop:', JSON.stringify(desktop, null, 2));

  console.log('\nTesting mobile (390x844)...');
  const mobile = await runMobileTest();
  console.log('Mobile:', JSON.stringify(mobile, null, 2));
}

main().catch(console.error);