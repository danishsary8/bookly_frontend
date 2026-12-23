import { describe, expect, it } from "vitest";
import type { CoverEntry, Scored } from "./match.ts";
import { packLook, similarCovers, views } from "./similar.ts";

const cover = (id: number, look?: number[]): CoverEntry => ({
  id, title: `B${id}`, cover: "", inSeries: false,
  features: { count: 0, points: new Float32Array(), bits: new Uint32Array() },
  look: look && packLook(Float32Array.from(look)),
});
const scored = (id: number, score: number): Scored => ({ book: { id, title: `B${id}`, cover: "", inSeries: false }, score, elsewhere: 0, place: null });
const ids = (books: { id: number }[]) => books.map((b) => b.id);

describe("similarCovers", () => {
  it("puts the covers that look most like the photo first", () => {
    const shop = [cover(1, [0, 1, 0]), cover(2, [5, 1, 0]), cover(3, [1, 1, 0])];
    expect(ids(similarCovers([Float32Array.from([1, 0, 0])], [], shop))).toEqual([2, 3, 1]);
  });
  it("uses the view of the photo that fits best", () => {
    const shop = [cover(1, [1, 0, 0]), cover(2, [0.6, 0.8, 0])];
    expect(ids(similarCovers([Float32Array.from([1, 0, 0]), Float32Array.from([0, 0.1, 1])], [], shop))).toEqual([1, 2]);
    expect(ids(similarCovers([Float32Array.from([0.6, 0.8, 0]), Float32Array.from([0, 0, 1])], [], shop))).toEqual([2, 1]);
  });
  it("lets a few matching details move a book up", () => {
    const shop = [cover(1, [1, 0.3, 0]), cover(2, [1, 0.5, 0])];
    const photo = [Float32Array.from([1, 0, 0])];
    expect(ids(similarCovers(photo, [], shop))).toEqual([1, 2]);
    expect(ids(similarCovers(photo, [scored(2, 19)], shop))).toEqual([2, 1]);
  });
  it("offers at most six and leaves out covers without a look", () => {
    const shop = Array.from({ length: 9 }, (_, i) => cover(i + 1, i === 0 ? undefined : [1, i, 0]));
    const found = ids(similarCovers([Float32Array.from([1, 0, 0])], [], shop));
    expect(found).toEqual([2, 3, 4, 5, 6, 7]);
  });
});

describe("views", () => {
  it("gives the whole photo and two closer cuts around the middle", () => {
    const data = new Uint8ClampedArray(100 * 50 * 4);
    for (const y of [24, 25]) for (const x of [49, 50]) data[(y * 100 + x) * 4] = 200; // a red dot in the middle
    const cuts = views({ width: 100, height: 50, data });
    expect(cuts.map((v) => [v.width, v.height])).toEqual([[100, 50], [80, 40], [62, 31]]);
    for (const { width, height, data: d } of cuts) expect(d[((height >> 1) * width + (width >> 1)) * 4]).toBe(200);
  });
});
