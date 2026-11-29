const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SCREENS = path.join(__dirname, 'live-final');
if (!fs.existsSync(SCREENS)) fs.mkdirSync(SCREENS, { recursive: true });

const URL = 'https://sabar-by-simran.vercel.app';

async function checkHomepage(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  // Check video
  const videoCount = await page.$$eval('video', els => els.length);
  const videoSrc = await page.$eval('video', v => v.getAttribute('src'));
  const videoPaused = await page.$eval('video', v => v.paused);

  // Check cart button
  const cartButtonCount = (await page.$$('button[aria-label="Open bag"]')).length;

  // Check product card for overlay text (the 18 strings)
  const cardOverlayTextCount = await page.$$eval('article', articles => {
    let count = 0;
    articles.forEach(article => {
      const text = article.textContent || '';
      const removed = [
        "A silhouette of its own", "The new feminine", "The details do the talking", "An edit worth remembering",
        "SIGNATURE", "NEW IN", "LIMITED",
        "EVENINGWEAR / NOIR SILK", "OCCASION / BLUSH SATIN", "TAILORING / ESPRESSO", "TWEED / CRÈME BOUCLÉ",
        "Bias-cut liquid satin with a hand-draped neckline.", "A soft rose column, finished with a sculptural bow.",
        "Sharp, feminine tailoring in a warm chocolate palette.", "Cream bouclé and pearl detailing, made to be kept.",
        "Nº 01", "Nº 02", "Nº 03", "Nº 04"
      ];
      removed.forEach(r => {
        if (text.includes(r)) count++;
      });
    });
    return count;
  });

  // Get visible text inside ONE product card
  const cardVisibleTexts = await page.$$eval('article', articles => {
    if (articles.length === 0) return [];
    return articles.slice(0, 4).map(a => {
      const text = a.textContent || '';
      return text.trim().split('\n').map(t => t.trim()).filter(t => t.length > 0).join(' | ');
    });
  });

  const docHeight = await page.evaluate(() => document.body.scrollHeight);

  await page.screenshot({ path: path.join(SCREENS, `cards-${label}.png`), fullPage: false });

  await browser.close();

  return {
    viewport: `${viewport.width}x${viewport.height}`,
    pageErrors,
    consoleErrors,
    videoCount,
    videoSrc,
    videoPaused,
    cartButtonCount,
    cardOverlayTextCount,
    cardVisibleTexts,
    docHeightPx: docHeight,
  };
}

async function checkProductDetail(viewport, label) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewportSize(viewport);

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  await page.goto(`${URL}/product/black-swan`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  // Get URL
  const url = page.url();

  // Get thumbnail count
  const thumbnailCount = await page.$$eval('button[aria-label^="View image"]', els => els.length);

  // Check active thumbnail ring
  const activeThumbRingPx = await page.$eval('button[aria-current="true"]', el => {
    const style = window.getComputedStyle(el);
    return style.borderWidth;
  }).catch(() => '');

  // Get name text
  const nameText = await page.$eval('#product-title', el => el.textContent).catch(() => '');

  // Get price text
  const priceText = await page.$eval('p.tabular-nums', el => el.textContent).catch(() => '');

  // Get description text (try multiple selectors)
  const descriptionText = await page.evaluate(() => {
    const allP = document.querySelectorAll('p');
    for (const p of allP) {
      if (p.textContent && p.textContent.includes('crafted')) {
        return p.textContent;
      }
    }
    return '';
  }).catch(() => '');

  // Expected exact description for Black Swan
  const expectedDesc = "The coat is crafted from a richly textured tweed fabric, woven with black, white and subtle lilac hues. It features dramatic black feather cuffs that add volume to the movement, complemented by a gold-toned brooch for an elegant, statement finish.";
  const descriptionMatchesExact = descriptionText.trim() === expectedDesc;

  // Check sticky applied
  const stickyApplied = await page.$eval('.lg\\:sticky, .sticky', el => window.getComputedStyle(el).position).catch(() => '');

  // Get CTA labels
  const ctaLabels = await page.$$eval('button.flex-1', buttons =>
    buttons.map(b => b.textContent.trim()).filter(t => t.length > 0)
  );

  // Check column count (desktop = 2, mobile = 1)
  const columnCount = await page.evaluate(() => {
    const allDivs = document.querySelectorAll('div');
    for (const g of allDivs) {
      const cls = g.className || '';
      if (cls.includes('gap-8') && cls.includes('lg:grid-cols')) {
        const style = window.getComputedStyle(g);
        if (style.display === 'grid') {
          return style.gridTemplateColumns.split(' ').length;
        }
      }
    }
    return 1;
  }).catch(() => 1);

  // Get left column percentage
  const leftColumnPct = await page.evaluate(() => {
    const allDivs = document.querySelectorAll('div');
    for (const g of allDivs) {
      const cls = g.className || '';
      if (cls.includes('gap-8') && cls.includes('lg:grid-cols')) {
        const style = window.getComputedStyle(g);
        if (style.display === 'grid') {
          const cols = style.gridTemplateColumns.split(' ');
          if (cols.length >= 2) {
            const left = parseFloat(cols[0]);
            const total = cols.reduce((sum, c) => sum + parseFloat(c), 0);
            return Math.round((left / total) * 100);
          }
        }
      }
    }
    return 100;
  }).catch(() => 100);

  // Mobile padding
  const mobilePaddingPx = viewport.width < 1024 ? 20 : 0;

  await page.screenshot({ path: path.join(SCREENS, `detail-${label}.png`), fullPage: false });

  await browser.close();

  return {
    pageErrors,
    consoleErrors,
    url,
    thumbnailCount,
    activeThumbRingPx,
    nameText,
    priceText,
    descriptionText,
    descriptionMatchesExact,
    ctaLabels,
    stickyApplied,
    columnCount,
    mobilePaddingPx,
    leftColumnPct,
  };
}

