import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { noAxeViolations } from "./axe";

/*
 * The flows that must never break, end to end against a running API with demo data:
 * browse → book → cart → cash-on-delivery checkout → order page, then a staff member signs
 * in with an authenticator code and moves that order on. Plus keyboard basics and axe on
 * signed-in pages. Accounts come from the environment (README → Testing).
 */

const API = process.env.E2E_API_URL ?? "http://localhost:8000/api/v1";
// The shared demo account is blocked from checkout (it is public on /docs), so place the order as another seeded customer.
const CUSTOMER = { email: process.env.E2E_ORDER_CUSTOMER_EMAIL ?? "sokha@bookly.test", password: process.env.E2E_ORDER_CUSTOMER_PASSWORD ?? "Password123!" };
const STAFF = { email: process.env.E2E_STAFF_EMAIL ?? "admin@bookly.test", password: process.env.E2E_STAFF_PASSWORD, secret: process.env.E2E_STAFF_TOTP_SECRET };


/** RFC 6238 code (SHA-1, 30 s, 6 digits) from a base32 secret, as an authenticator app shows it. */
function totp(secret: string, at = Date.now()) {
  const bits = [...secret.replace(/[\s=]/g, "").toUpperCase()].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

let orderNumber = "";

test("keyboard: skip link, cart drawer focus and Escape", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();

  const cart = page.getByRole("button", { name: /^Cart/ });
  await cart.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  expect(await drawer.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(cart).toBeFocused();
});

test("customer: book → cart → cash on delivery → order page", async ({ page, request }) => {
  let booksRes = await request.get(`${API}/books?per_page=50`, { headers: { Accept: "application/json" } });
  if (booksRes.status() === 429) {
    const retryAfter = Math.min(Number(booksRes.headers()["retry-after"] ?? 5), 15);
    await page.waitForTimeout((Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 5) * 1000);
    booksRes = await request.get(`${API}/books?per_page=50`, { headers: { Accept: "application/json" } });
  }
  expect(booksRes.ok(), `GET /books failed (${booksRes.status()}): ${await booksRes.text()}`).toBe(true);
  const books = (await booksRes.json()) as { data?: Array<{ id: number; title: string; in_stock: boolean }> };
  const book = (books.data ?? []).find((b) => b.in_stock);
  test.skip(!book, "No book in stock in the demo data");

  await page.goto("/login?next=%2Fcart");
  await page.getByLabel("Email").fill(CUSTOMER.email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Password", { exact: true }).fill(CUSTOMER.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/cart$/);

  await page.goto(`/books/${book!.id}`);
  await expect(page.getByRole("heading", { level: 1, name: book!.title })).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await expect(page.getByRole("link", { name: "View cart" })).toBeVisible();

  await page.goto("/checkout");
  await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible();
  await noAxeViolations(page);
  // Checkout is a three-step wizard: delivery → payment → review, then a confirm dialog.
  if (await page.getByRole("button", { name: "Add a new address" }).isVisible() && !(await page.getByRole("radio", { name: /Phnom Penh|St |Street|House/ }).count())) {
    await page.getByRole("button", { name: "Add a new address" }).click();
    const dialog = page.getByRole("dialog", { name: "New address" });
    await dialog.getByLabel("Street address").fill("House 12, St 240");
    await dialog.getByLabel("City").fill("Phnom Penh");
    await dialog.getByRole("button", { name: "Use this address" }).click();
  }
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();
  await noAxeViolations(page);
  await page.getByRole("button", { name: "Review order" }).click();
  await page.getByRole("button", { name: "Confirm & place order" }).click();
  await page.getByRole("alertdialog", { name: "Confirm your order?" }).getByRole("button", { name: "Confirm", exact: true }).click();
  await page.waitForURL(/\/checkout\/success\/\d+/);
  await expect(page.getByRole("heading", { level: 1, name: "Thank you for your order" })).toBeVisible();
  orderNumber = (await page.locator("strong.tabular-nums").first().innerText()).trim();

  await page.goto("/account/orders");
  await page.getByRole("link", { name: orderNumber }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(orderNumber);
  await noAxeViolations(page);
});

test("staff: process order to delivery and verify receipt document", async ({ page }) => {
  test.skip(!process.env.E2E_STAFF_SESSION && (!STAFF.password || !STAFF.secret), "Set E2E_STAFF_SESSION or E2E_STAFF_PASSWORD and E2E_STAFF_TOTP_SECRET");
  test.skip(!orderNumber, "Needs the order from the customer test");

  if (process.env.E2E_STAFF_SESSION) {
    await page.goto("/admin/login");
    await page.evaluate((session) => {
      window.localStorage.setItem("bookly.session.staff", session);
    }, process.env.E2E_STAFF_SESSION);
    await page.goto("/admin");
    await page.waitForURL(/\/admin$/);
  } else {
    await page.goto("/admin/login");
    await page.getByLabel("Work email").fill(STAFF.email);
    await page.getByLabel("Password", { exact: true }).fill(STAFF.password!);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Authentication code")).toBeVisible();
    // A code can be used once; if this window's code was just used, wait for the next one.
    if (30_000 - (Date.now() % 30_000) < 3_000) await page.waitForTimeout(3_500);
    await page.keyboard.type(totp(STAFF.secret!));
    await page.getByRole("button", { name: "Verify and sign in" }).click();
    await page.waitForURL(/\/admin$/);
  }
  await noAxeViolations(page);

  await page.goto(`/admin/orders?q=${orderNumber}`);
  await page.getByRole("link", { name: orderNumber }).click();
  // The list has its own "Start processing" row action: wait for the order page before clicking.
  await page.waitForURL(/\/admin\/orders\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(orderNumber) })).toBeVisible();

  // 1. Move to processing
  await page.getByRole("button", { name: "Start processing" }).click();
  const processingDialog = page.getByRole("dialog");
  await processingDialog.getByRole("button", { name: "Start processing" }).click();
  await expect(page.getByText("Order is being processed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as shipped" })).toBeVisible();

  // 2. Move to shipped
  await page.getByRole("button", { name: "Mark as shipped" }).click();
  const shippedDialog = page.getByRole("dialog");
  await shippedDialog.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(page.getByText("Order marked as shipped")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as delivered" })).toBeVisible();

  // 3. Move to delivered (cash on delivery collected)
  await page.getByRole("button", { name: "Mark as delivered" }).click();
  const deliveredDialog = page.getByRole("dialog");
  await deliveredDialog.getByRole("button", { name: "Mark as delivered" }).click();
  await expect(page.getByText("Order marked as delivered")).toBeVisible();

  // 4. Open printable invoice/receipt document
  const invoiceLink = page.getByRole("link", { name: "Invoice" });
  await expect(invoiceLink).toBeVisible();
  const invoiceHref = await invoiceLink.getAttribute("href");
  expect(invoiceHref).toBeTruthy();
  await page.goto(invoiceHref!);

  // Once delivered and paid: sheet title changes from Invoice to Receipt
  await expect(page.getByRole("heading", { level: 2, name: "Receipt" })).toBeVisible();
  await expect(page.getByText(orderNumber)).toBeVisible();
  await noAxeViolations(page);
});
