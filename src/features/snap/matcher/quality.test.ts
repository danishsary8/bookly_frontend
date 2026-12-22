import { expect, it } from "vitest";
import { blur, resize, toGray, type Gray } from "./image.ts";
import { problemWith } from "./quality.ts";
import { drawCover, takePhoto } from "./testPictures.ts";

const good = toGray(takePhoto(drawCover(3), 3, false));
const change = (photo: Gray, value: (v: number) => number): Gray => ({ ...photo, data: photo.data.map(value) });

it("finds nothing wrong with a clear photo", () => expect(problemWith(good)).toBeUndefined());
it("notices a photo taken in the dark", () => expect(problemWith(change(good, (v) => v * 0.15))).toBe("dark"));
it("notices a blurred photo", () => {
  let soft = good;
  for (let i = 0; i < 8; i++) soft = blur(soft);
  expect(problemWith(soft)).toBe("blurred");
});
it("does not call a dark cover in good light a dark photo", () => {
  // Mostly black, with a small white title.
  const cover: Gray = { width: 600, height: 900, data: Uint8Array.from({ length: 540_000 }, (_, i) => (i > 527_000 ? ((i >> 2) % 2 ? 230 : 40) : 12)) };
  expect(problemWith(cover)).toBeUndefined();
});
it("does not call a plain picture blurred", () => expect(problemWith({ width: 300, height: 400, data: new Uint8Array(120_000).fill(200) })).toBeUndefined());
it("does not call a small picture from a website blurred", () => {
  const cover = toGray(drawCover(3));
  for (const height of [150, 250, 400]) expect(problemWith(resize(cover, Math.round(height / 1.5), height))).toBeUndefined();
});
