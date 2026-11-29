const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  
  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Find all text nodes containing Sabr/SABR/BY SIMRAN
  const textNodes = await page.evaluate(() => {
    const results = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent.trim();
      if (text && /Sabr|SABR|BY SIMRAN/i.test(text)) {
        results.push({
          text: text.substring(0, 100),
          parentTag: walker.currentNode.parentElement?.tagName,
          parentClass: walker.currentNode.parentElement?.className,
          isVisible: walker.currentNode.parentElement?.offsetWidth > 0 && walker.currentNode.parentElement?.offsetHeight > 0
        });
      }
    }
    return results;
  });
  
  console.log(JSON.stringify(textNodes, null, 2));
  await browser.close();
}

run();
