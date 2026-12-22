import type { Rgba } from "./image.ts";
import type { CoverBook, CoverEntry, Scored } from "./match.ts";

/*
 * When no cover matches, a small vision model (vision.ts) describes what the photo looks like as LOOK_SIZE numbers, and
 * the covers with the nearest description are suggested. These are guesses: never show one as the shopper's book.
 */

export const LOOK_SIZE = 1280;
export const MAX_SIMILAR = 6;
/** How much one matching detail adds to the likeness (0 to 1). Measured: 0.005 to 0.01 works best. */
const DETAIL_WORTH = 0.01;

/** The look of a cover, one byte per number. Only the proportions count, so the largest becomes 255. */
export function packLook(look: Float32Array): Uint8Array {
  const most = look.reduce((a, b) => Math.max(a, b), 0) || 1;
  return Uint8Array.from(look, (v) => Math.max(0, Math.round((v / most) * 255)));
}

/** The whole photo and two closer cuts, because a book seldom fills the photo. */
export function views(photo: Rgba): Rgba[] {
  return [1, 0.8, 0.62].map((part) => {
    if (part === 1) return photo;
    const width = Math.max(1, Math.round(photo.width * part));
    const height = Math.max(1, Math.round(photo.height * part));
    const left = (photo.width - width) >> 1;
    const top = (photo.height - height) >> 1;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      const start = ((top + y) * photo.width + left) * 4;
      data.set(photo.data.subarray(start, start + width * 4), y * width * 4);
    }
    return { width, height, data };
  });
}

/** 0 (nothing alike) to 1 (the same). */
function likeness(photo: Float32Array, cover: Uint8Array): number {
  let both = 0, a = 0, b = 0;
  for (let i = 0; i < photo.length; i++) {
    both += photo[i] * cover[i];
    a += photo[i] * photo[i];
    b += cover[i] * cover[i];
  }
  return a && b ? both / Math.sqrt(a * b) : 0;
}

export function similarCovers(photoLooks: Float32Array[], scored: Scored[], covers: CoverEntry[]): CoverBook[] {
  const details = new Map(scored.map((s) => [s.book.id, s.score]));
  return covers
    .flatMap(({ id, title, cover, inSeries, look }) =>
      look ? [{ book: { id, title, cover, inSeries }, value: Math.max(...photoLooks.map((p) => likeness(p, look))) + DETAIL_WORTH * (details.get(id) ?? 0) }] : [])
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_SIMILAR)
    .map(({ book }) => book);
}
