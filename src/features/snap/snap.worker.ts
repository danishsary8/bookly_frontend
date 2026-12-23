import { readIsbn } from "./matcher/barcode";
import { COVER_FILE, decodeCovers } from "./matcher/coverFile";
import { toGray, type Rgba } from "./matcher/image";
import type { CoverBook, CoverEntry, Scored, SnapResult } from "./matcher/match";
import { searchPhoto } from "./matcher/search";
import { similarCovers, views } from "./matcher/similar";
import { matchTitles } from "./matcher/titles";
import type { Read } from "./reader";
import type { See } from "./vision";

/** `fine`: the same photo with more pixels, when it has them, for the barcode. "covers": get the covers now, a photo may follow. */
export type ToWorker = { id: number; photo: Rgba; fine?: Rgba } | "covers";
export type FromWorker =
  | { id: number; step: "covers" | "looking" }
  | { id: number; step: "title" | "similar"; result: SnapResult }
  | { id: number; reason: "unavailable" | "failed" }
  | { id: number; isbn: string }
  | { id: number; result: SnapResult; similar: CoverBook[]; titled: CoverBook[] };

const send = (message: FromWorker) => self.postMessage(message);
/** About 5 MB, so slow mobile internet gets a minute. */
const DOWNLOAD_LIMIT = 60_000;

async function download(path: string): Promise<Response> {
  const response = await fetch(`${import.meta.env.BASE_URL}${path}`, { signal: AbortSignal.timeout(DOWNLOAD_LIMIT) });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response;
}

/** Runs `load` once and keeps the answer; after a failure the next photo tries again. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | null = null;
  return () =>
    (kept ??= load().catch((error) => {
      kept = null;
      throw error;
    }));
}

const loadCovers = once(async () => decodeCovers(await (await download(COVER_FILE)).arrayBuffer()));

/** Only when a photo matches nothing: about 2.5 MB. */
const loadVision = once(async (): Promise<See> => {
  const [{ buildVision }, file, weights] = await Promise.all([
    import("./vision"),
    download("snap-model/model.json").then((response) => response.json()),
    download("snap-model/weights.bin").then((response) => response.arrayBuffer()),
  ]);
  return buildVision(file, weights);
});

/** Only when a photo matches nothing: about 3 MB, and 3 MB for the program that runs it. */
const loadReader = once(async (): Promise<Read> => {
  const bytes = async (path: string) => new Uint8Array(await (await download(path)).arrayBuffer());
  const [{ buildReader }, runtime, find, read] = await Promise.all([import("./reader"), import("onnxruntime-web/wasm"), bytes("snap-reader/find.onnx"), bytes("snap-reader/read.onnx")]);
  runtime.env.wasm.numThreads = 1; // more needs a page that is closed to other sites, which would break the sign-in buttons
  return buildReader(runtime, find, read);
});
/** On slow internet the shopper gets similar covers instead of waiting for the reader. */
const READER_LIMIT = 25_000;

/** A photo with fewer details is nearly plain, so any suggestion would be random. */
const ENOUGH_DETAILS = 50;

async function findSimilar(photo: Rgba, scored: Scored[], shop: CoverEntry[]): Promise<CoverBook[]> {
  const see = await loadVision();
  const looks: Float32Array[] = [];
  for (const view of views(photo)) looks.push(await see(view));
  return similarCovers(looks, scored, shop);
}

async function findTitles(photo: Rgba, shop: CoverEntry[]): Promise<CoverBook[]> {
  const late = new Promise<never>((_, fail) => setTimeout(() => fail(new Error("The reader took too long")), READER_LIMIT));
  const read = await Promise.race([loadReader(), late]);
  return matchTitles(await read(photo), shop);
}

/** The download that started before there was a photo. */
let early: Promise<unknown> | undefined;

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  if (data === "covers") return void (early = loadCovers().catch(() => {}));
  const { id, photo } = data;
  let shop: CoverEntry[];
  let gray: ReturnType<typeof toGray>;
  try {
    send({ id, step: "looking" });
    gray = toGray(photo);
    const isbn = readIsbn(gray) ?? (data.fine ? readIsbn(toGray(data.fine)) : null); // needs no download
    data.fine = undefined; // up to 27 MB that nothing else needs
    if (isbn) return send({ id, isbn });
  } catch {
    return send({ id, reason: "failed" });
  }
  try {
    send({ id, step: "covers" });
    await early; // if that one broke off, the next line starts again
    shop = await loadCovers();
  } catch {
    return send({ id, reason: "unavailable" });
  }
  try {
    send({ id, step: "looking" });
    const { result, scored, details } = searchPhoto(gray, shop);
    let similar: CoverBook[] = [];
    let titled: CoverBook[] = [];
    // Extras: without them the answer is still "not found".
    if (result.kind === "none" && details >= ENOUGH_DETAILS) {
      send({ id, step: "title", result });
      titled = await findTitles(photo, shop).catch(() => []);
      if (titled.length === 0) {
        send({ id, step: "similar", result });
        similar = await findSimilar(photo, scored, shop).catch(() => []);
      }
    }
    send({ id, result, similar, titled });
  } catch {
    send({ id, reason: "failed" });
  }
};
