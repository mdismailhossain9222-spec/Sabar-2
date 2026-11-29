const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  
  await page.goto('http://localhost:4173', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  // Check for problematic text on product cards
  const cardTexts = await page.evaluate(() => {
    const results = [];
    const cards = document.querySelectorAll('[class*="ProductCard"], article');
    cards.forEach(card => {
      const text = card.textContent;
      if (text) {
        const matches = text.match(/Nº\s*\d+|A silhouette of its own|The new feminine|The details do the talking|An edit worth remembering|SIGNATURE|NEW IN|LIMITED|EVENINGWEAR|NOIR SILK|OCCASION|BLUSH SATIN|TAILORING|ESPRESSO|TWEED|CRÈME BOUCLÉ|Bias-cut liquid satin|soft rose column|Sharp, feminine tailoring|Cream bouclé/gi);
        if (matches) {
          results.push({ text: text.substring(0, 200), matches });
        }
      }
    });
    return results;
  });
  
  console.log("CARD TEXTS:", JSON.stringify(cardTexts, null, 2));
  await browser.close();
}

run();
