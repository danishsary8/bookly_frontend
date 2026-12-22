import { describe, expect, it } from "vitest";
import { COVER_SIDE, findFeatures } from "./features.ts";
import { fitInside, toGray } from "./image.ts";
import { drawCover } from "./testPictures.ts";

const gray = (seed: number) => fitInside(toGray(drawCover(seed)), COVER_SIDE);

describe("findFeatures", () => {
  it("finds up to the maximum number of details", () => {
    const f = findFeatures(gray(1), 300);
    expect(f.count).toBeGreaterThan(150);
    expect(f.count).toBeLessThanOrEqual(300);
    expect(f.points).toHaveLength(f.count * 2);
    expect(f.bits).toHaveLength(f.count * 8);
  });
  it("gives the same answer every time", () => {
    expect(findFeatures(gray(1), 300)).toEqual(findFeatures(gray(1), 300));
  });
  it("finds nothing in a blank picture", () => {
    expect(findFeatures({ width: 300, height: 400, data: new Uint8Array(120000).fill(9) }, 300).count).toBe(0);
  });
  it("accepts a picture too small to use", () => {
    expect(findFeatures({ width: 10, height: 10, data: new Uint8Array(100) }, 300).count).toBe(0);
  });
});

describe("fitInside", () => {
  it("fits the long side and keeps the shape", () => {
    expect(fitInside({ width: 1000, height: 500, data: new Uint8Array(500000) }, 480)).toMatchObject({ width: 480, height: 240 });
  });
});
