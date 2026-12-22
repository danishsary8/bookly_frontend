export type Gray = { width: number; height: number; data: Uint8Array };
export type Rgba = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };

export function toGray({ width, height, data }: Rgba): Gray {
  const out = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2] + 0.5;
  return { width, height, data: out };
}

/** A `part` (0 to 1) of a picture with `size` bytes per pixel: the middle, or towards an edge with `across` and `down` (0 to 1). */
export function cutPart<T extends Gray | Rgba>(img: T, part: number, size: 1 | 4, across = 0.5, down = 0.5): T {
  if (part >= 1) return img;
  const width = Math.max(1, Math.round(img.width * part));
  const height = Math.max(1, Math.round(img.height * part));
  const left = Math.floor((img.width - width) * across);
  const top = Math.floor((img.height - height) * down);
  const data = new Uint8Array(width * height * size);
  for (let y = 0; y < height; y++) {
    const start = ((top + y) * img.width + left) * size;
    data.set(img.data.subarray(start, start + width * size), y * width * size);
  }
  return { ...img, width, height, data };
}

/** How much each source pixel adds to each new pixel, along one side. */
function weights(from: number, to: number): { first: Int32Array; list: number[][] } {
  const ratio = from / to;
  const first = new Int32Array(to);
  const list: number[][] = [];
  for (let i = 0; i < to; i++) {
    const row: number[] = [];
    if (ratio > 1) {
      // Smaller: average every source pixel that the new pixel covers.
      const start = i * ratio;
      const end = Math.min(from, start + ratio);
      first[i] = Math.floor(start);
      for (let s = first[i]; s < end; s++) row.push((Math.min(end, s + 1) - Math.max(start, s)) / (end - start));
    } else {
      // Larger: blend the two nearest source pixels.
      const at = Math.min(from - 1, Math.max(0, (i + 0.5) * ratio - 0.5));
      first[i] = Math.floor(at);
      const part = at - first[i];
      row.push(1 - part);
      if (first[i] + 1 < from) row.push(part);
    }
    list.push(row);
  }
  return { first, list };
}

export function resize(img: Gray, width: number, height: number): Gray {
  if (img.width === width && img.height === height) return img;
  const across = weights(img.width, width);
  const down = weights(img.height, height);
  const rows = new Float32Array(width * img.height);
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < width; x++) {
      const row = across.list[x];
      const start = y * img.width + across.first[x];
      let sum = 0;
      for (let k = 0; k < row.length; k++) sum += img.data[start + k] * row[k];
      rows[y * width + x] = sum;
    }
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const column = down.list[y];
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = 0; k < column.length; k++) sum += rows[(down.first[y] + k) * width + x] * column[k];
      data[y * width + x] = sum + 0.5;
    }
  }
  return { width, height, data };
}

/** Resizes so the long side is `maxSide`, keeping the shape. */
export function fitInside(img: Gray, maxSide: number): Gray {
  const scale = maxSide / Math.max(img.width, img.height);
  return resize(img, Math.max(1, Math.round(img.width * scale)), Math.max(1, Math.round(img.height * scale)));
}

const KERNEL = (() => {
  const raw = Array.from({ length: 7 }, (_, i) => Math.exp(-((i - 3) ** 2) / 8));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / sum);
})();

/** 7x7 Gaussian blur, sigma 2. */
export function blur({ width, height, data }: Gray): Gray {
  const [k3, k2, k1, k0] = KERNEL;
  const half = new Float32Array(data.length);
  const out = new Uint8Array(data.length);
  const line = new Float32Array(width + 6); // one row with its edge pixels repeated
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width + 6; x++) line[x] = data[row + Math.max(0, Math.min(width - 1, x - 3))];
    for (let x = 0; x < width; x++)
      half[row + x] = line[x + 3] * k0 + (line[x + 2] + line[x + 4]) * k1 + (line[x + 1] + line[x + 5]) * k2 + (line[x] + line[x + 6]) * k3;
  }
  for (let y = 0; y < height; y++) {
    const at = (k: number) => Math.max(0, Math.min(height - 1, y + k)) * width;
    const a = at(-3), b = at(-2), c = at(-1), d = at(0), e = at(1), f = at(2), g = at(3);
    for (let x = 0; x < width; x++)
      out[d + x] = half[d + x] * k0 + (half[c + x] + half[e + x]) * k1 + (half[b + x] + half[f + x]) * k2 + (half[a + x] + half[g + x]) * k3 + 0.5;
  }
  return { width, height, data: out };
}
