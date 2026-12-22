/*
 * Runs a small picture network (MobileNet V2, public/snap-model) in plain JavaScript. The graphics chip would be faster,
 * but in a browser it is not reliable: on the owner's iPhone it never answered, and other browsers do not offer it to a
 * worker. This works everywhere, gives the same numbers everywhere and needs no library.
 */

type Attributes = { strides?: { list: { i: string[] } } };
type Node = { name: string; op: string; input?: string[]; attr?: Attributes };
type Table = { name: string; shape: number[]; dtype: string; quantization?: { scale: number; min: number } };
export type ModelFile = { modelTopology: { node: Node[] }; weightsManifest: { weights: Table[] }[] };

/** Height, width and channels of a picture inside the network; `data` holds the channels of one point side by side. */
type Layer = { h: number; w: number; c: number; data: Float32Array };
type Weights = { shape: number[]; data: Float32Array };

function readWeights(file: ModelFile, bytes: ArrayBuffer): Map<string, Weights> {
  const tables = new Map<string, Weights>();
  let at = 0;
  for (const { name, shape, quantization } of file.weightsManifest.flatMap((group) => group.weights)) {
    const count = shape.reduce((a, b) => a * b, 1);
    const size = quantization ? count : count * 4;
    const part = bytes.slice(at, (at += size));
    if (part.byteLength !== size) throw new Error("The model file is cut off");
    const data = quantization ? Float32Array.from(new Uint8Array(part), (v) => v * quantization.scale + quantization.min) : new Float32Array(part);
    tables.set(name, { shape, data });
  }
  return tables;
}

/** Where a 3x3 window starts so that the result has ceil(size / stride) points ("SAME" padding). */
const before = (size: number, stride: number) => Math.max(0, (Math.ceil(size / stride) - 1) * stride + 3 - size) >> 1;

/** 1x1 convolution: every point becomes a mix of its own channels. Nearly all the work of the network is here. */
function mix(input: Layer, { shape, data: k }: Weights): Layer {
  const from = input.c;
  const to = shape[3];
  const points = input.h * input.w;
  const src = input.data;
  const out = new Float32Array(points * to);
  const used = new Int32Array(from + 4);
  const row = new Float32Array(to);
  for (let p = 0; p < points; p++) {
    let count = 0;
    // Many channels are exactly 0 and add nothing.
    for (let i = 0, s = p * from; i < from; i++) if (src[s + i] !== 0) used[count++] = i;
    row.fill(0);
    let n = 0;
    for (; n + 3 < count; n += 4) {
      const i0 = used[n], i1 = used[n + 1], i2 = used[n + 2], i3 = used[n + 3];
      const a = src[p * from + i0], b = src[p * from + i1], c = src[p * from + i2], d = src[p * from + i3];
      const k0 = i0 * to, k1 = i1 * to, k2 = i2 * to, k3 = i3 * to;
      for (let o = 0; o < to; o++) row[o] += a * k[k0 + o] + b * k[k1 + o] + c * k[k2 + o] + d * k[k3 + o];
    }
    for (; n < count; n++) {
      const a = src[p * from + used[n]];
      const k0 = used[n] * to;
      for (let o = 0; o < to; o++) row[o] += a * k[k0 + o];
    }
    out.set(row, p * to);
  }
  return { h: input.h, w: input.w, c: to, data: out };
}

