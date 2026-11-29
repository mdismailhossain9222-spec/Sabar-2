const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  for (const [w, h, name] of [[1440, 900, "desktop"], [390, 844, "mobile"]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto("https://sabar-by-simran.vercel.app");
    await page.waitForTimeout(2000);
    const navbar = page.locator("header");
    await navbar.screenshot({ path: "qa-temp/screens/" + name + "-navbar.png" });
  }
  await browser.close();
})();
