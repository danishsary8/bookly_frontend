import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { encodeCovers } from "../src/features/snap/matcher/coverFile";
import type { Rgba } from "../src/features/snap/matcher/image";
import { drawCover, drawnShop, takePhoto } from "../src/features/snap/matcher/testPictures";
import { packLook } from "../src/features/snap/matcher/similar";
import { loadNodeVision } from "../src/features/snap/nodeVision";
import { stayOffline } from "./offline";

const picture = ({ width, height, data }: Rgba) => sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } }).removeAlpha();
const covers = Buffer.from(encodeCovers(drawnShop().map((c) => ({ ...c, title: `Drawn book ${c.id}` }))));
const jpeg = (name: string, buffer: Buffer, mimeType = "image/jpeg") => ({ name, mimeType, buffer });

async function open(page: Page, coverFile: { body: string | Buffer; contentType: string }) {
  await page.route("**/snap-covers.bin", (route) => route.fulfill({ status: 200, ...coverFile }));
  await page.goto("/snap-test");
}
const choose = (page: Page, file: ReturnType<typeof jpeg>) => page.getByLabel("Choose a photo").setInputFiles(file);

/*
 * CI has no graphics chip. Chromium then draws in software, which some versions report as too slow for WebGL, and the
 * vision model does not start (right for shoppers, see snap.worker.ts). This makes software drawing count as normal.
 */
const executablePath = process.env.PW_CHROMIUM;
test.use({ launchOptions: { ...(executablePath ? { executablePath } : {}), args: ["--use-angle=swiftshader"] } });

test.beforeEach(async ({ context }) => { await stayOffline(context); });

for (const width of [1440, 390]) {
  test(`finds the book and sends the photo nowhere (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, { body: covers, contentType: "application/octet-stream" });
    await expect(page.getByRole("heading", { name: "Photo search test" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const sent: string[] = [];
    page.on("request", (request) => { if (request.method() !== "GET" || request.postDataBuffer()) sent.push(`${request.method()} ${request.url()}`); });

    // Like a phone: the picture is stored on its side, with a tag that says how to turn it.
    const photo = await picture(takePhoto(drawCover(7), 7, false)).rotate(270).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    await choose(page, jpeg("photo.jpg", photo));
    await expect(page.getByRole("heading", { name: "Is this your book?" })).toBeVisible();
    await expect(page.getByText("Drawn book 7", { exact: true })).toBeVisible();
    const shape = await page.getByAltText("Your photo").evaluate((img: HTMLImageElement) => img.naturalHeight > img.naturalWidth);
    expect(shape).toBe(true);
    expect(sent).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("says so when the site sends a web page instead of the cover file", async ({ page }) => {
  await open(page, { body: "<!doctype html><html></html>", contentType: "text/html" });
  await choose(page, jpeg("photo.jpg", await picture(takePhoto(drawCover(7), 7, false)).jpeg().toBuffer()));
  await expect(page.getByRole("alert")).toHaveText("Photo search is not available right now.");
});

test("explains files it cannot open and photos with nothing on them", async ({ page }) => {
  await open(page, { body: covers, contentType: "application/octet-stream" });
  await choose(page, jpeg("photo.heic", Buffer.from("not a picture"), "image/heic"));
  await expect(page.getByRole("alert")).toHaveText("We can't open this photo. Try a JPEG or PNG.");
  const plain = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  await choose(page, jpeg("plain.jpg", plain));
  await expect(page.getByRole("heading", { name: "We couldn't find this cover" })).toBeVisible();
});

test("suggests similar covers for a book that is not in the shop, still without sending the photo", async ({ page }) => {
  const see = await loadNodeVision();
  const shop = [];
  for (const cover of drawnShop()) shop.push({ ...cover, title: `Drawn book ${cover.id}`, look: packLook(await see(drawCover(cover.id))) });
  await open(page, { body: Buffer.from(encodeCovers(shop)), contentType: "application/octet-stream" });
  const sent: string[] = [];
  const asked: string[] = [];
  page.on("request", (request) => {
    asked.push(new URL(request.url()).pathname);
    if (request.method() !== "GET" || request.postDataBuffer()) sent.push(`${request.method()} ${request.url()}`);
  });
  await choose(page, jpeg("known.jpg", await picture(takePhoto(drawCover(7), 7, false)).jpeg().toBuffer()));
  await expect(page.getByRole("heading", { name: "Is this your book?" })).toBeVisible();
  expect(asked.filter((path) => path.includes("snap-model"))).toEqual([]); // only loaded when nothing matches

  await choose(page, jpeg("unknown.jpg", await picture(takePhoto(drawCover(105), 105, false)).jpeg().toBuffer()));
  await expect(page.getByRole("heading", { name: "We couldn't find this cover" })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "These look similar" })).toBeVisible();
  await expect(page.getByText(/^Drawn book \d+$/)).toHaveCount(6);
  expect(asked.filter((path) => path.includes("snap-model")).length).toBeGreaterThan(0);
  expect(sent).toEqual([]);
});
