import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { encodeCovers } from "../src/features/snap/matcher/coverFile";
import type { Rgba } from "../src/features/snap/matcher/image";
import { packLook } from "../src/features/snap/matcher/similar";
import { drawBarcode, drawCover, drawnShop, onBusyScreen, takePhoto } from "../src/features/snap/matcher/testPictures";
import { loadNodeVision } from "../src/features/snap/nodeVision";
import { noAxeViolations } from "./axe";
import { stayOffline } from "./offline";

/* Search by photo, with covers and photos drawn here (real covers are other people's artwork) and a small made-up shop. */

const picture = ({ width, height, data }: Rgba) => sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } }).removeAlpha();
const jpeg = async (photo: Rgba) => ({ name: "photo.jpg", mimeType: "image/jpeg", buffer: await picture(photo).jpeg().toBuffer() });
const named = drawnShop().map((c) => ({ ...c, title: `Drawn book ${c.id}` }));
const covers = Buffer.from(encodeCovers(named));
const ISBN = "9780785193999";

const card = (id: number) => ({ id, title: `Drawn book ${id}`, authors: [{ id: 1, name: "Test Author" }], cover_image_url: null, price_from_usd: "8.90", price_from_khr: "36490", formats: ["paperback"], in_stock: true, rating_avg: null, review_count: 0 });

async function openShop(page: Page, file: { body: string | Buffer; contentType: string } = { body: covers, contentType: "application/octet-stream" }) {
  await page.route("**/snap-covers.bin", (route) => route.fulfill({ status: 200, ...file }));
  await page.route(/\/api\/v1\/books\?/, (route) => {
    const query = new URL(route.request().url()).searchParams;
    const ids = query.get("ids")?.split(",").map(Number) ?? (query.get("q") === ISBN ? [7] : query.get("q") ? [] : [1, 2]);
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { data: ids.sort((a, b) => a - b).map(card), meta: { current_page: 1, last_page: 1, per_page: 24, total: ids.length, from: 1, to: ids.length }, links: {} },
    });
  });
  await page.goto("/search");
}

