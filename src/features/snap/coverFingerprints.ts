import sharp from "sharp";
import { decodeCovers, encodeCovers } from "./matcher/coverFile.ts";
import { coverFeatures } from "./matcher/features.ts";
import { toGray } from "./matcher/image.ts";
import { packLook } from "./matcher/similar.ts";
import type { CoverEntry } from "./matcher/match.ts";
import type { See } from "./vision.ts";

/*
 * Makes the cover file for photo search. Runs in Node before the website build (scripts/generate-cover-fingerprints.mjs);
 * the website itself never imports this file.
 */

const MAX_BYTES = 5 * 1024 * 1024;
/** Covers are made this small at once, so that a huge picture does not fill the memory of the build. */
const LARGEST = 1200;
const LIST_TIMEOUT = 75_000; // the free API host may be asleep
const COVER_TIMEOUT = 20_000;
/** A cover host that hangs must not hold up the website build. The next build continues with the covers left out. */
const TIME_LIMIT = 4 * 60_000;

type ApiBook = { id: number; title: string; cover_image_url: string | null; series_order?: number | null };
type Options = { apiUrl: string; previousUrl: string | null; fetch?: typeof globalThis.fetch; concurrency?: number; see?: See; timeLimit?: number };
export type BuiltCovers = { bytes: Uint8Array; made: number; reused: number; skipped: { id: number; reason: string }[] };

async function listBooks(apiUrl: string, get: typeof fetch): Promise<ApiBook[]> {
  const books = new Map<number, ApiBook>();
  for (let page = 1, last = 1; page <= last; page++) {
    const url = new URL(`${apiUrl.replace(/\/$/, "")}/books`);
    url.search = new URLSearchParams({ per_page: "100", page: String(page) }).toString();
    const response = await get(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(LIST_TIMEOUT) });
    if (!response.ok) throw new Error(`Book list answered ${response.status}`);
    const payload = (await response.json()) as { data: ApiBook[]; meta: { last_page: number } };
    last = payload.meta.last_page;
    // A book added while the pages are read can move another one onto the next page: keep each only once.
    for (const book of payload.data) books.set(book.id, book);
  }
  return [...books.values()];
}

async function previousCovers(url: string | null, get: typeof fetch): Promise<Map<string, CoverEntry>> {
  try {
    if (!url) return new Map();
    const response = await get(url, { signal: AbortSignal.timeout(COVER_TIMEOUT) });
    if (!response.ok) return new Map();
    return new Map(decodeCovers(await response.arrayBuffer()).map((c) => [`${c.id} ${c.cover}`, c]));
  } catch {
    return new Map(); // first build, another format version, or the site's own page: make everything again
  }
}

/** The details of one cover, or the reason why it can't be used. */
async function lookAtCover(url: string, get: typeof fetch, see?: See): Promise<Pick<CoverEntry, "features" | "look"> | string> {
  let bytes: Uint8Array;
  try {
    const response = await get(url, { signal: AbortSignal.timeout(COVER_TIMEOUT) });
    if (!response.ok) return `answered ${response.status}`;
    if (Number(response.headers.get("content-length")) > MAX_BYTES) return "over 5 MB";
    bytes = new Uint8Array(await response.arrayBuffer());
  } catch {
    return "no answer";
  }
  if (bytes.length > MAX_BYTES) return "over 5 MB";
  try {
    const { data, info } = await sharp(bytes).rotate().resize({ width: LARGEST, height: LARGEST, fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const picture = { width: info.width, height: info.height, data };
    const look = await see?.(picture).then(packLook, () => undefined); // without one the cover still matches photos
    return { features: coverFeatures(toGray(picture)), look };
  } catch {
    return "not a picture";
  }
}

export async function buildCoverFile({ apiUrl, previousUrl, fetch: get = fetch, concurrency = 6, see, timeLimit = TIME_LIMIT }: Options): Promise<BuiltCovers> {
  const [books, previous] = await Promise.all([listBooks(apiUrl, get), previousCovers(previousUrl, get)]);
  const entries: (CoverEntry | null)[] = books.map(() => null);
  const problems: (string | null)[] = books.map(() => null);
  const end = performance.now() + timeLimit;
  let reused = 0;
  let next = 0;
  const worker = async () => {
    while (next < books.length) {
      const i = next++;
      const { id, title, cover_image_url: cover, series_order } = books[i];
      const book = { id, title, cover: cover ?? "", inSeries: series_order != null };
      const known = previous.get(`${id} ${cover}`);
      if (known && (known.look || !see)) {
        entries[i] = { ...book, features: known.features, look: known.look };
        reused++;
        continue;
      }
      const seen = !cover ? "no cover" : !cover.startsWith("https://") ? "not https" : performance.now() > end ? "out of time" : await lookAtCover(cover, get, see);
      if (typeof seen === "string" && known) {
        entries[i] = { ...book, features: known.features }; // only its look is missing
        reused++;
      } else if (typeof seen === "string") problems[i] = seen;
      else entries[i] = { ...book, ...seen };
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  const covers = entries.filter((e) => e !== null);
  const skipped = books.flatMap(({ id }, i) => (problems[i] ? [{ id, reason: problems[i] }] : []));
  return { bytes: encodeCovers(covers), made: covers.length - reused, reused, skipped };
}
