import { photoFeatures } from "./features.ts";
import { cutPart, type Gray } from "./image.ts";
import { decide, scoreCovers, type CoverEntry, type Scored, type SnapResult } from "./match.ts";

/*
 * Compares a photo with every cover, first whole and then closer and closer to the middle. A book that fills a small part
 * of a busy photo (a screen, a shelf, a table) loses its details to everything around it: the owner's photo of Secret
 * Wars matched with 8 details as a whole and with 76 when cut to the book. A book to one side is missed that way (13
 * details, but 80 in its corner), so the corners come last.
 */
type Look = [part: number, across: number, down: number];
const MIDDLE: Look[] = [[1, 0.5, 0.5], [0.62, 0.5, 0.5], [0.45, 0.5, 0.5]];
/** Only when the middle shows no book at all. */
const CORNERS: Look[] = [[0.62, 0, 0], [0.62, 1, 0], [0.62, 0, 1], [0.62, 1, 1]];

/** `details`: how many the whole photo has. Close to none means a plain photo. */
export type Found = { result: SnapResult; scored: Scored[]; details: number };

export function searchPhoto(photo: Gray, shop: CoverEntry[]): Found {
  const best = new Map<number, Scored>();
  let details = 0;
  let scored: Scored[] = [];
  let result: SnapResult = { kind: "none", books: [] };
  for (const [i, [part, across, down]] of [...MIDDLE, ...CORNERS].entries()) {
    if (i === MIDDLE.length && result.kind !== "none") break;
    const features = photoFeatures(cutPart(photo, part, 1, across, down));
    if (i === 0) details = features.count;
    for (const found of scoreCovers(features, shop)) if (found.score > (best.get(found.book.id)?.score ?? -1)) best.set(found.book.id, found);
    scored = [...best.values()].sort((a, b) => b.score - a.score);
    result = decide(scored);
    if (result.kind === "best") break;
  }
  return { result, scored, details };
}
