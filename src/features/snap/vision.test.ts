import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { loadNodeVision } from "./nodeVision.ts";
import { drawCover, takePhoto } from "./matcher/testPictures.ts";
import { views } from "./matcher/similar.ts";
import { buildVision, type See } from "./vision.ts";

const alike = (a: Float32Array, b: Float32Array) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const weights = () => Uint8Array.from(readFileSync("public/snap-model/weights.bin")).buffer;
const file = JSON.parse(readFileSync("public/snap-model/model.json", "utf8"));
let build: See;
beforeAll(async () => { build = await loadNodeVision(); });

it("the shipped model sees a cover in a photo of it", { timeout: 30_000 }, async () => {
  const photo = await build(views(takePhoto(drawCover(3), 3, false))[1]);
  expect(photo).toHaveLength(1280);
  expect(alike(photo, photo)).toBeCloseTo(1, 3);
  const right = alike(photo, await build(drawCover(3)));
  for (const other of [1, 2, 4, 5]) expect(alike(photo, await build(drawCover(other)))).toBeLessThan(right);
});

it("the browser sees the same as the website build", { timeout: 30_000 }, async () => {
  const browser = buildVision(file, weights());
  for (const id of [1, 2]) expect(alike(await browser(drawCover(id)), await build(drawCover(id)))).toBeGreaterThan(0.99999);
});

it("refuses a model file that is cut off", () => {
  expect(() => buildVision(file, weights().slice(0, 1000))).toThrow("cut off");
});
