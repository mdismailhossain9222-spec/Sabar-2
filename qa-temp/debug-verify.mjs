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
  await new Promise(r => setTimeout(r, 5000));

  // Debug: find all video elements
  const allVideos = await page.$$eval('video', els =>
    els.map(v => ({
      src: v.currentSrc || v.src,
      className: v.className,
      dataHeroVideo: v.getAttribute('data-hero-video'),
      paused: v.paused,
      currentTime: v.currentTime,
      computedOpacity: parseFloat(getComputedStyle(v).opacity),
      autoPlay: v.autoPlay,
      loop: v.loop,
      muted: v.muted,
      playsInline: v.playsInline
    }))
  );
  console.log('All videos:', JSON.stringify(allVideos, null, 2));

  // Debug: find all buttons with cart-like aria-labels
  const allButtons = await page.$$eval('button', els =>
    els.map(btn => ({
      text: btn.textContent?.trim().slice(0, 50),
      ariaLabel: btn.getAttribute('aria-label'),
      className: btn.className.slice(0, 100)
    }))
  );
  console.log('All buttons:', JSON.stringify(allButtons, null, 2));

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

  // Card overlay text count (Nº chips)
  const cardOverlayText = await page.$$eval('*', els =>
    els.filter(el => {
      const text = (el.textContent || '').trim();
      return text.match(/Nº\s+\d+/) && el.offsetWidth > 0 && el.offsetHeight > 0;
    }).length
  );

  await browser.close();

  return {
    allVideos,
    allButtons,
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
  await new Promise(r => setTimeout(r, 5000));

  // Debug: find all video elements
  const allVideos = await page.$$eval('video', els =>
    els.map(v => ({
      src: v.currentSrc || v.src,
      className: v.className,
      dataHeroVideo: v.getAttribute('data-hero-video'),
      paused: v.paused,
      currentTime: v.currentTime,
      computedOpacity: parseFloat(getComputedStyle(v).opacity),
      autoPlay: v.autoPlay,
      loop: v.loop,
      muted: v.muted,
      playsInline: v.playsInline
    }))
  );
  console.log('Mobile all videos:', JSON.stringify(allVideos, null, 2));

  // Debug: find all buttons with cart-like aria-labels
  const allButtons = await page.$$eval('button', els =>
    els.map(btn => ({
      text: btn.textContent?.trim().slice(0, 50),
      ariaLabel: btn.getAttribute('aria-label'),
      className: btn.className.slice(0, 100)
    }))
  );
  console.log('Mobile all buttons:', JSON.stringify(allButtons, null, 2));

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
    allVideos,
    allButtons,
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