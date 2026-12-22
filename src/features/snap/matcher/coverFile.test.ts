import { describe, expect, it } from "vitest";
import { decodeCovers, encodeCovers, FORMAT_VERSION } from "./coverFile.ts";
import type { CoverEntry } from "./match.ts";

const cover = (id: number, title: string, count: number): CoverEntry => ({
  id, title, cover: `https://covers.test/${id}.jpg`, inSeries: id === 2,
  features: {
    count,
    points: Float32Array.from({ length: count * 2 }, (_, i) => (i * 13.37) % 480),
    bits: Uint32Array.from({ length: count * 8 }, (_, i) => Math.imul(i + id, 0x9e3779b1) >>> 0),
  },
});
const file = (covers: CoverEntry[]) => encodeCovers(covers).slice().buffer;

describe("cover file", () => {
  it("keeps titles, series, bits and positions", () => {
    const covers = [cover(1, "ទុំទាវ", 300), cover(2, "Naruto, Vol. 1", 7), cover(3, "Plain", 0)];
    const back = decodeCovers(file(covers));
    expect(back.map(({ id, title, cover, inSeries }) => ({ id, title, cover, inSeries }))).toEqual(covers.map(({ id, title, cover, inSeries }) => ({ id, title, cover, inSeries })));
    back.forEach(({ features }, i) => {
      expect(features.count).toBe(covers[i].features.count);
      expect(features.bits).toEqual(covers[i].features.bits);
      features.points.forEach((p, k) => expect(Math.abs(p - covers[i].features.points[k])).toBeLessThan(0.07));
    });
  });
  it("keeps the look of a cover, and that a cover has none", () => {
    const look = Uint8Array.from({ length: 1280 }, (_, i) => i % 256);
    const back = decodeCovers(file([{ ...cover(1, "A", 3), look }, cover(2, "B", 5), { ...cover(3, "C", 1), look }]));
    expect(back.map((c) => c.look)).toEqual([look, undefined, look]);
    expect(back[2].features.bits).toEqual(cover(3, "C", 1).features.bits);
  });
  it("keeps an empty shop", () => expect(decodeCovers(file([]))).toEqual([]));
  it("refuses a web page sent in its place", () => {
    expect(() => decodeCovers(new TextEncoder().encode("<!doctype html><html></html>").buffer)).toThrow("Not a cover file");
  });
  it("refuses a file that was cut off", () => {
    expect(() => decodeCovers(file([cover(1, "A", 20)]).slice(0, -40))).toThrow("Not a cover file");
    expect(() => decodeCovers(file([cover(1, "A", 20)]).slice(0, 20))).toThrow("Not a cover file");
  });
  it("refuses another version", () => {
    const other = file([cover(1, "A", 20)]);
    new DataView(other).setUint32(4, FORMAT_VERSION + 1, true);
    expect(() => decodeCovers(other)).toThrow("Not a cover file");
  });
});
