import { expect, test, type Page } from "@playwright/test";

/**
 * A shopper buys a product by card and lands on a paid order. Covers the
 * storefront pages, cart, checkout, the payment redirect and the return to the
 * order page: the path every sale takes.
 */
const API = process.env.E2E_API_URL || "http://localhost:9111/api/v1";
const STORE_KEY = process.env.E2E_STORE_KEY || "acme";
const PRODUCT = process.env.E2E_PRODUCT || "knit-beanie-6";

test("shopper buys a product by card and sees it paid", async ({ page, request }) => {
  // The product must exist and be buyable before the test means anything.
  const res = await request.get(`${API}/public/storefront/${STORE_KEY}/products/${PRODUCT}`);
  expect(res.ok(), `product ${PRODUCT} on store ${STORE_KEY}`).toBeTruthy();
  const product = (await res.json()).data as { name: string };

  await page.goto(`/products/${PRODUCT}`);
  await expect(page.getByRole("heading", { name: product.name })).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeEnabled();

  await page.goto("/cart");
  await expect(page.getByText(product.name).first()).toBeVisible();
  await page.getByRole("link", { name: "Checkout" }).click();
  await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();

  const stamp = Date.now();
  await page.getByLabel("Full name").fill("Playwright Shopper");
  await page.getByLabel("Email").fill(`e2e+${stamp}@example.com`);
  const phone = page.getByLabel(/Mobile number|Phone \(optional\)/);
  if (await phone.isVisible()) await phone.fill("07700900123");

  // Address fields only show for delivery options that need them.
  const line1 = page.getByLabel("Address line 1");
  if (await line1.isVisible()) {
    await line1.fill("1 Test Street");
    await page.getByLabel("Town / city").fill("London");
    await page.getByLabel("Postcode").fill("SW1A 1AA");
  }

  await page.getByText("Pay now by card").click();
  await page.getByRole("button", { name: /^Pay / }).click();

  await page.waitForURL(url => /\/dev-checkout\//.test(url.pathname) || url.hostname === "checkout.stripe.com");
  if (new URL(page.url()).hostname === "checkout.stripe.com") {
    await payOnStripeTestCheckout(page);
  } else {
    // The local stand-in for Stripe Checkout (backend without Stripe keys).
    await page.getByRole("button", { name: /^Pay/ }).click();
  }

  await page.waitForURL(/\/orders\/[^/?]+/);
  await expect(page.getByText(/is paid/)).toBeVisible();
  const token = new URL(page.url()).pathname.split("/").pop()!;

  // The backend agrees: the order is paid.
  const orderRes = await request.get(`${API}/public/storefront/${STORE_KEY}/orders/${token}`);
  expect(orderRes.ok()).toBeTruthy();
  const order = (await orderRes.json()).data;
  expect(order.paymentStatus).toBe("paid");
});

/**
 * Stripe's hosted Checkout in test mode, with Stripe's published test card.
 * Refuses anything that is not a test-mode session. The form sits in an
 * iframe on current Checkout, on the page itself on older layouts.
 */
async function payOnStripeTestCheckout(page: Page) {
  expect(page.url(), "only Stripe test-mode sessions").toMatch(/\/cs_test_/);
  const framed = page.frameLocator("iframe").first();
  const cardInFrame = framed.getByRole("textbox", { name: "Card number" });
  await expect(cardInFrame.or(page.getByRole("textbox", { name: "Card number" }))).toBeVisible({ timeout: 30_000 });
  const form = (await cardInFrame.isVisible()) ? framed : page.locator("body");

  await form.getByRole("textbox", { name: "Card number" }).fill("4242 4242 4242 4242");
  await form.getByRole("textbox", { name: /Expiration/ }).fill("12 / 34");
  await form.getByRole("textbox", { name: /Security code|CVC/ }).fill("123");
  await form.getByRole("textbox", { name: "Name on card" }).fill("Playwright Shopper");
  await form.getByRole("combobox", { name: "Country" }).selectOption({ label: "United Kingdom" });
  const postal = form.getByRole("textbox", { name: /Postal code|Postcode|ZIP/ });
  if (await postal.isVisible()) await postal.fill("SW1A 1AA");
  const save = form.getByRole("checkbox", { name: /Save my information/ });
  if ((await save.isVisible()) && (await save.isChecked())) await save.uncheck();
  await form.getByRole("button", { name: "Pay", exact: true }).click();
}
