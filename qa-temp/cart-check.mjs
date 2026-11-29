import { webkit } from 'playwright';

const URL = 'https://sabar-by-simran.vercel.app/';

async function runTest() {
  const browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3
  });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  // Start from Home page
  console.log(`Navigating to ${URL}...`);
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3000));

  // Click first "Order Now" to go to product page
  console.log('Clicking first Order Now...');
  const btn = await page.$('button:has-text("Order Now")');
  if (btn) {
    await btn.click();
    await new Promise(r => setTimeout(r, 2000));
    console.log(`After click, URL: ${page.url()}`);
  }

  // On product page
  if (page.url().includes('/product/')) {
    console.log('On product page');
    await new Promise(r => setTimeout(r, 1500));

    // Select size
    console.log('Selecting size...');
    await page.evaluate(() => {
      const sizeButtons = Array.from(document.querySelectorAll('button[aria-label^="Size "]'));
      if (sizeButtons.length > 0) {
        sizeButtons[0].click();
        return { clicked: true, label: sizeButtons[0].getAttribute('aria-label') };
      }
      return { clicked: false, reason: 'no size buttons' };
    });
    await new Promise(r => setTimeout(r, 1500));
    console.log('Size click attempted');

    // Click Checkout button on product page (should navigate to /checkout)
    console.log('Clicking Checkout button on product page...');
    const checkoutBtn = await page.$('button:has-text("Checkout")');
    if (checkoutBtn) {
      await checkoutBtn.click();
      await new Promise(r => setTimeout(r, 3000));
      console.log(`After checkout click, URL: ${page.url()}`);
    } else {
      console.log('Checkout button NOT found on product page');
    }

    // Now on /checkout page
    if (page.url().includes('/checkout')) {
      console.log('On checkout page');
      await new Promise(r => setTimeout(r, 3000));

      // Check for cart trigger in header on checkout page
      const headerButtons = await page.$$eval('header button, nav button', els =>
        els.map(el => ({
          text: el.textContent?.trim().slice(0, 50),
          class: el.className.slice(0, 120),
          ariaLabel: el.getAttribute('aria-label'),
          disabled: el.disabled
        }))
      );
      console.log('Header/nav buttons on checkout:', JSON.stringify(headerButtons, null, 2));

      // Try to find cart trigger
      const cartTriggers = headerButtons.filter(b =>
        b.ariaLabel?.toLowerCase().includes('bag') ||
        b.ariaLabel?.toLowerCase().includes('cart') ||
        b.ariaLabel?.toLowerCase().includes('shopping')
      );
      console.log('Cart triggers on checkout:', JSON.stringify(cartTriggers, null, 2));

      // Try clicking cart trigger
      if (cartTriggers.length > 0) {
        for (const trigger of cartTriggers) {
          const btn = await page.$(`button[aria-label="${trigger.ariaLabel}"]`);
          if (btn) {
            await btn.click();
            await new Promise(r => setTimeout(r, 1000));
            break;
          }
        }
      } else {
        console.log('No cart trigger on checkout page');
      }

      let drawer = await page.$('aside[role="dialog"]');

      if (!drawer) {
        console.log('Trying evaluate to open drawer...');
        await page.evaluate(() => {
          const buttons = Array.from(document.querySelectorAll('button'));
          const cartBtn = buttons.find(b =>
            b.getAttribute('aria-label')?.toLowerCase().includes('bag') ||
            b.getAttribute('aria-label')?.toLowerCase().includes('cart') ||
            b.getAttribute('aria-label')?.toLowerCase().includes('shopping')
          );
          if (cartBtn) {
            cartBtn.click();
            return { clicked: true, ariaLabel: cartBtn.getAttribute('aria-label') };
          }
          return { clicked: false };
        });
        await new Promise(r => setTimeout(r, 1000));
        drawer = await page.$('aside[role="dialog"]');
      }

      if (!drawer) {
        console.log('Cart drawer not found on checkout page');
        await browser.close();
        return { step: 'open drawer on checkout', success: false, errors };
      }

      console.log('Cart drawer is open on checkout page');

      // Test close button
      console.log('Testing close button...');
      const closeBtn = await page.$('button[aria-label="Close shopping bag"]');
      let closeWorks = false;
      if (closeBtn) {
        await closeBtn.click();
        await new Promise(r => setTimeout(r, 500));
        const stillOpen = await page.$('aside[role="dialog"]');
        closeWorks = !stillOpen;
        console.log(`Close button works: ${closeWorks}`);
      } else {
        console.log('Close button NOT found');
      }

      // Reopen drawer
      if (!(await page.$('aside[role="dialog"]'))) {
        if (cartTriggers.length > 0) {
          const btn = await page.$(`button[aria-label="${cartTriggers[0].ariaLabel}"]`);
          if (btn) {
            await btn.click();
            await new Promise(r => setTimeout(r, 1000));
          }
        }
        drawer = await page.$('aside[role="dialog"]');
      }

      // Test checkout button in drawer
      console.log('Testing checkout button in drawer...');
      const drawerCheckoutBtn = await page.$('button:has-text("Proceed"), button:has-text("Checkout")');
      let checkoutWorks = false;
      let finalUrl = '';
      if (drawerCheckoutBtn) {
        await drawerCheckoutBtn.click();
        await new Promise(r => setTimeout(r, 3000));
        finalUrl = page.url();
        checkoutWorks = finalUrl.includes('/checkout');
        console.log(`Drawer checkout button works: ${checkoutWorks}`);
        console.log(`Final URL: ${finalUrl}`);
      } else {
        console.log('Drawer checkout button NOT found');
      }

      await browser.close();

      return {
        closeWorks,
        checkoutWorks,
        finalUrl,
        pageerrors: errors
      };
    }
  }

  await browser.close();
  return { step: 'checkout page not reached', success: false, errors };
}

runTest().then(r => console.log('\n=== CART CHECK ===\n', JSON.stringify(r, null, 2))).catch(console.error);