import { COVER_FILE, decodeCovers } from "./matcher/coverFile";
import { photoFeatures } from "./matcher/features";
import { toGray, type Rgba } from "./matcher/image";
import { decide, scoreCovers, type CoverEntry, type SnapResult } from "./matcher/match";

export type ToWorker = { id: number; photo: Rgba };
export type FromWorker =
  | { id: number; step: "covers" | "looking" }
  | { id: number; reason: "unavailable" | "failed" }
  | { id: number; result: SnapResult; ms: number };

const send = (message: FromWorker) => self.postMessage(message);
let covers: Promise<CoverEntry[]> | null = null;

function loadCovers(): Promise<CoverEntry[]> {
  covers ??= fetch(`${import.meta.env.BASE_URL}${COVER_FILE}`)
    .then((response) => {
      if (!response.ok) throw new Error(`Cover file answered ${response.status}`);
      return response.arrayBuffer();
    })
    .then(decodeCovers)
    .catch((error) => {
      covers = null; // so the next photo tries again
      throw error;
    });
  return covers;
}

self.onmessage = async ({ data: { id, photo } }: MessageEvent<ToWorker>) => {
  let shop: CoverEntry[];
  try {
    send({ id, step: "covers" });
    shop = await loadCovers();
  } catch {
    return send({ id, reason: "unavailable" });
  }
  try {
    send({ id, step: "looking" });
    const start = performance.now();
    const result = decide(scoreCovers(photoFeatures(toGray(photo)), shop));
    send({ id, result, ms: Math.round(performance.now() - start) });
  } catch {
    send({ id, reason: "failed" });
  }
};
