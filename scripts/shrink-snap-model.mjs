import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/*
 * Makes public/snap-model from Google's MobileNet V2 (Apache License 2.0). Only needed to change the model:
 *   node scripts/shrink-snap-model.mjs <folder with model.json and its shards> [output folder]
 * Then raise FORMAT_VERSION in coverFile.ts, so that no look made by the old model is reused.
 * Source: https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/model.json
 * It drops the last layer (names of 1001 kinds of things) and stores the large tables as one byte per number.
 */
const LAST = "module_apply_default/MobilenetV2/Logits/AvgPool";
const SMALL = 10_000; // bytes; small tables stay exact, because rounding them hurts most

const [source, output = "public/snap-model"] = process.argv.slice(2);
const { modelTopology, weightsManifest } = JSON.parse(await readFile(path.join(source, "model.json"), "utf8"));
const byName = new Map(modelTopology.node.map((n) => [n.name, n]));
const needed = new Set();
const visit = (name) => {
  const clean = name.replace(/^\^/, "").split(":")[0];
  if (needed.has(clean)) return;
  needed.add(clean);
  (byName.get(clean).input ?? []).forEach(visit);
};
visit(LAST);

const weights = [];
const parts = [];
for (const group of weightsManifest) {
  const bytes = Buffer.concat(await Promise.all(group.paths.map((p) => readFile(path.join(source, p)))));
  let at = 0;
  for (const weight of group.weights) {
    const length = weight.shape.reduce((a, b) => a * b, 1) * 4; // the source has only 4-byte numbers
    const raw = bytes.subarray(at, (at += length));
    if (!needed.has(weight.name)) continue;
    if (weight.dtype !== "float32" || length < SMALL) {
      weights.push(weight);
      parts.push(raw);
      continue;
    }
    const values = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + length));
    let min = 0;
    let max = 0;
    for (const v of values) {
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    const scale = (max - min) / 255;
    const zero = Math.round(min / scale) * scale; // so that 0 stays exactly 0
    weights.push({ ...weight, quantization: { dtype: "uint8", scale, min: zero } });
    parts.push(Buffer.from(Uint8Array.from(values, (v) => Math.max(0, Math.min(255, Math.round((v - zero) / scale))))));
  }
}
const data = Buffer.concat(parts);
await mkdir(output, { recursive: true });
await writeFile(path.join(output, "weights.bin"), data);
await writeFile(path.join(output, "model.json"), JSON.stringify({
  format: "graph-model",
  modelTopology: { ...modelTopology, node: modelTopology.node.filter((n) => needed.has(n.name)) },
  weightsManifest: [{ paths: ["weights.bin"], weights }],
}));
console.log(`${weights.length} tables, ${Math.round(data.length / 1024)} KB`);
