import { PHOTO_SIDE } from "./matcher/features";
import type { CoverBook, SnapResult } from "./matcher/match";
import type { FromWorker, ToWorker } from "./snap.worker";

export type SnapStep = "covers" | "looking" | "similar";
/** `similar`: covers that only look alike, when none matches. Suggestions, never "your book". */
export type SnapAnswer = { result: SnapResult; similar: CoverBook[]; suggestions: "not needed" | "shown" | "off" | "timed out"; ms: number };

export class SnapError extends Error {
  readonly reason: "unavailable" | "unreadable" | "failed";
  constructor(reason: SnapError["reason"]) {
    super(`Photo search: ${reason}`);
    this.reason = reason;
  }
}

/** The pixels of a photo, upright, at most PHOTO_SIDE on its long side. The photo is only read, never sent anywhere. */
export async function openPhoto(file: File): Promise<ImageData> {
  const url = URL.createObjectURL(file);
  try {
    // An <img> applies the photo's rotation tag in every browser; createImageBitmap does not.
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("No canvas");
    context.imageSmoothingQuality = "high";
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    throw new SnapError("unreadable");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Similar covers are an extra: after this the shopper gets the answer without them. */
const SIMILAR_LIMIT = 15_000;

type Waiting = { done: (answer: SnapAnswer) => void; fail: (error: SnapError) => void; onStep?: (step: SnapStep) => void };
const waiting = new Map<number, Waiting>();
let worker: Worker | null = null;
let lastId = 0;

/** After trouble with the vision model (the camera app can take the graphics chip away) the next photo starts afresh. */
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
          call.done({ result: data.result, similar: [], suggestions: "timed out", ms: data.ms });
          dropWorker();
        }, SIMILAR_LIMIT);
      return;
    }
    waiting.delete(data.id);
    if ("reason" in data) call.fail(new SnapError(data.reason));
    else call.done({ result: data.result, similar: data.similar, suggestions: data.suggestions, ms: data.ms });
    if ("suggestions" in data && data.suggestions === "off") dropWorker();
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

/** Finds the shop's books that look like the photo. Works on this device; only the cover file and the vision model are downloaded. */
export async function snap(file: File, onStep?: (step: SnapStep) => void): Promise<SnapAnswer> {
  const { width, height, data } = await openPhoto(file);
  return new Promise((done, fail) => {
    const id = ++lastId;
    waiting.set(id, { done, fail, onStep });
    const message: ToWorker = { id, photo: { width, height, data } };
    getWorker().postMessage(message, [data.buffer]);
  });
}