/** From the lens in the header, as a shopper does it. */
async function search(page: Page, photo: { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByRole("banner").getByRole("button", { name: "Search by photo" }).click();
  await page.getByRole("dialog").getByLabel("Choose a photo").setInputFiles(photo);
  await expect(page).toHaveURL(/\/search\/photo$/);
}

/** Every request that could carry the photo away. */
function watchSending(page: Page) {
  const sent: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET" || request.postDataBuffer()) sent.push(`${request.method()} ${request.url()}`); });
  return sent;
}
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

test.beforeEach(async ({ context }) => { await stayOffline(context); });

for (const [label, width, scheme] of [["desktop", 1440, "light"], ["phone", 390, "dark"]] as const) {
  test(`finds a photographed book and sends the photo nowhere (${label})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await openShop(page);
    await page.waitForLoadState("networkidle");
    const sent = watchSending(page);

    // Like a phone: the picture is stored on its side, with a tag that says how to turn it.
    const buffer = await picture(takePhoto(drawCover(7), 7, false)).rotate(270).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    await search(page, { name: "photo.jpg", mimeType: "image/jpeg", buffer });
    await expect(heading(page, "Is this your book?")).toBeVisible();
    await expect(page.getByRole("link", { name: "Drawn book 7" })).toHaveAttribute("href", "/books/7");
    await expect(page.getByRole("article").first()).toContainText("$8.90");
    expect(await page.getByAltText("Your photo").evaluate((img: HTMLImageElement) => img.naturalHeight > img.naturalWidth)).toBe(true);
    expect(sent).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await noAxeViolations(page);

    // The answer is still there after looking at the book.
    await page.getByRole("link", { name: "See book details" }).click();
    await expect(page).toHaveURL(/\/books\/7$/);
    await page.goBack();
    await expect(heading(page, "Is this your book?")).toBeVisible();
  });
}

test("finds a book that fills only a small part of a busy photo", async ({ page }) => {
  await openShop(page);
  await search(page, await jpeg(onBusyScreen(drawCover(12), 12, 0.4)));
  await expect(heading(page, "Is this your book?")).toBeVisible();
  await expect(page.getByRole("link", { name: "Drawn book 12" })).toBeVisible();
});

test("two books in one photo: the shopper chooses, or puts the frame around one", async ({ page }) => {
  await openShop(page);
  const books = await Promise.all([9, 14].map((id) => picture(drawCover(id)).resize({ width: 500, height: 750, fit: "fill" }).png().toBuffer()));
  const buffer = await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#8a7f70" } }).composite(books.map((input, i) => ({ input, left: 60 + i * 580, top: 75 }))).jpeg().toBuffer();
  await search(page, { name: "photo.jpg", mimeType: "image/jpeg", buffer });
  await expect(heading(page, "Which one is your book?")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Drawn book (9|14)$/ })).toHaveCount(2);

  const photo = (await page.getByAltText("Your photo").boundingBox())!;
  const corner = (await page.getByRole("button", { name: "Top left corner" }).boundingBox())!;
  const from = { x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + photo.width * 0.5, from.y, { steps: 5 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Search this area" }).click();
  await expect(heading(page, "Is this your book?")).toBeVisible();
  await expect(page.getByRole("article").first()).toContainText("Drawn book 14");
});

test("reads the barcode on the back cover even when the covers can't be loaded", async ({ page }) => {
  await openShop(page, { body: "gone", contentType: "text/html" });
  await search(page, await jpeg(drawBarcode(ISBN, { angle: 12, unit: 4 })));
  await expect(heading(page, "Is this your book?")).toBeVisible();
  await expect(page.getByRole("link", { name: "Drawn book 7" })).toBeVisible();
});

test("reads a small barcode in a large phone photo", async ({ page }) => {
  await openShop(page);
  // The bars are 2.5 pixels wide in a photo of 3000 by 4000: too thin once the photo is made smaller.
  const label = await picture(drawBarcode(ISBN, { angle: 4, unit: 2.5 })).png().toBuffer();
  const buffer = await sharp({ create: { width: 3000, height: 4000, channels: 3, background: "#7b8a94" } }).composite([{ input: label, left: 1700, top: 2700 }]).blur(0.8).jpeg().toBuffer();
  await search(page, { name: "photo.jpg", mimeType: "image/jpeg", buffer });
  await expect(heading(page, "Is this your book?")).toBeVisible();
  await expect(page.getByRole("link", { name: "Drawn book 7" })).toBeVisible();
});

test("gets the covers while the shopper is still taking the photo", async ({ page }) => {
  await openShop(page);
  const covers = page.waitForRequest("**/snap-covers.bin");
  await page.getByRole("banner").getByRole("button", { name: "Search by photo" }).click();
  await covers;
});

test("tries the covers again when the early download breaks off while a photo waits for it", async ({ page }) => {
  await openShop(page);
  let breakOff = () => {};
  const waiting = new Promise<void>((done) => (breakOff = done));
  let asked = 0;
  await page.route("**/snap-covers.bin", async (route) => {
    if (++asked > 1) return route.fulfill({ status: 200, body: covers, contentType: "application/octet-stream" });
    await waiting;
    return route.abort();
  });
  await search(page, await jpeg(takePhoto(drawCover(7), 7, false)));
  await expect(page.getByText("Getting our covers…")).toBeVisible();
  breakOff();
  await expect(heading(page, "Is this your book?")).toBeVisible();
  expect(asked).toBe(2);
});

test("tells the shopper that a photo is too dark", async ({ page }) => {
  await openShop(page);
  const buffer = await picture(takePhoto(drawCover(105), 105, false)).linear(0.1, 0).jpeg().toBuffer();
  await search(page, { name: "photo.jpg", mimeType: "image/jpeg", buffer });
  await expect(heading(page, "This photo is too dark")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("link", { name: "Ask us on Telegram" })).toBeVisible();
  await noAxeViolations(page);
});

test("reads the title when the shop has the book with another cover, still without sending the photo", async ({ page }) => {
  const shop = named.map((c) => (c.id === 7 ? { ...c, title: "Secret Wars" } : c));
  await openShop(page, { body: Buffer.from(encodeCovers(shop)), contentType: "application/octet-stream" });
  // The rule that Vercel sends with the worker (vercel.json): the reader must work under it.
  const { headers } = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const policy = headers.find((h) => h.source.startsWith("/assets/snap.worker"))!.headers[0].value;
  await page.route(/\/assets\/snap\.worker-/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": policy } });
  });
  const sent = watchSending(page);
  const words = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect y="60" width="600" height="300" fill="#f7e08a"/><g font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-weight="bold" font-size="100" fill="#a01818" text-anchor="middle"><text x="300" y="190">SECRET</text><text x="300" y="310">WARS</text></g></svg>`;
  const buffer = await picture(drawCover(105)).resize(600, 900, { fit: "fill" }).composite([{ input: Buffer.from(words) }]).jpeg().toBuffer();
  await search(page, { name: "photo.jpg", mimeType: "image/jpeg", buffer });
  await expect(heading(page, "Same title, different cover?")).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("link", { name: "Drawn book 7" })).toHaveAttribute("href", "/books/7");
  await expect(page.locator("main").getByRole("article")).toHaveCount(1);
  await expect(heading(page, "Is this your book?")).toHaveCount(0);
  await expect(heading(page, "These look similar")).toHaveCount(0);
  expect(sent).toEqual([]);
  await noAxeViolations(page);
});

test("suggests similar covers for a book that is not in the shop, still without sending the photo", async ({ page }) => {
  const see = await loadNodeVision();
  const shop = [];
  for (const cover of named) shop.push({ ...cover, look: packLook(await see(drawCover(cover.id))) });
  await openShop(page, { body: Buffer.from(encodeCovers(shop)), contentType: "application/octet-stream" });
  const sent = watchSending(page);
  await search(page, await jpeg(takePhoto(drawCover(105), 105, false)));
  await expect(heading(page, "We couldn't find this cover")).toBeVisible({ timeout: 40_000 });
  await expect(heading(page, "These look similar")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Drawn book \d+$/ })).toHaveCount(6);
  await expect(heading(page, "Is this your book?")).toHaveCount(0);
  expect(sent).toEqual([]);

  await page.getByLabel("Or type the title").fill("holmes");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=holmes$/);
});

test("explains what went wrong and what to do next", async ({ page }) => {
  await openShop(page, { body: "<!doctype html><html></html>", contentType: "text/html" }); // the cover file is missing
  await search(page, await jpeg(takePhoto(drawCover(7), 7, false)));
  await expect(page.getByRole("alert")).toContainText("Photo search isn't available right now");

  // The covers are back: Try again is enough.
  await page.route("**/snap-covers.bin", (route) => route.fulfill({ status: 200, body: covers, contentType: "application/octet-stream" }));
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(heading(page, "Is this your book?")).toBeVisible();

  await search(page, { name: "photo.heic", mimeType: "image/heic", buffer: Buffer.from("not a picture") });
  await expect(page.getByRole("alert")).toContainText("We can't open this photo");
  const plain = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  await search(page, { name: "plain.jpg", mimeType: "image/jpeg", buffer: plain });
  await expect(heading(page, "We couldn't find this cover")).toBeVisible();

  // The photo is only in memory, so a refresh asks for a new one.
  await page.reload();
  await expect(page.locator("main").getByLabel("Choose a photo")).toBeAttached();
});