/** 3x3 convolution. `apart`: every channel looks only at itself. */
function look(input: Layer, { shape, data: k }: Weights, stride: number, apart: boolean): Layer {
  const { h, w, c, data: src } = input;
  const to = apart ? c : shape[3];
  const high = Math.ceil(h / stride);
  const wide = Math.ceil(w / stride);
  const top = before(h, stride);
  const left = before(w, stride);
  const out = new Float32Array(high * wide * to);
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      const at = (y * wide + x) * to;
      for (let j = 0; j < 3; j++) {
        const sy = y * stride - top + j;
        if (sy < 0 || sy >= h) continue;
        for (let i = 0; i < 3; i++) {
          const sx = x * stride - left + i;
          if (sx < 0 || sx >= w) continue;
          const s = (sy * w + sx) * c;
          if (apart) {
            const q = (j * 3 + i) * c;
            for (let o = 0; o < c; o++) out[at + o] += src[s + o] * k[q + o];
          } else
            for (let n = 0; n < c; n++) {
              const q = ((j * 3 + i) * c + n) * to;
              const v = src[s + n];
              for (let o = 0; o < to; o++) out[at + o] += v * k[q + o];
            }
        }
      }
    }
  return { h: high, w: wide, c: to, data: out };
}

function average({ h, w, c, data }: Layer): Layer {
  const out = new Float32Array(c);
  for (let i = 0; i < data.length; i++) out[i % c] += data[i];
  return { h: 1, w: 1, c, data: out.map((v) => v / (h * w)) };
}

/** One number per channel (or one for all) against a whole layer, or two layers of the same size. */
function combine(a: Layer, b: Float32Array, op: "Add" | "Sub" | "Mul"): Layer {
  const out = new Float32Array(a.data.length);
  const step = b.length;
  for (let i = 0, j = 0; i < out.length; i++, j = j + 1 === step ? 0 : j + 1) {
    const v = a.data[i];
    out[i] = op === "Add" ? v + b[j] : op === "Sub" ? v - b[j] : v * b[j];
  }
  return { ...a, data: out };
}

/** Makes the network ready. It takes a square picture as red, green, blue numbers from 0 to 1. */
export function buildNetwork(file: ModelFile, bytes: ArrayBuffer): (picture: Float32Array, side: number) => Float32Array {
  const tables = readWeights(file, bytes);
  const steps = file.modelTopology.node.filter((node) => node.op !== "Const");
  const lastUse = new Map(steps.flatMap(({ input = [] }, step) => input.map((name) => [name, step] as const)));
  return (picture, side) => {
    const layers = new Map<string, Layer>();
    let result: Layer | undefined;
    const layer = (name: string) => {
      const found = layers.get(name);
      if (!found) throw new Error(`The model needs ${name} too early`);
      return found;
    };
    const table = (name: string) => {
      const found = tables.get(name);
      if (!found) throw new Error(`The model has no table ${name}`);
      return found;
    };
    for (const [step, { name, op, input = [], attr }] of steps.entries()) {
      const [first, second] = input;
      const stride = Number(attr?.strides?.list.i[1] ?? 1);
      switch (op) {
        case "Placeholder":
          result = { h: side, w: side, c: 3, data: picture };
          break;
        case "Conv2D":
          result = table(second).shape[0] === 1 ? mix(layer(first), table(second)) : look(layer(first), table(second), stride, false);
          break;
        case "DepthwiseConv2dNative":
          result = look(layer(first), table(second), stride, true);
          break;
        case "Add":
        case "AddN": {
          // Any mix of layers and tables, in any order.
          const [start, ...more] = [...input].sort((a, b) => Number(layers.has(b)) - Number(layers.has(a)));
          result = more.reduce((sum, other) => combine(sum, layers.get(other)?.data ?? table(other).data, "Add"), layer(start));
          break;
        }
        case "Sub":
        case "Mul":
          result = combine(layer(first), table(second).data, op);
          break;
        case "Relu6":
          result = { ...layer(first), data: layer(first).data.map((v) => (v < 0 ? 0 : v > 6 ? 6 : v)) };
          break;
        case "AvgPool":
          result = average(layer(first));
          break;
        default:
          throw new Error(`The model uses an unknown step: ${op}`);
      }
      layers.set(name, result);
      for (const old of input) if (lastUse.get(old) === step) layers.delete(old); // a phone has little memory
    }
    if (!result) throw new Error("The model is empty");
    return result.data;
  };
}
