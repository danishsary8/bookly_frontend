import type { CoverBook, SnapResult } from "./matcher/match";
import type { FromWorker, ToWorker } from "./snap.worker";

export type SnapStep = "covers" | "looking" | "title" | "similar";
/** When no cover matches: `titled` have the title that was read in the photo, `similar` only look alike. Suggestions, never "your book". */
export type SnapAnswer = { isbn: string } | { result: SnapResult; similar: CoverBook[]; titled: CoverBook[] };
/** Part of a photo, each number from 0 to 1. */
export type Box = { x: number; y: number; width: number; height: number };
export const WHOLE: Box = { x: 0, y: 0, width: 1, height: 1 };

export class SnapError extends Error {
  readonly reason: "unavailable" | "unreadable" | "failed";
  constructor(reason: SnapError["reason"]) {
    super(`Photo search: ${reason}`);
    this.reason = reason;
  }
}

/** Large enough to look closer at a small book. More pixels find no more covers (measured). */
const OPEN_SIDE = 1500;
/** For the thin bars of a barcode on a whole back cover; small enough for a phone's memory. */
const FINE_SIDE = 3000;

/**
 * The pixels inside `box`, upright, at most OPEN_SIDE on the long side, and `fine` with at most FINE_SIDE when the photo
 * has that much more to show. The photo is only read, never sent anywhere.
 */
export async function openPhoto(file: File, box: Box = WHOLE): Promise<{ photo: ImageData; fine?: ImageData }> {
  const url = URL.createObjectURL(file);
  try {
    // An <img> applies the photo's rotation tag in every browser; createImageBitmap does not.
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth * box.width;
    const height = img.naturalHeight * box.height;
    const canvas = document.createElement("canvas");
    const read = (side: number) => {
      const scale = Math.min(1, side / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("No canvas");
      context.imageSmoothingQuality = "high";
      context.drawImage(img, img.naturalWidth * box.x, img.naturalHeight * box.y, width, height, 0, 0, canvas.width, canvas.height);
      return context.getImageData(0, 0, canvas.width, canvas.height);
    };
    let fine: ImageData | undefined;
    if (Math.max(width, height) >= OPEN_SIDE * 1.2)
      try {
        fine = read(FINE_SIDE);
      } catch {
        // Too large for this phone: the smaller photo still finds covers and larger barcodes.
      }
    return { photo: read(OPEN_SIDE), fine };
  } catch {
    throw new SnapError("unreadable");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The title and similar covers are extras: after this the shopper gets the answer without them. */
const EXTRA_LIMIT = { title: 35_000, similar: 20_000 };

type Waiting = { done: (answer: SnapAnswer) => void; fail: (error: SnapError) => void; onStep?: (step: SnapStep) => void; limit?: ReturnType<typeof setTimeout> };
const waiting = new Map<number, Waiting>();
let worker: Worker | null = null;
let lastId = 0;

/** A worker that is still busy with an answer nobody waits for would hold up the next photo. */
function dropWorker() {
  if (waiting.size > 0) return;
  worker?.terminate();
  worker = null;
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./snap.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    const call = waiting.get(data.id);
    if (!call) return;
    if ("step" in data) {
      call.onStep?.(data.step);
      if ("result" in data) {
        clearTimeout(call.limit);
        call.limit = setTimeout(() => {
          if (!waiting.delete(data.id)) return;
          call.done({ result: data.result, similar: [], titled: [] });
          dropWorker();
        }, EXTRA_LIMIT[data.step]);
      }
      return;
    }
    clearTimeout(call.limit);
    waiting.delete(data.id);
    if ("reason" in data) call.fail(new SnapError(data.reason));
    else if ("isbn" in data) call.done({ isbn: data.isbn });
    else call.done({ result: data.result, similar: data.similar, titled: data.titled });
  };
  worker.onerror = () => {
    // The worker could not start or crashed: everyone waiting is told, and the next photo starts a new one.
    worker?.terminate();
    worker = null;
    for (const call of waiting.values()) call.fail(new SnapError("failed"));
    waiting.clear();
  };
  return worker;
}

/** Called when the shopper is about to give a photo: the covers (5 MB) then arrive while they take it. */
export function warmUp() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  const message: ToWorker = "covers"; // the worker downloads them only once
  try {
    getWorker().postMessage(message);
  } catch {
    // No worker in this browser: the search itself will tell the shopper.
  }
}

/** Finds the shop's books that look like the photo. Works on this device; only the cover file and the models are downloaded. */
export async function snap(file: File, box: Box = WHOLE, onStep?: (step: SnapStep) => void): Promise<SnapAnswer> {
  const { photo, fine } = await openPhoto(file, box);
  return new Promise((done, fail) => {
    const id = ++lastId;
    waiting.set(id, { done, fail, onStep });
    const pixels = ({ width, height, data }: ImageData) => ({ width, height, data });
    const message: ToWorker = { id, photo: pixels(photo), fine: fine && pixels(fine) };
    getWorker().postMessage(message, fine ? [photo.data.buffer, fine.data.buffer] : [photo.data.buffer]);
  });
}
