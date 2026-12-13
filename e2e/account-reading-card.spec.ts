import { expect, test } from "@playwright/test";

/*
 * The "Continue reading" card on the account overview shares a row with the latest order on tablets. Khmer
 * labels are long, and the card's button never shrinks, so the heading must not be crushed into a column one
 * letter wide. Synthetic customer only: every API request is answered here.
 */
const customer = { id: 100, name: "Test Reader", email: "reader@example.test", verified: true, email_verified: true, has_password: true, locale: "km", created_at: "2026-01-01T00:00:00Z", phone: "012345678", newsletter_subscribed: false, price_drop_alerts: false, cart_reminders: false, telegram_connected: false, connected: { google: false, facebook: false } };
const order = { id: 7, order_number: "ORD-20261213-ABCDE", status: "pending", payment_status: "unpaid", payment_method: "cod", subtotal_usd: "20.99", discount_usd: "0.00", shipping_fee_usd: "1.50", total_usd: "22.49", total_khr: "92209", item_count: 1, items: [{ id: 1, title: "Emma", format: "hardcover", quantity: 1, unit_price_usd: "20.99", line_total_usd: "20.99" }], created_at: "2026-12-13T09:00:00Z" };

for (const lang of ["km", "en"]) {
  for (const width of [1024, 1280]) {
    test(`continue-reading card keeps a readable heading in ${lang} at ${width}px`, async ({ page, baseURL }) => {
      if (!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname)) throw new Error("Run this fixture test on localhost only.");
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript(([user, language]) => {
        localStorage.setItem("bookly-language", language as string);
        localStorage.setItem("bookly.session.customer", JSON.stringify({ token: "local-fixture-only", expiresAt: null, user }));
      }, [customer, lang] as const);
      await page.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (!["localhost", "127.0.0.1"].includes(url.hostname)) return route.abort();
        if (!url.pathname.startsWith("/api/v1/")) return route.continue();
        const path = url.pathname.slice("/api/v1".length);
        const list = (data: unknown[]) => ({ data, meta: { current_page: 1, last_page: 1, total: data.length, per_page: 20, from: 1, to: data.length }, links: {} });
        if (path === "/me") return route.fulfill({ json: { data: customer } });
        if (path === "/orders") return route.fulfill({ json: list([order]) });
        if (path === "/cart") return route.fulfill({ json: { data: { id: 1, items: [], item_count: 0, subtotal_usd: "0.00", can_checkout: true } } });
        return route.fulfill({ json: list([]) });
      });
      await page.goto("/account");
      const heading = page.locator("#continue-reading-heading");
      await expect(heading).toBeVisible();
      const box = await heading.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(60);
      expect(box?.height ?? 0).toBeLessThanOrEqual(48);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}
