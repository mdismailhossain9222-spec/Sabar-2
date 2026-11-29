const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function testViewport(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  const errors = [];
  const consoleErrors = [];

  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  try {
    await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait for video to be ready
    await page.waitForSelector('video', { timeout: 10000 });

    // Give some time for autoplay
    await page.waitForTimeout(2000);

    // Check video
    const video = await page.$('video');
    const videoCount = await page.$$eval('video', els => els.length);
    const videoSrc = await video.getAttribute('src');
    const videoPaused = await video.evaluate(v => v.paused);
    const videoReadyState = await video.evaluate(v => v.readyState);

    // Check hero section buttons specifically (not navbar or mobile menu)
    const heroButtons = await page.$$eval('section[aria-labelledby="hero-heading"] a[href="#collection"]', els =>
      els.map(el => ({
        text: el.textContent.trim(),
        className: el.className
      }))
    );

    const premiereButtons = heroButtons.filter(b => b.text.includes('Premiere') || b.text.includes('The Premiere')).length;
    const exploreButtons = heroButtons.filter(b => b.text.toLowerCase().includes('explore')).length;

    // Check hero text overlap - only visible text nodes in hero
    const heroTextNodes = await page.$$eval('section[aria-labelledby="hero-heading"] >> text=/Built with|Sabr|WORN|Premium clothing|Hand-finished|Considered,|Scroll to discover/i', els =>
      els.map(el => {
        const rect = el.getBoundingClientRect();
        return {
          text: el.textContent.trim().slice(0, 50),
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          height: rect.height,
          visible: rect.width > 0 && rect.height > 0
        };
      })
    );

    // Count overlaps among visible text nodes
    let overlapCount = 0;
    const visibleNodes = heroTextNodes.filter(n => n.visible);
    for (let i = 0; i < visibleNodes.length; i++) {
      for (let j = i + 1; j < visibleNodes.length; j++) {
        const a = visibleNodes[i];
        const b = visibleNodes[j];
        const intersect = !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
        if (intersect) {
          overlapCount++;
          console.log(`OVERLAP: "${a.text}" vs "${b.text}"`);
        }
      }
    }

    // Get document height
    const docHeight = await page.evaluate(() => document.body.scrollHeight);

    // Take screenshot
    const screenshotPath = path.join(__dirname, 'screens', `hero-${label}.png`);
    await page.screenshot({ path: screenshotPath, fullPage: true });
    const screenshotBytes = fs.statSync(screenshotPath).size;

    await browser.close();

    return {
      viewport: `${viewport.width}x${viewport.height}`,
      pageErrors: errors,
      consoleErrors: consoleErrors,
      videoCount,
      videoSrc,
      videoPaused,
      videoReadyState,
      exploreCollectionButtonCount: exploreButtons,
      premiereButtonCount: premiereButtons,
      heroButtons: heroButtons,
      heroTextOverlapCount: overlapCount,
      docHeightPx: docHeight,
      screenshotPath,
      screenshotBytes
    };
  } catch (e) {
    await browser.close();
    throw e;
  }
}

async function main() {
  // Ensure screens directory exists
  const screensDir = path.join(__dirname, 'screens');
  if (!fs.existsSync(screensDir)) {
    fs.mkdirSync(screensDir, { recursive: true });
  }

  console.log('Testing mobile viewport (390x844)...');
  const mobile = await testViewport({ width: 390, height: 844 }, 'mobile');

  console.log('Testing desktop viewport (1440x900)...');
  const desktop = await testViewport({ width: 1440, height: 900 }, 'desktop');

  const results = { mobile, desktop };

  console.log('\n=== RESULTS ===');
  console.log(JSON.stringify(results, null, 2));

  // Save results
  fs.writeFileSync(path.join(__dirname, 'hero-results-final.json'), JSON.stringify(results, null, 2));

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});