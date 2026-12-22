import { expect, it } from "vitest";
import { moveBox, moveCorner } from "./frame";

const whole = { x: 0, y: 0, width: 1, height: 1 };

it("moves one corner and keeps the opposite one", () => {
  const box = moveCorner(whole, "nw", 0.25, 0.5);
  expect(box).toEqual({ x: 0.25, y: 0.5, width: 0.75, height: 0.5 });
  expect(moveCorner(box, "se", -0.25, -0.25)).toEqual({ x: 0.25, y: 0.5, width: 0.5, height: 0.25 });
  expect(moveCorner(whole, "ne", -0.5, 0.25)).toEqual({ x: 0, y: 0.25, width: 0.5, height: 0.75 });
  expect(moveCorner(whole, "sw", 0.5, -0.25)).toEqual({ x: 0.5, y: 0, width: 0.5, height: 0.75 });
});

it("never leaves the photo and never gets too small to hold", () => {
  expect(moveCorner(whole, "se", 5, 5)).toEqual(whole);
  const small = moveCorner(whole, "nw", 5, 5);
  expect([small.width, small.height].map((n) => +n.toFixed(6))).toEqual([0.2, 0.2]);
  expect(moveBox({ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }, 5, -5)).toEqual({ x: 0.5, y: 0, width: 0.5, height: 0.5 });
});
