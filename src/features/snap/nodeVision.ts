import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setWasmPaths } from "@tensorflow/tfjs-backend-wasm";
import { loadGraphModel } from "@tensorflow/tfjs-converter";
import { setBackend, Tensor, tensor, tidy } from "@tensorflow/tfjs-core";
import { SIDE, toInput, toLook, type See } from "./vision.ts";

const MODEL = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../public/snap-model");

/** The vision model for the website build, about six times faster than network.ts. The website itself never imports this file. */
export async function loadNodeVision(): Promise<See> {
  const main = createRequire(import.meta.url).resolve("@tensorflow/tfjs-backend-wasm");
  setWasmPaths(path.join(path.dirname(main), path.sep));
  if (!(await setBackend("wasm"))) throw new Error("The vision model can't run here");
  const { modelTopology, weightsManifest } = JSON.parse(await readFile(path.join(MODEL, "model.json"), "utf8"));
  const weights = await readFile(path.join(MODEL, "weights.bin"));
  const model = await loadGraphModel({
    load: async () => ({ format: "graph-model", modelTopology, weightSpecs: weightsManifest[0].weights, weightData: Uint8Array.from(weights).buffer }),
  });
  return async (picture) => {
    const output = tidy(() => {
      const result = model.predict(tensor(toInput(picture), [1, SIDE, SIDE, 3]));
      if (!(result instanceof Tensor)) throw new Error("Unexpected model output");
      return result;
    });
    const look = Float32Array.from(await output.data());
    output.dispose();
    return toLook(look);
  };
}
