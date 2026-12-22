import { resize, type Rgba } from "./matcher/image.ts";
import { LOOK_SIZE } from "./matcher/similar.ts";
import { buildNetwork, type ModelFile } from "./network.ts";

/*
 * Describes what a picture looks like with the model in public/snap-model (Google's MobileNet V2, see
 * scripts/shrink-snap-model.mjs). The browser runs it with network.ts; the website build runs the same model faster with
 * WebAssembly (nodeVision.ts). Both give the same numbers (vision.test.ts).
 */

export const SIDE = 224;

/** Describes a picture as LOOK_SIZE numbers with length 1. */
export type See = (picture: Rgba) => Promise<Float32Array>;

export function toInput({ width, height, data }: Rgba): Float32Array {
  const input = new Float32Array(SIDE * SIDE * 3);
  for (let channel = 0; channel < 3; channel++) {
    const one = new Uint8Array(width * height);
    for (let i = 0; i < one.length; i++) one[i] = data[i * 4 + channel];
    const small = resize({ width, height, data: one }, SIDE, SIDE).data;
    for (let i = 0; i < small.length; i++) input[i * 3 + channel] = small[i] / 255;
  }
  return input;
}

export function toLook(output: Float32Array): Float32Array {
  const length = Math.hypot(...output);
  if (output.length !== LOOK_SIZE || !(length > 0)) throw new Error("Unexpected model output");
  return output.map((v) => v / length);
}

export function buildVision(file: ModelFile, weights: ArrayBuffer): See {
  const network = buildNetwork(file, weights);
  return async (picture) => toLook(network(toInput(picture), SIDE));
}
