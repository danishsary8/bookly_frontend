import { COVER_FILE, decodeCovers } from "./matcher/coverFile";
import { photoFeatures } from "./matcher/features";
import { toGray, type Rgba } from "./matcher/image";
import { similarCovers, views } from "./matcher/similar";
import type { See } from "./vision";
import { decide, scoreCovers, type CoverBook, type CoverEntry, type Scored, type SnapResult } from "./matcher/match";

export type ToWorker = { id: number; photo: Rgba };
export type FromWorker =
  | { id: number; step: "covers" | "looking" }
  | { id: number; step: "similar"; result: SnapResult; ms: number }
  | { id: number; reason: "unavailable" | "failed" }
  | { id: number; result: SnapResult; similar: CoverBook[]; suggestions: "not needed" | "shown" | "off"; ms: number };

const send = (message: FromWorker) => self.postMessage(message);
/** About 5 MB, so slow mobile internet gets a minute. */
const COVERS_LIMIT = 60_000;
let covers: Promise<CoverEntry[]> | null = null;

function loadCovers(): Promise<CoverEntry[]> {
  covers ??= fetch(`${import.meta.env.BASE_URL}${COVER_FILE}`, { signal: AbortSignal.timeout(COVERS_LIMIT) })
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

let vision: Promise<See> | null = null;

/** Loaded only when a photo matches nothing: about 2.5 MB. Needs WebGL; on the processor alone it takes many seconds. */
function loadVision(): Promise<See> {
  vision ??= (async () => {
    const [{ env, setBackend }, tools] = await Promise.all([import("@tensorflow/tfjs-core"), import("./vision"), import("@tensorflow/tfjs-backend-webgl")]);
    // For Safari the library wants a <canvas>, which a worker does not have. OffscreenCanvas works there since iOS 16.4.
    env().set("IS_SAFARI", false);
    if (!(await setBackend("webgl"))) throw new Error("No WebGL");
    return tools.loadVision(`${import.meta.env.BASE_URL}snap-model/model.json`);
  })().catch((error) => {
    vision = null;
    throw error;
  });
  return vision;
}

/** A photo with fewer details is nearly plain, so any suggestion would be random. */
const ENOUGH_DETAILS = 50;

async function findSimilar(photo: Rgba, scored: Scored[], shop: CoverEntry[]): Promise<CoverBook[]> {
  const see = await loadVision();
  const looks: Float32Array[] = [];
  for (const view of views(photo)) looks.push(await see(view));
  return similarCovers(looks, scored, shop);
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
    const features = photoFeatures(toGray(photo));
    const scored = scoreCovers(features, shop);
    const result = decide(scored);
    let similar: CoverBook[] = [];
    let suggestions: "not needed" | "shown" | "off" = "not needed";
    if (result.kind === "none" && features.count >= ENOUGH_DETAILS) {
      send({ id, step: "similar", result, ms: Math.round(performance.now() - start) });
      try {
        similar = await findSimilar(photo, scored, shop);
      } catch {
        // An extra: without it the answer is still "not found".
      }
      suggestions = similar.length > 0 ? "shown" : "off";
    }
    send({ id, result, similar, suggestions, ms: Math.round(performance.now() - start) });
  } catch {
    send({ id, reason: "failed" });
  }
};
