import { blur, fitInside, resize, type Gray } from "./image.ts";

/*
 * Finds small details (corners, letter edges) in a picture and describes each one in 256 bits, so that the same detail
 * gets nearly the same bits when the book is tilted, turned, further away or darker. The method is ORB (Rublee et al.,
 * 2011). Covers and photos must be treated exactly alike: after any change here, raise FORMAT_VERSION in coverFile.ts.
 */

export const COVER_SIDE = 480;
export const PHOTO_SIDE = 900;
export const COVER_DETAILS = 300;
export const PHOTO_DETAILS = 1000;

export type Features = {
  count: number;
  /** x, y pairs in the coordinates of the picture. */
  points: Float32Array;
  /** 8 numbers of 32 bits per detail. */
  bits: Uint32Array;
};

const SIZES = 8;
const STEP = 1.2;
const CONTRAST = 8;
/** Direction uses a radius of 15; comparisons reach at most 13 * sqrt(2) = 18.4 px once turned. */
const EDGE = 20;
const RADIUS = 15;

const RING = [[0, -3], [1, -3], [2, -2], [3, -1], [3, 0], [3, 1], [2, 2], [1, 3], [0, 3], [-1, 3], [-2, 2], [-3, 1], [-3, 0], [-3, -1], [-2, -2], [-1, -3]];

/**
 * The 256 pairs of points whose brightness is compared: x1, y1, x2, y2, each -13 to 13 written as one letter (A = -13).
 * This is the published ORB table, chosen by its authors by training on many pictures (Rublee et al., 2011; shipped with
 * OpenCV and scikit-image, BSD licence, Copyright (C) 2009, Willow Garage, Inc.). Random pairs found clearly fewer books.
 */
const PAIRS = Int8Array.from(
  "VKWSRPUBCWFPUBZAPAPZOGOTLDLJAACFAKBEXRYWAFFECUEZUUZTJIKNAPBKENGSZHZMKTLZHAJFYAZFRUSOSKXKQGTZFGHLLYMDAZFX"
  + "GQIKJPKUDBHYSBTGSHUMONRIWYYARURZPMRRJBLUFIGDRYWZNFOAALFPKLLQHWJEVZXUNWOQUIYDAHCNXUZOHKHZXEZJAVFBANFJQQUV"
  + "SUXGMUOBQDSTPJQDANASAGBZAQCVGZJUTDZVEMGHLINZBSGSQDVAGGJSKLMGPWSCCAIAMTNMSKSPJAJZEHETBDFJXPZKUZZZGAHSJWKR"
  + "UMZPGTIOAYBSKULHUFZGAGCBOKZZPHQNJQLAMAOWUOVHOMQZWOZTMEMQAADSUUXZZIZWTQUYSATXPBPQQVRHPTZAWBXQFRGWCZJHOZPF"
  + "TEUJPQQLTQYNQKVFUVWQCIHJDYIXIFKZDSENVMZHRHTCDZFURLTULNLZIFIPUHXZEAFFIAILVFWAECENOFOLUJWOLOMJYHZCBEHRQUUZ"
  + "SSXVNJPVEZIANUPZMPOUSYUEQSTFAJFWIWKKJGKBTSVNGTHZATILODQXROVJLLPAPBZZLANHROWQHDKIKAMOUSZCRLSGAWEIUOVTUFUT"
  + "GJGOFYGFATBFPRQWXIZQHIHUVKWFPBPVCLDQBAGECNDISKYVLAMZMFNWACBIDLDYKWLAPKQPEAJNJTKDJZLGHCJWTKTYAYISYYZTUIZL"
  + "MZNUJFKLGOHUABFAGLHFFSHEIMJSAUFXOSSAONXAWZXMSFXEMYOAEKHPMDOZAOFDVCXHPAQHUAZEDDIGDFFARHVSQZVAJPKKSAXBRASM"
  + "EWJQNQQEBOHOQPRFDDDWVAZZFBHIPPQUXTYFTVVBGXHSKEKWMAMSKGKRFLFQRPZZPIQYTEYAQMUZYMZRKNKTRCRZPJPODHFOAUCOAZCA"
  + "TNYANMORAQELEVHKAHFLSEVXPUQEMHMMWSYLYKZFQNQSMRNXQHRSANDSSVZYVWWHUJVBDRDWUQZRWGXLUNZLMHNC",
  (letter) => letter.charCodeAt(0) - 78,
);

type Corner = { x: number; y: number; strength: number };

/** FAST-9: at least 9 of the 16 pixels around a point, in a row, are all brighter or all darker than it. */
function isCorner(data: Uint8Array, at: number, ring: number[]): boolean {
  const high = data[at] + CONTRAST;
  const low = data[at] - CONTRAST;
  // Quick no: 9 in a row always include two of the four main compass points.
  let brightMain = 0;
  let darkMain = 0;
  for (let i = 0; i < 16; i += 4) {
    const value = data[at + ring[i]];
    if (value > high) brightMain++;
    else if (value < low) darkMain++;
  }
  if (brightMain < 2 && darkMain < 2) return false;
  let bright = 0;
  let dark = 0;
  for (let i = 0; i < 25; i++) {
    const value = data[at + ring[i & 15]];
    bright = value > high ? bright + 1 : 0;
    dark = value < low ? dark + 1 : 0;
    if (bright === 9 || dark === 9) return true;
  }
  return false;
}

/** Harris score over 7x7 pixels: high for real corners, low for plain edges. */
function strengthAt({ data, width }: Gray, x: number, y: number): number {
  let xx = 0, yy = 0, xy = 0;
  for (let j = -3; j <= 3; j++)
    for (let i = -3; i <= 3; i++) {
      const p = (y + j) * width + x + i;
      const a = data[p - width - 1], b = data[p - width], c = data[p - width + 1];
      const d = data[p - 1], f = data[p + 1];
      const g = data[p + width - 1], h = data[p + width], k = data[p + width + 1];
      const dx = c + 2 * f + k - a - 2 * d - g;
      const dy = g + 2 * h + k - a - 2 * b - c;
      xx += dx * dx;
      yy += dy * dy;
      xy += dx * dy;
    }
  return xx * yy - xy * xy - 0.04 * (xx + yy) ** 2;
}

function findCorners(img: Gray, max: number): Corner[] {
  const { width, height, data } = img;
  const ring = RING.map(([x, y]) => y * width + x);
  const strength = new Float64Array(width * height);
  const found: Corner[] = [];
  for (let y = EDGE; y < height - EDGE; y++)
    for (let x = EDGE; x < width - EDGE; x++)
      if (isCorner(data, y * width + x, ring)) {
        const value = strengthAt(img, x, y);
        if (value <= 0) continue;
        strength[y * width + x] = value;
        found.push({ x, y, strength: value });
      }
  return found
    .filter(({ x, y, strength: own }) => {
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const other = strength[(y + j) * width + x + i];
          // On a tie the first of the two stays.
          if (other > own || (other === own && (j < 0 || (j === 0 && i < 0)))) return false;
        }
      return true;
    })
    .sort((a, b) => b.strength - a.strength || a.y - b.y || a.x - b.x)
    .slice(0, max);
}

/** Direction from the point to the brightness centre around it, so a turned book gives the same description. */
function direction({ data, width }: Gray, x: number, y: number): [cos: number, sin: number] {
  let mx = 0, my = 0;
  for (let j = -RADIUS; j <= RADIUS; j++) {
    const reach = Math.floor(Math.sqrt(RADIUS * RADIUS - j * j));
    for (let i = -reach; i <= reach; i++) {
      const value = data[(y + j) * width + x + i];
      mx += i * value;
      my += j * value;
    }
  }
  const length = Math.hypot(mx, my);
  return length === 0 ? [1, 0] : [mx / length, my / length];
}

export function findFeatures(img: Gray, max: number): Features {
  const sizes = Array.from({ length: SIZES }, (_, i) => STEP ** -i)
    .map((scale) => ({ scale, width: Math.round(img.width * scale), height: Math.round(img.height * scale) }))
    .filter(({ width, height }) => Math.min(width, height) >= 2 * EDGE + 1);
  // Shared by side length, not area: details of the smaller copies survive a blurred photo best.
  const total = sizes.reduce((sum, s) => sum + s.scale, 0);
  const points: number[] = [];
  const bits: number[] = [];

  for (const { scale, width, height } of sizes) {
    const small = resize(img, width, height);
    const corners = findCorners(small, Math.floor((max * scale) / total));
    if (corners.length === 0) continue;
    const soft = blur(small).data;
    for (const { x, y } of corners) {
      const [cos, sin] = direction(small, x, y);
      const read = (px: number, py: number) => soft[(y + Math.round(px * sin + py * cos)) * width + x + Math.round(px * cos - py * sin)];
      for (let word = 0; word < 8; word++) {
        let value = 0;
        for (let bit = 0; bit < 32; bit++) {
          const p = (word * 32 + bit) * 4;
          if (read(PAIRS[p], PAIRS[p + 1]) < read(PAIRS[p + 2], PAIRS[p + 3])) value |= 1 << bit;
        }
        bits.push(value >>> 0);
      }
      points.push((x * img.width) / width, (y * img.height) / height);
    }
  }
  return { count: points.length / 2, points: Float32Array.from(points), bits: Uint32Array.from(bits) };
}

export const coverFeatures = (cover: Gray): Features => findFeatures(fitInside(cover, COVER_SIDE), COVER_DETAILS);
export const photoFeatures = (photo: Gray): Features => findFeatures(fitInside(photo, PHOTO_SIDE), PHOTO_DETAILS);
