import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

page.on('console', m => console.log('[CONSOLE]', m.type(), m.text()));
page.on('pageerror', e => console.log('[PAGEERROR]', e.message, '\n', e.stack));

await page.goto('https://sabar-by-simran.vercel.app/', { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(5000);

const videos = await page.locator('video').count();
console.log('[VIDEO_COUNT]', videos);

for (let i = 0; i < videos; i++) {
  const video = page.locator('video').nth(i);
  const src = await video.getAttribute('src');
  const className = await video.getAttribute('class');
  const style = await video.getAttribute('style');
  console.log(`[VIDEO_${i}] src="${src}" class="${className}" style="${style}"`);
}

// Check for crossfade: opacity transitions
const videoElements = await page.locator('video').all();
for (let i = 0; i < videoElements.length; i++) {
  const computedStyle = await videoElements[i].evaluate(el => {
    const style = window.getComputedStyle(el);
    return {
      opacity: style.opacity,
      zIndex: style.zIndex,
      transition: style.transition
    };
  });
  console.log(`[COMPUTED_${i}]`, computedStyle);
}

await page.screenshot({ path: 'diag-video-check.png', fullPage: false });
await browser.close();