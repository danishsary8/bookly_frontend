export type Gray = { width: number; height: number; data: Uint8Array };
export type Rgba = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };

export function toGray({ width, height, data }: Rgba): Gray {
  const out = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2] + 0.5;
  return { width, height, data: out };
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
  const pass = (src: Uint8Array | Float32Array, dst: Uint8Array | Float32Array, step: number, limit: (i: number) => [number, number]) => {
    for (let i = 0; i < src.length; i++) {
      const [before, after] = limit(i);
      let sum = 0;
      for (let k = -3; k <= 3; k++) sum += src[i + Math.max(-before, Math.min(after, k)) * step] * KERNEL[k + 3];
      dst[i] = sum;
    }
  };
  const half = new Float32Array(data.length);
  const out = new Uint8Array(data.length);
  pass(data, half, 1, (i) => [i % width, width - 1 - (i % width)]);
  pass(half, out, width, (i) => [Math.floor(i / width), height - 1 - Math.floor(i / width)]);
  return { width, height, data: out };
}