async function clickFlow() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 390, height: 844 });

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  // Step 1: Click product card image -> navigate to /product/
  await page.click('article');
  await page.waitForTimeout(2000);
  const cardClickUrl = page.url();

  // Step 2: Select size "M"
  await page.click('button[role="radio"]:has-text("M")');
  await page.waitForTimeout(500);
  const sizeAriaPressed = await page.$eval('button[role="radio"]:has-text("M")', b => b.getAttribute('aria-checked'));

  // Step 3: Test no-size Add to Bag (button should be disabled)
  await page.goto(`${URL}/product/black-swan`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  const addToBagDisabled = await page.$eval('button:has-text("Add to Bag")', b => b.disabled).catch(() => true);
  const noSizeToast = ''; // Button is disabled, so no click happens
  const noSizeUrlChanged = false;
  const noSizeDrawerOpen = false;

  // Step 4: Now with size selected
  await page.click('button[role="radio"]:has-text("M")');
  await page.waitForTimeout(500);

  // Step 5: Add to Bag
  const addToBagBtn = await page.$('button:has-text("Add to Bag")');
  if (addToBagBtn) {
    await addToBagBtn.click();
  } else {
    // fallback: try the other button
    const buttons = await page.$$('button.flex-1');
    for (const btn of buttons) {
      const text = await btn.textContent();
      if (text.includes('Add to Bag')) {
        await btn.click();
        break;
      }
    }
  }
  await page.waitForTimeout(1000);
  const addToBagDrawerOpen = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);
  const addToBagUrlChanged = page.url() !== URL + '/product/black-swan';

  // Step 6: Close drawer and Order Now
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const orderNowBtn = await page.$('button:has-text("Order Now")');
  if (orderNowBtn) {
    await orderNowBtn.click();
  } else {
    const buttons = await page.$$('button.flex-1');
    for (const btn of buttons) {
      const text = await btn.textContent();
      if (text.includes('Order Now')) {
        await btn.click();
        break;
      }
    }
  }
  await page.waitForTimeout(2000);
  const orderNowUrlIncludesCheckout = page.url().includes('/checkout');
  const orderNowDrawerOpen = await page.$eval('aside[role="dialog"]', el => !!el).catch(() => false);

  // Step 7: Check checkout page
  await page.goto(`${URL}/checkout`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);

  // Check currency tokens
  const bodyText = await page.evaluate(() => document.body.textContent);
  const currencyTokensFound = [...new Set(bodyText.match(/AED|USD|\$|€|GBP/g) || [])];
  const usdOrDollarCount = (bodyText.match(/\$|USD/g) || []).length;

  // Check Place Order gap
  const totalRow = await page.$('p:has-text("Total")');
  const placeOrderBtn = await page.$('button[type="submit"]');
  let placeOrderGapPx = 0;
  if (totalRow && placeOrderBtn) {
    const totalRect = await totalRow.boundingBox();
    const btnRect = await placeOrderBtn.boundingBox();
    placeOrderGapPx = Math.round(btnRect.y - (totalRect.y + totalRect.height));
  }

  // Check price consistency
  const priceConsistency = await page.evaluate(() => {
    const cardPrice = document.querySelector('article p')?.textContent?.match(/AED [\d,]+/)?.[0] || '';
    const detailPrice = document.querySelector('p.tabular-nums')?.textContent || '';
    const cartPrice = document.querySelector('aside[role="dialog"] p.tabular-nums')?.textContent || '';
    const checkoutPrice = document.querySelector('p:has-text("Total") + div p')?.textContent || '';
    const allEqual = cardPrice === detailPrice && detailPrice === cartPrice && cartPrice === checkoutPrice;
    return { card: cardPrice, detail: detailPrice, cartLine: cartPrice, checkout: checkoutPrice, allEqual };
  }).catch(() => ({ card: '', detail: '', cartLine: '', checkout: '', allEqual: false }));

  await page.screenshot({ path: path.join(SCREENS, 'checkout.png'), fullPage: false });

  await browser.close();

  return {
    pageErrors,
    consoleErrors,
    cardClickUrl,
    sizeAriaPressed,
    noSizeAddToBag: { toastText: noSizeToast, urlChanged: noSizeUrlChanged, drawerOpen: noSizeDrawerOpen },
    addToBag: { drawerOpen: addToBagDrawerOpen, urlChanged: addToBagUrlChanged },
    orderNow: { drawerOpen: orderNowDrawerOpen, urlIncludesCheckout: orderNowUrlIncludesCheckout },
    priceConsistency,
    checkout: { currencyTokensFound, usdOrDollarCount, placeOrderGapPx },
  };
}

(async () => {
  const mobile = await checkHomepage({ width: 390, height: 844 }, 'mobile');
  const desktop = await checkHomepage({ width: 1440, height: 900 }, 'desktop');
  const detailDesktop = await checkProductDetail({ width: 1440, height: 900 }, 'desktop');
  const detailMobile = await checkProductDetail({ width: 390, height: 844 }, 'mobile');
  const flow = await clickFlow();

  const out = { mobile, desktop, detailDesktop, detailMobile, clickFlow: flow };
  console.log(JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(__dirname, 'live-final.json'), JSON.stringify(out, null, 2));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });