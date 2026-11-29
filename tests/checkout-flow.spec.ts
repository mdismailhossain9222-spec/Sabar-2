import { test, expect } from "@playwright/test";

const BASE_URL = "https://sabar-by-simran.vercel.app";

test.describe("Checkout → Receipt Flow", () => {
  test("completes order without Stripe error and lands on receipt page", async ({
    page,
  }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('a[href="/checkout"]', { timeout: 10000 });

    // Add a product to cart via the home page
    const firstProductLink = page.locator(
      'a[href*="/product/"], button:text-matches("(?i)order now")'
    ).first();
    await firstProductLink.click({ timeout: 10000 });
    await page.waitForURL(/\/product\//, { timeout: 10000 });

    // Select size and add to cart
    const sizeBtn = page.locator('button:text-matches("(?i)^s$"), button:text-matches("(?i)^m$")').first();
    if (await sizeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await sizeBtn.click();
    }

    const addToCartBtn = page.locator('button:text-matches("(?i)add to bag|add to cart")').first();
    await addToCartBtn.click({ timeout: 10000 });

    // Wait for cart drawer or success state
    await page.waitForTimeout(1500);

    // Proceed to checkout
    const checkoutBtn = page.locator(
      'button:text-matches("(?i)proceed to checkout|checkout")'
    ).first();
    if (await checkoutBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await checkoutBtn.click();
    } else {
      await page.goto(`${BASE_URL}/checkout`);
    }

    await page.waitForURL(/\/checkout/, { timeout: 10000 });
    await page.waitForSelector('input[name="fullName"]', { timeout: 10000 });

    // Fill checkout form
    await page.fill('input[name="fullName"]', "Test Customer");
    await page.fill('input[name="phone"]', "+971 50 123 4567");
    await page.fill('input[name="address"]', "123 Test Street, Dubai Marina");
    await page.selectOption('select[name="emirate"], [id="checkout-emirate"]', "Dubai");

    // Ensure payment method is selected (default should be apple)
    const paymentMethod = page.locator('button[role="radio"][aria-checked="true"]').first();
    if (await paymentMethod.count() > 0) {
      await paymentMethod.click();
    }

    // Click Place Order — wait up to 8 seconds for navigation
    const placeOrderBtn = page.locator('button[type="submit"], button:text-matches("(?i)place order")').first();
    await placeOrderBtn.click();

    // Should navigate to /receipt within 8 seconds
    await page.waitForURL(/\/receipt/, { timeout: 8000 });

    // Verify receipt page content — must NOT show any error toast
    const receiptHeading = page.locator('h1:text-is("SABR BY SIMRAN"), h1:has-text("SABR BY SIMRAN")').first();
    await expect(receiptHeading).toBeVisible({ timeout: 5000 });

    // Verify customer name appears on receipt
    await expect(page.locator("text=Test Customer")).toBeVisible({ timeout: 5000 });

    // Take screenshot as proof
    await page.screenshot({
      path: "test-results/checkout-receipt-proof.png",
      fullPage: true,
    });

    console.log("✅ Checkout → Receipt flow PASSED");
    console.log(`   Current URL: ${page.url()}`);
  });

  test("no 'Payment system not configured' error in console", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "warning") {
        consoleErrors.push(`[${msg.type()}] ${msg.text()}`);
      }
    });

    await page.goto(`${BASE_URL}/checkout`);
    await page.waitForLoadState("networkidle");

    // Fill minimal form
    await page.fill('input[name="fullName"]', "Test User");
    await page.fill('input[name="phone"]', "+971 50 000 0000");
    await page.fill('input[name="address"]', "123 Test St, Dubai");
    await page.selectOption('select[name="emirate"]', "Dubai");

    // Click Place Order
    await page.locator('button[type="submit"], button:text-matches("(?i)place order")').first().click();

    // Wait for receipt
    await page.waitForURL(/\/receipt/, { timeout: 8000 });

    // Assert no Stripe/payment errors in console
    const badMessages = consoleErrors.filter((e) =>
      e.toLowerCase().includes("stripe") ||
      e.toLowerCase().includes("payment system") ||
      e.toLowerCase().includes("not configured")
    );
    expect(badMessages, `Found payment-related console errors: ${badMessages.join("; ")}`).toHaveLength(0);

    console.log("✅ No payment system errors in console");
    console.log(`   All console messages (${consoleErrors.length}):`, JSON.stringify(consoleErrors));
  });
});
