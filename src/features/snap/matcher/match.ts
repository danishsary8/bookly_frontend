import { countAligned, type Aligned } from "./align.ts";
import type { Features } from "./features.ts";
import type { PhotoProblem } from "./quality.ts";

/** Matching details needed to say "Is this your book?". */
export const BEST_SCORE = 25;
/** Matching details needed to offer a book as one of several. */
export const CLOSE_SCORE = 20;
/** The best book must score this many times the second one, or both are offered. */
export const CLEAR_LEAD = 1.5;
/**
 * A score below STRONG_SCORE also needs this many matching details outside the busiest strip of the cover. Publishers put
 * the same band on different books: a photo of Penguin's Frankenstein matches Penguin's Wuthering Heights with 27 details,
 * nearly all in that band. Two covers of one series reach 46 that way.
 */
export const BEST_ELSEWHERE = 10;
export const STRONG_SCORE = 60;
export const MAX_CLOSE = 6;

/** Two descriptions of the same detail differ in fewer bits than this, out of 256. */
const MAX_DIFFERENT = 70;
/** ...and clearly fewer than the second nearest detail of the same cover. */
const NEAREST_RATIO = 0.8;
/** Covers that get the full comparison, and of those the ones that get the position check. */
const SHORTLIST = 15;
/** For the shortlist only very near details count: every cover has some that are roughly alike (measured on real covers). */
const VOTE_DIFFERENT = 50;
const CANDIDATES = 12;
const MIN_PAIRS = 6;

export type CoverBook = { id: number; title: string; cover: string; inSeries: boolean };
/** `look`: what the vision model sees (similar.ts); missing when it could not be made. */
export type CoverEntry = CoverBook & { features: Features; look?: Uint8Array };
/** `outline`: the corners of the cover in the photo (x, y from 0 to 1 four times), filled in by search.ts. */
export type Scored = { book: CoverBook; outline?: number[] } & Aligned;
/** `problem`: with "none", what is wrong with the photo, if anything. */
export type SnapResult = { kind: "best" | "close" | "none"; books: Scored[]; problem?: PhotoProblem };

