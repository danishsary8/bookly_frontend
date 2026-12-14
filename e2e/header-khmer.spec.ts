import { expect, test } from "@playwright/test";
import { stayOffline } from "./offline";

test.beforeEach(async ({ context }) => {
  await stayOffline(context);
});

/*
 * Khmer menu labels are longer than English ones. The header row must not squeeze the logo or the browse
 * button into a narrow column where "Bookly" breaks over several lines and spills onto the page below.
 */
for (const width of [1024, 1280, 1440, 1920]) {
  test(`header logo stays on one line in Khmer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("bookly-language", "km"));
    await page.goto("/");
    const logo = page.locator("header a[href='/']").first();
    await expect(logo).toBeVisible();
    const box = await logo.boundingBox();
    expect(box?.height ?? 0).toBeLessThanOrEqual(48);
    const browse = page.locator("header nav button").first();
    const browseBox = await browse.boundingBox();
    expect(browseBox?.height ?? 0).toBeLessThanOrEqual(48);
  });
}
