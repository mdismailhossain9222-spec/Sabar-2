import { chromium } from 'playwright';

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
  page.on('console', msg => {
    console.log(`Console [${msg.type()}]: ${msg.text()}`);
    if (msg.type() === 'error') errors.push(msg.text());
  });

  // Wait for network idle and then additional time
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 5000));

  // Check if React root has content
  const rootContent = await page.$eval('#root', el => el.innerHTML).catch(e => 'ERROR: ' + e.message);
  console.log('Root innerHTML length:', rootContent.length);
  console.log('Root innerHTML preview:', rootContent.slice(0, 500));

  // Check if video exists in DOM
  const videoInDOM = await page.$eval('#root', root =>
    root.querySelectorAll('video').length
  ).catch(e => 'ERROR: ' + e.message);
  console.log('Videos in #root:', videoInDOM);

  // Check if nav exists
  const navInDOM = await page.$eval('#root', root =>
    root.querySelectorAll('nav').length
  ).catch(e => 'ERROR: ' + e.message);
  console.log('Navs in #root:', navInDOM);

  // Check all video elements on page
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
      playsInline: v.playsInline,
      parentTag: v.parentElement?.tagName
    }))
  );
  console.log('All videos:', JSON.stringify(allVideos, null, 2));

  // Check all buttons on page
  const allButtons = await page.$$eval('button', els =>
    els.map(btn => ({
      text: btn.textContent?.trim().slice(0, 50),
      ariaLabel: btn.getAttribute('aria-label'),
      className: btn.className.slice(0, 100),
      parentTag: btn.parentElement?.tagName
    }))
  );
  console.log('All buttons:', JSON.stringify(allButtons, null, 2));

  await browser.close();

  return { errors };
}

runTest().then(r => console.log('\nErrors:', r.errors)).catch(console.error);