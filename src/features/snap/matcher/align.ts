import { mulberry32 } from "./random.ts";

const TRIES = 500;
const TOLERANCE = 6;

/**
 * The transform (8 numbers, the ninth is 1) that moves four points onto four others, as a flat page seen by a camera.
 * `from` and `to` hold x, y pairs. Null when three of the points are in one line.
 */
export function fourPointTransform(from: ArrayLike<number>, to: ArrayLike<number>): Float64Array | null {
  const m = new Float64Array(72);
  for (let i = 0; i < 4; i++) {
    const x = from[i * 2], y = from[i * 2 + 1], u = to[i * 2], v = to[i * 2 + 1];
    m.set([x, y, 1, 0, 0, 0, -u * x, -u * y, u], i * 18);
    m.set([0, 0, 0, x, y, 1, -v * x, -v * y, v], i * 18 + 9);
  }
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r * 9 + c]) > Math.abs(m[pivot * 9 + c])) pivot = r;
    if (Math.abs(m[pivot * 9 + c]) < 1e-9) return null;
    if (pivot !== c)
      for (let j = c; j < 9; j++) [m[c * 9 + j], m[pivot * 9 + j]] = [m[pivot * 9 + j], m[c * 9 + j]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const k = m[r * 9 + c] / m[c * 9 + c];
      if (k !== 0) for (let j = c; j < 9; j++) m[r * 9 + j] -= k * m[c * 9 + j];
    }
  }
  return Float64Array.from({ length: 8 }, (_, i) => m[i * 9 + 8] / m[i * 9 + i]);
}

/** Where the transform `t` puts the point x, y. */
export function movePoint(t: Float64Array, x: number, y: number): [x: number, y: number] {
  const z = t[6] * x + t[7] * y + 1;
  return [(t[0] * x + t[1] * y + t[2]) / z, (t[3] * x + t[4] * y + t[5]) / z];
}

/** Height of a strip across the cover, an eighth of its 480 pixels. */
const STRIP = 60;

/**
 * `score`: details that line up. `elsewhere`: those of them outside the strip of the cover that holds the most.
 * `place`: moves a point of the cover onto the photo.
 */
export type Aligned = { score: number; elsewhere: number; place: Float64Array | null };
const NOTHING: Aligned = { score: 0, elsewhere: 0, place: null };

function busiestStrip(heights: number[]): number {
  const sorted = [...heights].sort((a, b) => a - b);
  let most = 0;
  for (let first = 0, last = 0; last < sorted.length; last++) {
    while (sorted[last] - sorted[first] > STRIP) first++;
    most = Math.max(most, last - first + 1);
  }
  return most;
}

/**
 * How many pairs of points agree on one flat cover seen from one side (RANSAC). `from` and `to` hold x, y pairs.
 * Always gives the same answer for the same points.
 */
export function countAligned(from: Float32Array, to: Float32Array, seed = 1): Aligned {
  const pairs = from.length / 2;
  if (pairs < 4) return NOTHING;
  const random = mulberry32(seed);
  const a = new Float64Array(8);
  const b = new Float64Array(8);
  let best: number[] = []; // pair numbers
  let place: Float64Array | null = null;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const picked: number[] = [];
    while (picked.length < 4) {
      const i = Math.floor(random() * pairs);
      if (!picked.includes(i)) picked.push(i);
    }
    picked.forEach((p, i) => {
      a.set([from[p * 2], from[p * 2 + 1]], i * 2);
      b.set([to[p * 2], to[p * 2 + 1]], i * 2);
    });
    const t = fourPointTransform(a, b);
    if (!t) continue;
    // A real cover is not mirrored, squashed flat or blown up.
    const size = t[0] * t[4] - t[1] * t[3];
    if (!(size > 0.1 && size < 20)) continue;
    const aligned: number[] = [];
    for (let i = 0; i < pairs; i++) {
      const x = from[i * 2], y = from[i * 2 + 1];
      const z = t[6] * x + t[7] * y + 1;
      if (z <= 0) continue;
      const dx = (t[0] * x + t[1] * y + t[2]) / z - to[i * 2];
      const dy = (t[3] * x + t[4] * y + t[5]) / z - to[i * 2 + 1];
      if (dx * dx + dy * dy <= TOLERANCE * TOLERANCE) aligned.push(i);
    }
    if (aligned.length > best.length) {
      best = aligned;
      place = t;
    }
  }
  const heights = best.map((i) => from[i * 2 + 1]);
  return { score: best.length, elsewhere: best.length - busiestStrip(heights), place };
}
