const { webkit } = require("playwright");

async function testHamburger() {
  const browser = await webkit.launch();
  const page = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1",
  }).then((ctx) => ctx.newPage());

  await page.goto("https://sabar-by-simran.vercel.app/", { waitUntil: "networkidle" });
  await page.waitForTimeout(5000);

  const count = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('header button'));
    return buttons.filter(btn =>
      btn.getAttribute('aria-label')?.toLowerCase().includes('menu') ||
      btn.textContent?.toLowerCase().includes('menu') ||
      btn.querySelector('svg') // likely menu icon
    ).length;
  });

  console.log(`Hamburger button count: ${count}`);
  await browser.close();
}

testHamburger();