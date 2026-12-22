import { loadGraphModel } from "@tensorflow/tfjs-converter";
import { reshape, tensor, Tensor, tidy, type io } from "@tensorflow/tfjs-core";
import { resize, type Rgba } from "./matcher/image.ts";
import { LOOK_SIZE } from "./matcher/similar.ts";

/*
 * Runs the vision model in public/snap-model (Google's MobileNet V2, see scripts/shrink-snap-model.mjs). Used by the
 * website build in Node and by the worker in the browser; each picks its own TensorFlow.js backend first.
 */

const SIDE = 224;

/** Describes a picture as LOOK_SIZE numbers with length 1. */
export type See = (picture: Rgba) => Promise<Float32Array>;

function toInput({ width, height, data }: Rgba): Float32Array {
  const input = new Float32Array(SIDE * SIDE * 3);
  for (let channel = 0; channel < 3; channel++) {
    const one = new Uint8Array(width * height);
    for (let i = 0; i < one.length; i++) one[i] = data[i * 4 + channel];
    const small = resize({ width, height, data: one }, SIDE, SIDE).data;
    for (let i = 0; i < small.length; i++) input[i * 3 + channel] = small[i] / 255;
  }
  return input;
}

export async function loadVision(source: string | io.IOHandler): Promise<See> {
  const model = await loadGraphModel(source);
  return async (picture) => {
    const output = tidy(() => {
      const result = model.predict(tensor(toInput(picture), [1, SIDE, SIDE, 3]));
      if (!(result instanceof Tensor)) throw new Error("Unexpected model output");
      return reshape(result, [-1]);
    });
    const look = Float32Array.from(await output.data());
    output.dispose();
    const length = Math.hypot(...look);
    if (look.length !== LOOK_SIZE || !(length > 0)) throw new Error("Unexpected model output");
    return look.map((v) => v / length);
  };
}
