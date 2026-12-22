import { fourPointTransform } from "./align.ts";
import { coverFeatures, photoFeatures, type Features } from "./features.ts";
import { resize, toGray, type Rgba } from "./image.ts";
import type { CoverEntry } from "./match.ts";
import { mulberry32 } from "./random.ts";

/* Fake covers and fake phone photos for the tests and the benchmark. Never imported by the website. */

export function drawCover(seed: number): Rgba {
  const width = 400;
  const height = 600;
  const random = mulberry32(seed * 7919);
  const data = new Uint8ClampedArray(width * height * 4);
  const colour = () => [random() * 255, random() * 255, random() * 255];
  const rect = (x: number, y: number, w: number, h: number, c: number[]) => {
    for (let yy = Math.max(0, y | 0); yy < Math.min(height, y + h); yy++)
      for (let xx = Math.max(0, x | 0); xx < Math.min(width, x + w); xx++) data.set([c[0], c[1], c[2], 255], (yy * width + xx) * 4);
  };
  rect(0, 0, width, height, colour());
  for (let i = 0; i < 7; i++) rect(random() * 340, random() * 520, 40 + random() * 160, 30 + random() * 160, colour());
  // Letter-like shapes: a few strokes inside small cells, in rows, like a title and an author.
  for (let row = 0; row < 5; row++) {
    const size = 22 + random() * 34;
    const ink = colour();
    const top = 40 + row * 110 + random() * 30;
    for (let x = 30; x < 360 - size; x += size * 1.1)
      for (let stroke = 0; stroke < 4; stroke++) {
        const upright = random() < 0.5;
        rect(x + random() * size * 0.6, top + random() * size * 0.6, upright ? size * 0.16 : size * 0.6, upright ? size * 0.6 : size * 0.16, ink);
      }
  }
  return { width, height, data };
}

