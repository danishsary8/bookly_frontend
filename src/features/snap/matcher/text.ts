import type { Rgba } from "./image.ts";

/*
 * The steps around the two text models of reader.ts: from "how likely is each pixel text" to lines, from a line to the
 * picture the second model reads, and from its answer to letters. The numbers are those the models were trained with.
 */

/** A line of text in a photo: its middle and sizes as parts of the photo's width (`y`: of its height), and its turn. */
export type Line = { x: number; y: number; long: number; thick: number; angle: number };
type Likely = { width: number; height: number; data: Float32Array };

const TEXT = 0.3;
const SURE_TEXT = 0.5;
const SMALLEST = 3;
/** The first model marks only the middle of the letters. */
const GROW = 1.6;
/** Large letters first; more lines than this is a page of text, not a cover. */
const MAX_LINES = 24;
/** The height of the picture that the second model reads. */
export const READ_HEIGHT = 48;
const READ_WIDTH = 1200;
const SURE_LETTERS = 0.5;

/** The smallest rectangle around the points, found by trying every angle in steps of 2 degrees. */
function rectangle(points: number[]) {
  let best = { cx: 0, cy: 0, long: 0, thick: 0, angle: 0, area: Infinity };
  for (let degrees = 0; degrees < 90; degrees += 2) {
    const angle = (degrees * Math.PI) / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      const u = points[i] * cos + points[i + 1] * sin;
      const v = points[i + 1] * cos - points[i] * sin;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    const wide = u1 - u0 + 1, high = v1 - v0 + 1;
    if (wide * high >= best.area) continue;
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    best = { cx: u * cos - v * sin, cy: u * sin + v * cos, long: wide, thick: high, angle, area: wide * high };
  }
  // Text runs along the long side. A nearly upright line is a title along a spine, or stacked letters.
  if (best.thick > best.long * 1.5) return { ...best, long: best.thick, thick: best.long, angle: best.angle + (best.angle > Math.PI / 4 ? -Math.PI / 2 : Math.PI / 2) };
  if (best.angle > Math.PI / 4) return { ...best, long: best.thick, thick: best.long, angle: best.angle - Math.PI / 2 };
  return best;
}

export function findLines({ width, height, data }: Likely): Line[] {
  const done = new Uint8Array(data.length);
  const lines: Line[] = [];
  for (let start = 0; start < data.length; start++) {
    if (done[start] || data[start] <= TEXT) continue;
    done[start] = 1;
    const spot = [start];
    const edge: number[] = [];
    let sum = 0;
    for (let k = 0; k < spot.length; k++) {
      const at = spot[k], x = at % width, y = (at - x) / width;
      sum += data[at];
      let inner = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, next = ny * width + nx;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || data[next] <= TEXT) continue;
          inner++;
          if (!done[next]) {
            done[next] = 1;
            spot.push(next);
          }
        }
      if (inner < 9) edge.push(x, y);
    }
    if (sum / spot.length < SURE_TEXT) continue;
    const { cx, cy, long, thick, angle } = rectangle(edge);
    if (thick < SMALLEST) continue;
    const room = (GROW * long * thick) / (long + thick); // on both sides together
    lines.push({ x: (cx + 0.5) / width, y: (cy + 0.5) / height, long: (long + room) / width, thick: (thick + room) / width, angle });
  }
  return lines.sort((a, b) => b.thick - a.thick).slice(0, MAX_LINES).sort((a, b) => a.y - b.y);
}

/** The line, upright and READ_HEIGHT high, as the second model wants it: blue, green, red, each from -1 to 1. */
export function cutLine(photo: Rgba, line: Line): { width: number; data: Float32Array } {
  const long = line.long * photo.width, thick = line.thick * photo.width;
  const width = Math.max(16, Math.min(READ_WIDTH, Math.round((long / thick) * READ_HEIGHT)));
  const out = new Float32Array(3 * READ_HEIGHT * width);
  const cos = Math.cos(line.angle), sin = Math.sin(line.angle);
  const stepU = long / width, stepV = thick / READ_HEIGHT;
  const tries = Math.min(6, Math.max(1, Math.round(stepV))); // large letters: average the pixels, not just pick one
  for (let row = 0; row < READ_HEIGHT; row++)
    for (let column = 0; column < width; column++) {
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < tries; i++)
        for (let j = 0; j < tries; j++) {
          const u = (column + (i + 0.5) / tries) * stepU - long / 2;
          const v = (row + (j + 0.5) / tries) * stepV - thick / 2;
          const x = Math.min(photo.width - 1.001, Math.max(0, line.x * photo.width + u * cos - v * sin - 0.5));
          const y = Math.min(photo.height - 1.001, Math.max(0, line.y * photo.height + u * sin + v * cos - 0.5));
          const left = Math.floor(x), top = Math.floor(y), px = x - left, py = y - top;
          const at = (top * photo.width + left) * 4, below = at + photo.width * 4;
          const mix = (c: number) => (photo.data[at + c] * (1 - px) + photo.data[at + 4 + c] * px) * (1 - py) + (photo.data[below + c] * (1 - px) + photo.data[below + 4 + c] * px) * py;
          r += mix(0);
          g += mix(1);
          b += mix(2);
        }
      const at = row * width + column, all = tries * tries * 127.5;
      out[at] = b / all - 1;
      out[at + READ_HEIGHT * width] = g / all - 1;
      out[at + 2 * READ_HEIGHT * width] = r / all - 1;
    }
  return { width, data: out };
}

/** `chances`: for every step along the line, how likely each of `letters` is. The first one means "no letter". */
export function spell(chances: Float32Array, letters: string): string {
  let text = "", sure = 0, last = 0;
  for (let step = 0; step < chances.length; step += letters.length) {
    let best = 0;
    for (let i = 1; i < letters.length; i++) if (chances[step + i] > chances[step + best]) best = i;
    if (best !== 0 && best !== last) {
      text += letters[best];
      sure += chances[step + best];
    }
    last = best;
  }
  return text.length > 0 && sure / text.length >= SURE_LETTERS ? text.trim() : "";
}
