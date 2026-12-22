import { blur, fitInside, type Gray } from "./image.ts";
import { PHOTO_SIDE } from "./features.ts";

export type PhotoProblem = "dark" | "blurred";

/** Measured on 112 photos: in the dark even the bright parts stay below 47, in other photos they reach 161 or more. */
const DARK = 60;
/**
 * Blurring a clear photo once more softens its clearest edges to 0.13 to 0.38 of what they were; a photo that is already
 * blurred keeps 0.63 or more. Unlike the edges alone, this does not depend on how colourful the cover is.
 */
const SOFT = 0.5;

/** The value that the share `part` of `counts` stays below. */
function level(counts: Int32Array, part: number): number {
  let left = counts.reduce((a, b) => a + b, 0) * part;
  return counts.findIndex((count) => (left -= count) < 0);
}

function clearestEdges({ width, height, data }: Gray): number {
  const edges = new Int32Array(1021);
  for (let y = 2; y < height - 2; y += 2)
    for (let x = 2; x < width - 2; x += 2) {
      const i = y * width + x;
      edges[Math.abs(4 * data[i] - data[i - 2] - data[i + 2] - data[i - 2 * width] - data[i + 2 * width])]++;
    }
  return level(edges, 0.99);
}

/** Why a photo may show too little to find a book, so the shopper knows what to change. */
export function problemWith(whole: Gray): PhotoProblem | undefined {
  const photo = fitInside(whole, PHOTO_SIDE);
  const bright = new Int32Array(256);
  for (const value of photo.data) bright[value]++;
  if (level(bright, 0.95) < DARK) return "dark";
  const edges = clearestEdges(photo);
  return edges > 0 && clearestEdges(blur(photo)) > SOFT * edges ? "blurred" : undefined;
}
