import { expect, it } from "vitest";
import { loadNodeVision } from "./nodeVision.ts";
import { drawCover, takePhoto } from "./matcher/testPictures.ts";
import { views } from "./matcher/similar.ts";

const alike = (a: Float32Array, b: Float32Array) => a.reduce((sum, v, i) => sum + v * b[i], 0);

it("the shipped model sees a cover in a photo of it", { timeout: 30_000 }, async () => {
  const see = await loadNodeVision();
  const photo = await see(views(takePhoto(drawCover(3), 3, false))[1]);
  expect(photo).toHaveLength(1280);
  expect(alike(photo, photo)).toBeCloseTo(1, 3);
  const right = alike(photo, await see(drawCover(3)));
  for (const other of [1, 2, 4, 5]) expect(alike(photo, await see(drawCover(other)))).toBeLessThan(right);
});
