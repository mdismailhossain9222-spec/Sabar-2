import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const URL = 'https://sabar-by-simran.vercel.app/';
const OUT_DIR = path.join(process.cwd(), 'qa-hardcut');

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR);

async function runTest() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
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

  // Wait for video to be present
  await page.waitForSelector('video[data-hero-video="true"]', { timeout: 10000 });

  // Start recording
  const startTime = Date.now();
  let lastSrc = null;
  const transitions = [];
  let clipOrder = [];

  console.log('Starting 45s monitoring...');
  
  for (let i = 0; i < 45; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const state = await page.evaluate(() => {
      const v = document.querySelector('video[data-hero-video="true"]');
      if (!v) return null;
      return {
        src: v.currentSrc || v.src,
        paused: v.paused,
        currentTime: v.currentTime,
        ended: v.ended
      };
    });
    
    if (state && state.src) {
      const filename = state.src.split('/').pop();
      if (filename !== lastSrc) {
        const now = Date.now() - startTime;
        if (lastSrc !== null) {
          const gap = now - transitions[transitions.length - 1].timestamp;
          transitions.push({ from: lastSrc, to: filename, timestamp: now, gapMs: gap });
          console.log(`Transition: ${lastSrc} -> ${filename} at ${now}ms (gap: ${gap}ms)`);
        } else {
          transitions.push({ from: null, to: filename, timestamp: now, gapMs: null });
          console.log(`First clip: ${filename} at ${now}ms`);
        }
        lastSrc = filename;
        clipOrder.push(filename);
      }
    }
  }

  // Count unique clips in order
  const uniqueClips = [...new Set(clipOrder)];
  
  await browser.close();

  // Compute inter-clip gaps
  const interClipGaps = transitions.filter(t => t.gapMs !== null).map(t => t.gapMs);
  
  return {
    observedClipOrder: clipOrder,
    uniqueClips: uniqueClips,
    transitions: transitions,
    interClipGaps: interClipGaps,
    avgInterClipGapMs: interClipGaps.length > 0 ? Math.round(interClipGaps.reduce((a, b) => a + b, 0) / interClipGaps.length) : null,
    maxInterClipGapMs: interClipGaps.length > 0 ? Math.max(...interClipGaps) : null,
    allThreeSeenIn40s: uniqueClips.filter(c => c.includes('3-browser') || c.includes('1.mp4') || c.includes('2.mp4')).length >= 3,
    pageerrors: errors
  };
}

async function main() {
  console.log('Running hard-cut proof on desktop...');
  const result = await runTest();
  console.log('\n=== HARD-CUT PROOF RESULT ===');
  console.log(JSON.stringify(result, null, 2));
  
  fs.writeFileSync(path.join(OUT_DIR, 'hardcut-result.json'), JSON.stringify(result, null, 2));
}

main().catch(console.error);
