import { movePoint } from "./align.ts";
import { COVER_SIDE, PHOTO_SIDE, photoFeatures } from "./features.ts";
import { cutPart, type Gray } from "./image.ts";
import { CLOSE_SCORE, decide, inMiddle, MAX_CLOSE, scoreCovers, type CoverEntry, type Scored, type SnapResult } from "./match.ts";
import { problemWith } from "./quality.ts";

/*
 * Compares a photo with every cover, first whole and then closer and closer to the middle. A book that fills a small part
 * of a busy photo (a screen, a shelf, a table) loses its details to everything around it: the owner's photo of Secret
 * Wars matched with 8 details as a whole and with 76 when cut to the book. A book to one side is missed that way (13
 * details, but 80 in its corner), so the corners come last.
 * Shoppers aim at their book, so a clear book beside the middle does not end the search: the middle may hold another.
 */
type Look = [part: number, across: number, down: number];
const MIDDLE: Look[] = [[1, 0.5, 0.5], [0.62, 0.5, 0.5], [0.45, 0.5, 0.5]];
/** Only when the middle shows no book at all. */
const CORNERS: Look[] = [[0.62, 0, 0], [0.62, 1, 0], [0.62, 0, 1], [0.62, 1, 1]];

/** `details`: how many the whole photo has. Close to none means a plain photo. */
export type Found = { result: SnapResult; scored: Scored[]; details: number };

/** The corners of the found cover, as parts of the whole photo. Covers are taken as 2 wide by 3 high. */
function outlineOf(found: Scored, photo: Gray, [part, across, down]: Look): number[] | undefined {
  const { place } = found;
  if (!place) return undefined;
  const longest = Math.max(photo.width, photo.height);
  const wide = (PHOTO_SIDE * photo.width) / longest;
  const high = (PHOTO_SIDE * photo.height) / longest;
  const width = (COVER_SIDE * 2) / 3;
  return [[0, 0], [width, 0], [width, COVER_SIDE], [0, COVER_SIDE]].flatMap(([cx, cy]) => {
    const [x, y] = movePoint(place, cx, cy);
    return [(1 - part) * across + (x / wide) * part, (1 - part) * down + (y / high) * part];
  });
}

/** Puts the book in the middle first when a clearer one lies beside it, even if it is a weak match itself. */
export function aimedFirst(result: SnapResult, scored: Scored[]): SnapResult {
  const aimed = scored.find((s) => s.score >= CLOSE_SCORE && inMiddle(s));
  if (!aimed || inMiddle(result.books[0])) return result;
  return { kind: "close", books: [aimed, ...result.books.filter((b) => b !== aimed)].slice(0, MAX_CLOSE) };
}

export function searchPhoto(photo: Gray, shop: CoverEntry[]): Found {
  const best = new Map<number, Scored>();
  let details = 0;
  let scored: Scored[] = [];
  let result: SnapResult = { kind: "none", books: [] };
  for (const [i, look] of [...MIDDLE, ...CORNERS].entries()) {
    if (i === MIDDLE.length && result.kind !== "none") break;
    const [part, across, down] = look;
    const features = photoFeatures(cutPart(photo, part, 1, across, down));
    if (i === 0) details = features.count;
    for (const found of scoreCovers(features, shop)) if (found.score > (best.get(found.book.id)?.score ?? -1)) best.set(found.book.id, { ...found, outline: outlineOf(found, photo, look) });
    scored = [...best.values()].sort((a, b) => b.score - a.score);
    result = decide(scored);
    if (result.kind === "best" && inMiddle(result.books[0])) break;
  }
  if (result.kind === "none") {
    const problem = problemWith(photo);
    if (problem) result = { ...result, problem };
  }
  return { result: aimedFirst(result, scored), scored, details };
}
