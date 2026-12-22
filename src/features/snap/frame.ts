import type { Box } from "./snapClient";

/* The frame around the part of the photo to search. All numbers are parts of the photo, 0 to 1. */

const SMALLEST = 0.2;
export const KEY_STEP = 0.03;
export const CORNERS = ["nw", "ne", "sw", "se"] as const;
export type Corner = (typeof CORNERS)[number];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** The frame after one of its corners moved by dx, dy (parts of the photo). */
export function moveCorner(box: Box, corner: Corner, dx: number, dy: number): Box {
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const x1 = corner.endsWith("w") ? clamp(box.x + dx, 0, right - SMALLEST) : box.x;
  const x2 = corner.endsWith("e") ? clamp(right + dx, box.x + SMALLEST, 1) : right;
  const y1 = corner.startsWith("n") ? clamp(box.y + dy, 0, bottom - SMALLEST) : box.y;
  const y2 = corner.startsWith("s") ? clamp(bottom + dy, box.y + SMALLEST, 1) : bottom;
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

export const moveBox = (box: Box, dx: number, dy: number): Box => ({ ...box, x: clamp(box.x + dx, 0, 1 - box.width), y: clamp(box.y + dy, 0, 1 - box.height) });
