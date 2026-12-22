import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setWasmPaths } from "@tensorflow/tfjs-backend-wasm";
import { setBackend } from "@tensorflow/tfjs-core";
import { loadVision, type See } from "./vision.ts";

const MODEL = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../public/snap-model");

/** The vision model for the website build. The website itself never imports this file. */
export async function loadNodeVision(): Promise<See> {
  const main = createRequire(import.meta.url).resolve("@tensorflow/tfjs-backend-wasm");
  setWasmPaths(path.join(path.dirname(main), path.sep));
  if (!(await setBackend("wasm"))) throw new Error("The vision model can't run here");
  const { modelTopology, weightsManifest } = JSON.parse(await readFile(path.join(MODEL, "model.json"), "utf8"));
  const weights = await readFile(path.join(MODEL, "weights.bin"));
  return loadVision({
    load: async () => ({ format: "graph-model", modelTopology, weightSpecs: weightsManifest[0].weights, weightData: Uint8Array.from(weights).buffer }),
  });
}
