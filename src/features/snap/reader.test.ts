import { readFile } from "node:fs/promises";
import * as runtime from "onnxruntime-web/wasm";
import sharp from "sharp";
import { beforeAll, expect, it } from "vitest";
import { buildReader, type Read } from "./reader.ts";

/* The real models on drawn text: a wrong letter list or input would read nonsense. */
let read: Read;
beforeAll(async () => {
  runtime.env.wasm.numThreads = 1;
  const model = async (name: string) => new Uint8Array(await readFile(`public/snap-reader/${name}.onnx`));
  read = await buildReader(runtime, await model("find"), await model("read"));
}, 30_000);

async function photo(body: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect width="600" height="900" fill="#f4c542"/><g font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-weight="bold" fill="#a01818" text-anchor="middle">${body}</g></svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data) };
}

it("reads the words on a cover, from top to bottom", async () => {
  const lines = await read(await photo('<text x="300" y="200" font-size="90">SECRET</text><text x="300" y="320" font-size="90">WARS</text><text x="300" y="800" font-size="36">Jonathan Hickman</text>'));
  expect(lines.map((l) => l.text.replaceAll(" ", ""))).toEqual(["SECRET", "WARS", "JonathanHickman"]);
  expect(lines[0].height).toBeGreaterThan(lines[2].height * 1.5);
}, 30_000);

it("reads a tilted title", async () => {
  const lines = await read(await photo('<text x="300" y="450" font-size="80" transform="rotate(-15 300 450)">DRACULA</text>'));
  expect(lines.map((l) => l.text)).toEqual(["DRACULA"]);
}, 30_000);

it("reads nothing on a plain cover", async () => {
  expect(await read(await photo(""))).toEqual([]);
}, 30_000);
