import type { InferenceSession, Tensor } from "onnxruntime-web/wasm";
import { resize, type Rgba } from "./matcher/image.ts";
import { cutLine, findLines, READ_HEIGHT, spell } from "./matcher/text.ts";
import type { TextLine } from "./matcher/titles.ts";

/*
 * Reads the Latin letters in a photo with the two models in public/snap-reader (PaddleOCR's PP-OCRv3, see
 * scripts/shrink-snap-reader.py): one finds the lines, one reads each line. Works on this device. Khmer is not read.
 */

/** "No letter", the letters in the order of the model, and a space. */
const LETTERS = "\0" + `'208-7>:],13!|;H./*54(6)su[9SYFDAPT@%"r=q?Jl&xzetb<Lwih+IBN^_M}~ZCoEf\\UapyngQOk$cvWRGdKXm\`V#{j` + " ";
/** The long side of the photo in which lines are looked for. */
const FIND_SIDE = 960;
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

export type Read = (photo: Rgba) => Promise<TextLine[]>;
type Runtime = { InferenceSession: { create(model: Uint8Array): Promise<InferenceSession> }; Tensor: new (type: "float32", data: Float32Array, dims: number[]) => Tensor };

const round32 = (side: number) => Math.max(32, Math.round(side / 32) * 32);

function toFind({ width, height, data }: Rgba) {
  const scale = FIND_SIDE / Math.max(width, height);
  const w = round32(width * scale), h = round32(height * scale);
  const out = new Float32Array(3 * w * h);
  for (let c = 0; c < 3; c++) {
    const one = new Uint8Array(width * height);
    for (let i = 0; i < one.length; i++) one[i] = data[i * 4 + 2 - c]; // blue first
    const small = resize({ width, height, data: one }, w, h).data;
    for (let i = 0; i < small.length; i++) out[c * w * h + i] = (small[i] / 255 - MEAN[c]) / SPREAD[c];
  }
  return { w, h, data: out };
}

export async function buildReader(runtime: Runtime, findModel: Uint8Array, readModel: Uint8Array): Promise<Read> {
  const find = await runtime.InferenceSession.create(findModel);
  const read = await runtime.InferenceSession.create(readModel);
  const run = async (model: InferenceSession, data: Float32Array, dims: number[]) => {
    const answer = await model.run({ [model.inputNames[0]]: new runtime.Tensor("float32", data, dims) });
    return answer[model.outputNames[0]].data as Float32Array;
  };
  return async (photo) => {
    const { w, h, data } = toFind(photo);
    const lines: TextLine[] = [];
    for (const line of findLines({ width: w, height: h, data: await run(find, data, [1, 3, h, w]) })) {
      const cut = cutLine(photo, line);
      const text = spell(await run(read, cut.data, [1, 3, READ_HEIGHT, cut.width]), LETTERS);
      if (text) lines.push({ text, height: line.thick });
    }
    return lines;
  };
}
