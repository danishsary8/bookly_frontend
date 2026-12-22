import type { CoverBook, SnapResult } from "./matcher/match";
import type { FromWorker, ToWorker } from "./snap.worker";

export type SnapStep = "covers" | "looking" | "similar";
/** `similar`: covers that only look alike, when none matches. Suggestions, never "your book". */
export type SnapAnswer = { isbn: string } | { result: SnapResult; similar: CoverBook[] };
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

/** Large enough to look closer at a small book or a barcode, small enough for a phone's memory. */
const OPEN_SIDE = 1500;

/** The pixels inside `box`, upright, at most OPEN_SIDE on the long side. The photo is only read, never sent anywhere. */
export async function openPhoto(file: File, box: Box = WHOLE): Promise<ImageData> {
  const url = URL.createObjectURL(file);
  try {
    // An <img> applies the photo's rotation tag in every browser; createImageBitmap does not.
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth * box.width;
    const height = img.naturalHeight * box.height;
    const scale = Math.min(1, OPEN_SIDE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("No canvas");
    context.imageSmoothingQuality = "high";
    context.drawImage(img, img.naturalWidth * box.x, img.naturalHeight * box.y, width, height, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    throw new SnapError("unreadable");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Similar covers are an extra: after this the shopper gets the answer without them. */
const SIMILAR_LIMIT = 20_000;

type Waiting = { done: (answer: SnapAnswer) => void; fail: (error: SnapError) => void; onStep?: (step: SnapStep) => void };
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
      if (data.step === "similar")
        setTimeout(() => {
          if (!waiting.delete(data.id)) return;
          call.done({ result: data.result, similar: [] });
          dropWorker();
        }, SIMILAR_LIMIT);
      return;
    }
    waiting.delete(data.id);
    if ("reason" in data) call.fail(new SnapError(data.reason));
    else if ("isbn" in data) call.done({ isbn: data.isbn });
    else call.done({ result: data.result, similar: data.similar });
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

let warm = false;

/** Called when the shopper is about to give a photo: the covers (5 MB) then arrive while they take it. */
export function warmUp() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (warm || connection?.saveData) return;
  warm = true;
  const message: ToWorker = "covers";
  getWorker().postMessage(message);
}

/** Finds the shop's books that look like the photo. Works on this device; only the cover file and the vision model are downloaded. */
export async function snap(file: File, box: Box = WHOLE, onStep?: (step: SnapStep) => void): Promise<SnapAnswer> {
  const { width, height, data } = await openPhoto(file, box);
  return new Promise((done, fail) => {
    const id = ++lastId;
    waiting.set(id, { done, fail, onStep });
    const message: ToWorker = { id, photo: { width, height, data } };
    getWorker().postMessage(message, [data.buffer]);
  });
}