function countBits(v: number): number {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** Photo detail number, cover detail number, for every detail that has one clear partner on the cover. */
function pairUp(photo: Features, cover: Features): number[] {
  const pairs: number[] = [];
  const p = photo.bits;
  const c = cover.bits;
  for (let i = 0; i < photo.count; i++) {
    let first = 257, second = 257, partner = -1;
    for (let j = 0; j < cover.count; j++) {
      let different = 0;
      for (let w = 0; w < 8 && different < second; w++) different += countBits(p[i * 8 + w] ^ c[j * 8 + w]);
      if (different < first) {
        second = first;
        first = different;
        partner = j;
      } else if (different < second) second = different;
    }
    if (first < MAX_DIFFERENT && first < NEAREST_RATIO * second) pairs.push(i, partner);
  }
  return pairs;
}

/*
 * Shortlist: comparing every detail with every cover takes seconds in a full shop. Two views of one detail differ in few
 * bits, so they usually agree completely in at least one of 21 groups of 12 bits. A table per group finds those at once.
 */
const GROUPS = 21;
const KEYS = 1 << 12;
type Index = { starts: Int32Array; details: Int32Array; owner: Int32Array; bits: Uint32Array };

/** Group `g` (12 bits) of the description that starts at `at`. */
function keyOf(bits: Uint32Array, at: number, g: number): number {
  const bit = g * 12;
  const word = bit >>> 5;
  const shift = bit & 31;
  const low = bits[at + word] >>> shift;
  return (shift > 20 ? low | (bits[at + word + 1] << (32 - shift)) : low) & (KEYS - 1);
}

function buildIndex(covers: CoverEntry[]): Index {
  const total = covers.reduce((sum, c) => sum + c.features.count, 0);
  const bits = new Uint32Array(total * 8);
  const owner = new Int32Array(total);
  let at = 0;
  covers.forEach(({ features }, i) => {
    bits.set(features.bits, at * 8);
    owner.fill(i, at, at + features.count);
    at += features.count;
  });
  const starts = new Int32Array(GROUPS * KEYS + 1);
  for (let g = 0; g < GROUPS; g++) for (let d = 0; d < total; d++) starts[g * KEYS + keyOf(bits, d * 8, g) + 1]++;
  for (let i = 1; i < starts.length; i++) starts[i] += starts[i - 1];
  const next = starts.slice();
  const details = new Int32Array(GROUPS * total);
  for (let g = 0; g < GROUPS; g++) for (let d = 0; d < total; d++) details[next[g * KEYS + keyOf(bits, d * 8, g)]++] = d;
  return { starts, details, owner, bits };
}

const indexes = new WeakMap<CoverEntry[], Index>();

/** The covers that share the most nearly equal details with the photo. */
function shortlist(photo: Features, covers: CoverEntry[]): number[] {
  if (covers.length <= SHORTLIST) return covers.map((_, i) => i);
  let index = indexes.get(covers);
  if (!index) indexes.set(covers, (index = buildIndex(covers)));
  const { starts, details, owner, bits } = index;
  const votes = new Int32Array(covers.length);
  const seen = new Int32Array(owner.length).fill(-1);
  const voted = new Int32Array(covers.length).fill(-1);
  for (let i = 0; i < photo.count; i++)
    for (let g = 0; g < GROUPS; g++) {
      const slot = g * KEYS + keyOf(photo.bits, i * 8, g);
      for (let k = starts[slot]; k < starts[slot + 1]; k++) {
        const d = details[k];
        if (seen[d] === i) continue;
        seen[d] = i;
        if (voted[owner[d]] === i) continue; // one vote per photo detail and cover
        let different = 0;
        for (let w = 0; w < 8 && different < VOTE_DIFFERENT; w++) different += countBits(photo.bits[i * 8 + w] ^ bits[d * 8 + w]);
        if (different >= VOTE_DIFFERENT) continue;
        voted[owner[d]] = i;
        votes[owner[d]]++;
      }
    }
  return covers.map((_, i) => i).sort((a, b) => votes[b] - votes[a]).slice(0, SHORTLIST);
}

/** The covers that could match, with their number of matching details, highest first. */
export function scoreCovers(photo: Features, covers: CoverEntry[]): Scored[] {
  const paired = shortlist(photo, covers)
    .map((i) => ({ cover: covers[i], pairs: pairUp(photo, covers[i].features) }))
    .sort((a, b) => b.pairs.length - a.pairs.length);
  return paired
    .map(({ cover: { features, id, title, cover, inSeries }, pairs }, rank) => {
      const book = { id, title, cover, inSeries };
      if (rank >= CANDIDATES || pairs.length < MIN_PAIRS * 2) return { book, score: 0, elsewhere: 0, place: null };
      const from = new Float32Array(pairs.length);
      const to = new Float32Array(pairs.length);
      for (let i = 0; i < pairs.length; i += 2) {
        from.set(features.points.subarray(pairs[i + 1] * 2, pairs[i + 1] * 2 + 2), i);
        to.set(photo.points.subarray(pairs[i] * 2, pairs[i] * 2 + 2), i);
      }
      return { book, ...countAligned(from, to) };
    })
    .sort((a, b) => b.score - a.score);
}

/** Enough, and not only one band of the cover: may be called the shopper's book. */
export const convincing = ({ score, elsewhere }: Scored): boolean =>
  score >= STRONG_SCORE || (score >= BEST_SCORE && elsewhere >= BEST_ELSEWHERE);

/** Whether the point x, y lies inside the four corners. */
export function inside(outline: number[], x: number, y: number): boolean {
  let within = false;
  for (let i = 0, j = 6; i < 8; j = i, i += 2) {
    const [ax, ay, bx, by] = [outline[i], outline[i + 1], outline[j], outline[j + 1]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
  }
  return within;
}

/** Shoppers aim at their book, so it covers the middle of the photo. */
export const inMiddle = ({ outline }: Scored) => !!outline && inside(outline, 0.5, 0.5);

/** Whether the page may ask "Is this your book?". A single book beside the middle is probably a neighbour of one we do not sell. */
export const sure = ({ books }: SnapResult): boolean => books.length === 1 && convincing(books[0]) && (!books[0].outline || inMiddle(books[0]));

const middleOf = (outline: number[]): [number, number] => [
  (outline[0] + outline[2] + outline[4] + outline[6]) / 4,
  (outline[1] + outline[3] + outline[5] + outline[7]) / 4,
];

/** Two covers in different places of the photo are two books; in the same place, one of them is a look-alike. */
const apart = (a: Scored, b: Scored): boolean =>
  !!a.outline && !!b.outline && !inside(a.outline, ...middleOf(b.outline)) && !inside(b.outline, ...middleOf(a.outline));

export function decide(scored: Scored[]): SnapResult {
  const books = scored.filter((s) => s.score >= CLOSE_SCORE).slice(0, MAX_CLOSE);
  if (books.length === 0) return { kind: "none", books: [] };
  const first = scored[0];
  const others = scored.filter((s) => s !== first && convincing(s) && apart(first, s));
  // The runner-up counts even when it is too weak to be offered on its own.
  const second = scored.find((s) => s !== first && !others.includes(s));
  const clear = !second || first.score >= CLEAR_LEAD * second.score;
  // Volumes of a series often share most of their cover, so the shopper chooses.
  if (convincing(first) && !first.book.inSeries && clear)
    return others.length ? { kind: "close", books: [first, ...others].slice(0, MAX_CLOSE) } : { kind: "best", books: [first] };
  return { kind: "close", books: books.length === 1 && second && !clear ? [first, second] : books };
}
