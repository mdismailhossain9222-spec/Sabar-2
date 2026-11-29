import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://sabar-by-simran.vercel.app/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);

const cardDetails = await page.evaluate(() => {
  return Array.from(document.querySelectorAll('article')).map((c, i) => {
    const para = c.querySelector('p:nth-of-type(2)'); // description
    const btn = c.querySelector('button');
    if (!para || !btn) return `card${i}: missing elements`;

    const pR = para.getBoundingClientRect(), bR = btn.getBoundingClientRect();
    const cardR = c.getBoundingClientRect();
    const contentWrapper = c.querySelector('div.flex-1');
    const cwR = contentWrapper ? contentWrapper.getBoundingClientRect() : null;

    return {
      i,
      card: { h: cardR.height, y: cardR.y },
      contentWrapper: cwR ? { h: cwR.height, y: cwR.y } : null,
      para: { bottom: pR.bottom, y: pR.y, h: pR.height, text: para.textContent?.slice(0,50) },
      btn: { top: bR.top, y: bR.y, h: bR.height },
      overlap: pR.bottom > bR.top,
      gap: bR.top - pR.bottom
    };
  });
});

console.log('[CARD DETAILS]', JSON.stringify(cardDetails, null, 2));

await browser.close();