/** A cover lying on a busy table, photographed by hand. `hard` adds more tilt, blur, uneven light, glare and a thumb. */
export function takePhoto(cover: Rgba, seed: number, hard: boolean): Rgba {
  const width = 960;
  const height = 1280;
  const random = mulberry32(seed * 104729 + (hard ? 1 : 0));
  const between = (a: number, b: number) => a + (b - a) * random();
  const { width: w, height: h } = cover;
  const scale = (700 / Math.max(w, h)) * (hard ? between(0.65, 1) : between(0.95, 1.2));
  const jitter = (hard ? 0.13 : 0.05) * w * scale;
  const angle = ((hard ? 25 : 8) * Math.PI * between(-1, 1)) / 180;
  const corners = [[0, 0], [w, 0], [w, h], [0, h]];
  const placed = corners.map(([x, y]) => {
    const px = (x - w / 2) * scale + between(-jitter, jitter);
    const py = (y - h / 2) * scale + between(-jitter, jitter);
    return [px * Math.cos(angle) - py * Math.sin(angle) + width / 2, px * Math.sin(angle) + py * Math.cos(angle) + height / 2];
  });
  const back = fourPointTransform(placed.flat(), corners.flat())!;
  const table = Array.from({ length: 25 * 33 * 3 }, () => between(60, 200));
  const tone = between(0.75, 1.15);
  const light = (hard ? 0.45 : 0.2) * 2;
  const lx = between(-1, 1) * light;
  const ly = between(-1, 1) * light;
  const glare = [between(300, 660), between(400, 880)];
  const thumbAt = placed[Math.floor(random() * 4)];
  const thumb = [thumbAt[0] * 0.8 + 96, thumbAt[1] * 0.8 + 128];
  const out = new Float32Array(width * height * 3);
  const shrink = Math.max(1, Math.round(1 / scale)); // average several source pixels when the cover is drawn smaller
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 3;
      const z = back[6] * x + back[7] * y + 1;
      const u = (back[0] * x + back[1] * y + back[2]) / z;
      const v = (back[3] * x + back[4] * y + back[5]) / z;
      const inside = u >= 0 && v >= 0 && u < w - 1 && v < h - 1;
      const isThumb = hard && (x - thumb[0]) ** 2 + (y - thumb[1]) ** 2 < 95 ** 2;
      const shade = (1 + (x / width - 0.5) * lx + (y / height - 0.5) * ly) * tone;
      const shine = hard ? 200 * Math.exp(-((x - glare[0]) ** 2 + (y - glare[1]) ** 2) / (2 * 90 ** 2)) : 0;
      for (let c = 0; c < 3; c++) {
        let value = 0;
        if (inside) {
          let n = 0;
          for (let j = 0; j < shrink; j++)
            for (let i = 0; i < shrink; i++) {
              const su = Math.min(w - 1.001, u + i);
              const sv = Math.min(h - 1.001, v + j);
              const x0 = su | 0, y0 = sv | 0, fx = su - x0, fy = sv - y0;
              const p = (yy: number, xx: number) => cover.data[(yy * w + xx) * 4 + c];
              value += (p(y0, x0) * (1 - fx) + p(y0, x0 + 1) * fx) * (1 - fy) + (p(y0 + 1, x0) * (1 - fx) + p(y0 + 1, x0 + 1) * fx) * fy;
              n++;
            }
          value /= n;
        } else {
          const cellX = x / 40, cellY = y / 40, i = cellX | 0, j = cellY | 0;
          const t = (a: number, b: number) => table[(b * 25 + a) * 3 + c] ?? 120;
          const fx = cellX - i, fy = cellY - j;
          value = (t(i, j) * (1 - fx) + t(i + 1, j) * fx) * (1 - fy) + (t(i, j + 1) * (1 - fx) + t(i + 1, j + 1) * fx) * fy;
        }
        out[at + c] = isThumb ? [200, 150, 120][c] : value * shade + shine;
      }
    }
  // Blur, then camera noise.
  const sigma = hard ? 1.8 : 0.8;
  const reach = Math.ceil(sigma * 2.5);
  const kernel = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma ** 2)));
  const sum = kernel.reduce((a, b) => a + b, 0);
  const pass = (src: Float32Array, step: number, along: (i: number) => number, length: number) => {
    const dst = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      const at = along(i);
      const inner = at >= reach && at < length - reach;
      let value = 0;
      for (let k = -reach; k <= reach; k++) value += src[i + (inner ? k : Math.max(-at, Math.min(length - 1 - at, k))) * step] * kernel[k + reach];
      dst[i] = value / sum;
    }
    return dst;
  };
  const soft = pass(
    pass(out, 3, (i) => ((i / 3) | 0) % width, width),
    3 * width, (i) => (i / (3 * width)) | 0, height,
  );
  const data = new Uint8ClampedArray(width * height * 4);
  const noise = hard ? 9 : 4;
  for (let i = 0; i < width * height; i++) {
    const grain = (random() + random() + random() - 1.5) * 2 * noise;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = soft[i * 3 + c] + grain;
    data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

export const lookAt = (photo: Rgba): Features => photoFeatures(toGray(photo));

/** A shop with 20 drawn covers, numbered 1 to 20. */
export const drawnShop = (): CoverEntry[] =>
  Array.from({ length: 20 }, (_, i) => ({
    id: i + 1, title: `B${i + 1}`, cover: `https://covers.test/${i + 1}.png`, inSeries: false, features: coverFeatures(toGray(drawCover(i + 1))),
  }));

/** `picture` made smaller and laid on a dark screen full of other things, off the middle. `size`: its share of the height. */
export function onBusyScreen(picture: Rgba, seed: number, size: number): Rgba {
  const width = 900;
  const height = 1200;
  const random = mulberry32(seed * 31337);
  const data = new Uint8ClampedArray(width * height * 4);
  const rect = (x: number, y: number, w: number, h: number, c: number[]) => {
    for (let yy = Math.max(0, y | 0); yy < Math.min(height, y + h); yy++)
      for (let xx = Math.max(0, x | 0); xx < Math.min(width, x + w); xx++) data.set([c[0], c[1], c[2], 255], (yy * width + xx) * 4);
  };
  rect(0, 0, width, height, [26, 28, 34]);
  for (let i = 0; i < 900; i++) {
    const long = random() < 0.5;
    rect(random() * width, random() * height, long ? 5 + random() * 22 : 3, long ? 3 : 5 + random() * 22, [90 + random() * 160, 90 + random() * 160, 90 + random() * 160]);
  }
  const h = Math.round(height * size);
  const w = Math.round((picture.width / picture.height) * h);
  const left = Math.round((width - w) * (0.4 + random() * 0.2));
  const top = Math.round((height - h) * (0.4 + random() * 0.2));
  for (let c = 0; c < 3; c++) {
    const one = new Uint8Array(picture.width * picture.height);
    for (let i = 0; i < one.length; i++) one[i] = picture.data[i * 4 + c];
    const small = resize({ width: picture.width, height: picture.height, data: one }, w, h).data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[((top + y) * width + left + x) * 4 + c] = small[y * w + x];
  }
  return { width, height, data };
}

/** A back cover with a book's barcode, turned by `angle` degrees. `unit`: width of the thinnest bar in pixels. */
export function drawBarcode(digits: string, { angle, unit }: { angle: number; unit: number }): Rgba {
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const R = L.map((code) => code.replace(/./g, (bit) => (bit === "0" ? "1" : "0")));
  const G = R.map((code) => [...code].reverse().join(""));
  const sets = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"][Number(digits[0])];
  const n = [...digits].map(Number);
  const bars = `101${[...sets].map((set, i) => (set === "L" ? L : G)[n[i + 1]]).join("")}01010${n.slice(7).map((d) => R[d]).join("")}101`;
  const width = 900;
  const height = 1000;
  const cos = Math.cos((angle * Math.PI) / 180);
  const sin = Math.sin((angle * Math.PI) / 180);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = (x - width / 2) * cos + (y - height / 2) * sin;
      const v = -(x - width / 2) * sin + (y - height / 2) * cos;
      const onLabel = Math.abs(u) < 60 * unit && Math.abs(v) < 36 * unit;
      const isBar = Math.abs(v) < 30 * unit && bars[Math.floor(u / unit + 47.5)] === "1";
      const value = isBar ? 30 : onLabel ? 235 : 120 + 20 * Math.sin(x / 30);
      data.set([value, value, value, 255], (y * width + x) * 4);
    }
  return { width, height, data };
}
