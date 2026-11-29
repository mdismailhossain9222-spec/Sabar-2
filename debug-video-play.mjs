import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

page.on('console', m => console.log('[CONSOLE]', m.type(), m.text()));
page.on('pageerror', e => console.log('[PAGEERROR]', e.message, '\n', e.stack));

await page.goto('https://sabar-by-simran.vercel.app/', { waitUntil: 'networkidle', timeout: 30000 });

// Wait for video to start playing
await page.waitForTimeout(3000);

const videoState = await page.locator('video').nth(1).evaluate(v => ({
  paused: v.paused,
  currentTime: v.currentTime,
  duration: v.duration,
  readyState: v.readyState,
  src: v.src,
  ended: v.ended
}));
console.log('[VIDEO_1_STATE]', videoState);

const videoState2 = await page.locator('video').nth(2).evaluate(v => ({
  paused: v.paused,
  currentTime: v.currentTime,
  duration: v.duration,
  readyState: v.readyState,
  src: v.src,
  ended: v.ended
}));
console.log('[VIDEO_2_STATE]', videoState2);

// Wait longer to see crossfade
await page.waitForTimeout(10000);

const videoStateAfter = await page.locator('video').nth(1).evaluate(v => ({
  paused: v.paused,
  currentTime: v.currentTime,
  duration: v.duration,
  src: v.src,
  ended: v.ended
}));
console.log('[VIDEO_1_AFTER_10s]', videoStateAfter);

const videoState2After = await page.locator('video').nth(2).evaluate(v => ({
  paused: v.paused,
  currentTime: v.currentTime,
  duration: v.duration,
  src: v.src,
  ended: v.ended
}));
console.log('[VIDEO_2_AFTER_10s]', videoState2After);

await browser.close();