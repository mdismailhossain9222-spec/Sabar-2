import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

await page.goto('https://sabar-by-simran.vercel.app/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);

const cardDetails = await page.evaluate(() => {
  return Array.from(document.querySelectorAll('article')).map((c, i) => {
    const contentWrapper = c.querySelector('div.flex-1');
    const btn = contentWrapper ? contentWrapper.querySelector('button') : null;
    const allPara = contentWrapper ? Array.from(contentWrapper.querySelectorAll('p')) : [];
    const descPara = allPara[allPara.length - 1]; // last p should be description

    if (!contentWrapper || !btn || !descPara) return `card${i}: missing elements`;

    const cR = c.getBoundingClientRect();
    const cwR = contentWrapper.getBoundingClientRect();
    const pR = descPara.getBoundingClientRect();
    const bR = btn.getBoundingClientRect();

    return {
      i,
      card: { h: cR.height, y: cR.y },
      contentWrapper: { h: cwR.height, y: cwR.y },
      descPara: { bottom: pR.bottom, y: pR.y, h: pR.height, text: descPara.textContent?.slice(0,50) },
      btn: { top: bR.top, y: bR.y, h: bR.height, text: btn.textContent?.trim() },
      overlap: pR.bottom > bR.top,
      gap: bR.top - pR.bottom
    };
  });
});

console.log('[CARD DETAILS]', JSON.stringify(cardDetails, null, 2));

await browser.close();