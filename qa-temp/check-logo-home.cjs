const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  
  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  // Find all images with logo.jpeg
  const logos = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img[src*="logo.jpeg"]'));
    return imgs.map(img => ({
      src: img.src,
      alt: img.alt,
      className: img.className,
      parentTag: img.parentElement?.tagName,
      parentClass: img.parentElement?.className,
      isVisible: img.offsetWidth > 0 && img.offsetHeight > 0,
      rect: img.getBoundingClientRect()
    }));
  });
  
  console.log("LOGOS:", JSON.stringify(logos, null, 2));
  await browser.close();
}

run();
