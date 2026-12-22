import { describe, expect, it } from "vitest";
import { countAligned, movePoint } from "./align.ts";

/** Points on a cover, and the same points moved by (30, 12) in the photo. */
const moved = (points: [number, number][]) =>
  countAligned(Float32Array.from(points.flat()), Float32Array.from(points.flatMap(([x, y]) => [x + 30, y + 12])));

describe("countAligned", () => {
  it("counts the details that lie outside the busiest strip", () => {
    const strip = Array.from({ length: 20 }, (_, i): [number, number] => [10 + i * 15, 340 + ((i * 7) % 40)]);
    const others: [number, number][] = [[40, 60], [200, 90], [120, 150], [260, 220], [80, 250]];
    expect(moved([...strip, ...others])).toMatchObject({ score: 25, elsewhere: 5 });
  });
  it("answers zero with too few details", () => expect(moved([[1, 1], [2, 5], [9, 3]])).toEqual({ score: 0, elsewhere: 0, place: null }));
  it("tells where the cover lies in the photo", () => {
    const { place } = moved([[10, 10], [200, 30], [180, 400], [20, 300], [90, 160]]);
    const [x, y] = movePoint(place!, 0, 0);
    expect(x).toBeCloseTo(30, 1);
    expect(y).toBeCloseTo(12, 1);
  });
});
