import { expect, it } from "vitest";
import type { Rgba } from "./image.ts";
import { cutLine, findLines, spell, type Line } from "./text.ts";

/** A map of 100 by 80 with a filled bar, turned by `angle` degrees. */
function bar(cx: number, cy: number, long: number, thick: number, angle = 0, value = 0.9) {
  const width = 100, height = 80, data = new Float32Array(width * height);
  const cos = Math.cos((angle * Math.PI) / 180), sin = Math.sin((angle * Math.PI) / 180);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const along = (x - cx) * cos + (y - cy) * sin, across = (y - cy) * cos - (x - cx) * sin;
    if (Math.abs(along) <= long / 2 && Math.abs(across) <= thick / 2) data[y * width + x] = value;
  }
  return { width, height, data };
}

it("finds a line of text and makes room around it", () => {
  const [line, ...more] = findLines(bar(50, 40, 40, 8));
  expect(more).toHaveLength(0);
  expect(line.x).toBeCloseTo(0.505, 1);
  expect(line.y).toBeCloseTo(0.506, 1);
  expect(line.long * 100).toBeGreaterThan(46);
  expect(line.thick * 100).toBeGreaterThan(14);
  expect(line.angle).toBeCloseTo(0, 1);
});

it("finds a tilted line and reads upwards along a spine", () => {
  expect(findLines(bar(50, 40, 40, 8, 20))[0].angle).toBeCloseTo((20 * Math.PI) / 180, 1);
  expect(Math.abs(findLines(bar(50, 40, 8, 50))[0].angle)).toBeCloseTo(Math.PI / 2, 1);
});

it("leaves out specks and faint spots", () => {
  expect(findLines(bar(50, 40, 1, 1))).toEqual([]);
  expect(findLines(bar(50, 40, 40, 8, 0, 0.35))).toEqual([]);
  expect(findLines({ width: 4, height: 4, data: new Float32Array(16) })).toEqual([]);
});

it("cuts a line out upright, 48 pixels high", () => {
  const width = 200, height = 200, data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) for (let x = 100; x < width; x++) data[(y * width + x) * 4] = 0; // right half has no red
  const flat: Line = { x: 0.5, y: 0.5, long: 0.5, thick: 0.125, angle: 0 };
  const cut = cutLine({ width, height, data } as Rgba, flat);
  expect(cut.width).toBe(192);
  expect(cut.data).toHaveLength(3 * 48 * 192);
  const red = 2 * 48 * 192; // the model wants blue, green, red
  expect(cut.data[red + 10]).toBeCloseTo(1, 5);
  expect(cut.data[red + 180]).toBeCloseTo(-1, 5);
  expect(cut.data[10]).toBeCloseTo(1, 5);
});

it("spells the most likely letters, once each, and gives nothing when unsure", () => {
  const letters = " AB"; // 0 is "no letter"
  const steps = (...rows: number[][]) => Float32Array.from(rows.flat());
  expect(spell(steps([0, 0.9, 0.1], [0, 0.8, 0.2], [1, 0, 0], [0, 0.9, 0.1], [0, 0.1, 0.9]), letters)).toBe("AAB");
  expect(spell(steps([0.3, 0.4, 0.3], [0.3, 0.3, 0.4]), letters)).toBe("");
  expect(spell(steps([1, 0, 0]), letters)).toBe("");
});
