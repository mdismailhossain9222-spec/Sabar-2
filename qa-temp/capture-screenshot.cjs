const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const screensDir = 'D:\\Desktop\\Sabr\\2\\qa-temp\\screens';
  if (!fs.existsSync(screensDir)) {
    fs.mkdirSync(screensDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('https://sabar-dashboard.vercel.app/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  await page.fill('input[type="email"]', 'mdismailhossain9222@gmail.com');
  await page.fill('input[type="password"]', '01933788360');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);

  await page.goto('https://sabar-dashboard.vercel.app', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  await page.screenshot({ path: 'D:\\Desktop\\Sabr\\2\\qa-temp\\screens\\dashboard-revenue-real.png', fullPage: false });

  const stats = fs.statSync('D:\\Desktop\\Sabr\\2\\qa-temp\\screens\\dashboard-revenue-real.png');
  console.log('Screenshot saved:', stats.size, 'bytes');

  await browser.close();
})();