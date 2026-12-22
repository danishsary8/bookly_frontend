import { describe, expect, it } from "vitest";
import { decide, scoreCovers, sure, type CoverEntry, type Scored } from "./match.ts";
import { drawCover, drawnShop, lookAt, takePhoto } from "./testPictures.ts";

const s = (id: number, score: number, inSeries = false, elsewhere = 10, left?: number): Scored => ({
  book: { id, title: `B${id}`, cover: "", inSeries }, score, elsewhere, place: null,
  outline: left === undefined ? undefined : [left, 0.3, left + 0.3, 0.3, left + 0.3, 0.7, left, 0.7],
});

describe("decide", () => {
  it.each<[string, Scored[], string, number[]]>([
    ["a clear winner", [s(1, 80), s(2, 9)], "best", [1]],
    ["exactly the best score", [s(1, 25)], "best", [1]],
    ["two alike", [s(1, 87), s(2, 70)], "close", [1, 2]],
    ["a runner-up close behind, though weak itself", [s(1, 25), s(2, 19), s(3, 18)], "close", [1, 2]],
    ["a runner-up just far enough behind", [s(1, 30), s(2, 20)], "best", [1]],
    ["a weak score", [s(1, 21)], "close", [1]],
    ["only the publisher's band alike", [s(1, 39, false, 9)], "close", [1]],
    ["one busy area, but a strong score", [s(1, 60, false, 0)], "best", [1]],
    ["a wide band alike, as on two books of one series", [s(1, 46, false, 3)], "close", [1]],
    ["two books side by side", [s(1, 200, false, 90, 0.05), s(2, 60, false, 20, 0.6)], "close", [1, 2]],
    ["a look-alike in the same place", [s(1, 200, false, 90, 0.05), s(2, 60, false, 20, 0.1)], "best", [1]],
    ["something weak beside a clear book", [s(1, 200, false, 90, 0.05), s(2, 24, false, 9, 0.6)], "best", [1]],
    ["a series book", [s(1, 90, true), s(2, 30, true)], "close", [1, 2]],
    ["too weak", [s(1, 19)], "none", []],
    ["an empty shop", [], "none", []],
  ])("%s", (_name, scored, kind, ids) => {
    const result = decide(scored);
    expect(result.kind).toBe(kind);
    expect(result.books.map((b) => b.book.id)).toEqual(ids);
  });
});

describe("scoreCovers", () => {
  const covers = drawnShop();
  const look = (seed: number, hard: boolean) => decide(scoreCovers(lookAt(takePhoto(drawCover(seed), seed, hard)), covers));

  it("finds the right cover in every easy photo", { timeout: 60_000 }, () => {
    for (const { id } of covers) expect(look(id, false)).toMatchObject({ kind: "best", books: [{ book: { id } }] });
  });
  it("does not claim a cover that is not in the shop", { timeout: 60_000 }, () => {
    for (let seed = 101; seed <= 110; seed++) expect(look(seed, false).kind).toBe("none");
  });
  it("stays fast and right in a shop of 400 covers", { timeout: 60_000 }, () => {
    // 20 covers under other numbers fill the shop; their details are shuffled so that none of them is a real copy.
    const shop = Array.from({ length: 400 }, (_, i): CoverEntry => {
      const cover = covers[i % 20];
      if (i < 20) return cover;
      const bits = cover.features.bits.map((v, k) => (v ^ Math.imul(i * 8 + k, 0x9e3779b1)) >>> 0);
      return { ...cover, id: i + 1, features: { ...cover.features, bits } };
    });
    const photo = lookAt(takePhoto(drawCover(7), 7, false));
    decide(scoreCovers(photo, shop));
    const start = performance.now();
    const result = decide(scoreCovers(photo, shop));
    expect(performance.now() - start).toBeLessThan(3000);
    expect(result).toMatchObject({ kind: "best", books: [{ book: { id: 7 } }] });
  });
  it("answers none for a photo with no details", () => {
    expect(decide(scoreCovers({ count: 0, points: new Float32Array(), bits: new Uint32Array() }, covers)).kind).toBe("none");
  });
});

describe("sure", () => {
  it.each<[string, Scored[], boolean]>([
    ["one clear book in the middle", [s(1, 80, false, 20, 0.35)], true],
    ["one clear book beside the middle: the shopper aimed at another one", [s(1, 80, false, 20, 0.6)], false],
    ["one band of the cover", [s(1, 46, false, 3, 0.35)], false],
    ["two books", [s(1, 80, false, 20, 0.35), s(2, 80, false, 20, 0.7)], false],
    ["nothing", [], false],
  ])("%s", (_name, books, expected) => expect(sure({ kind: "close", books })).toBe(expected));
});
