import { readdir, readFile } from "node:fs/promises";
import { cpus } from "node:os";
import path from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import sharp from "sharp";
import { encodeCovers } from "../src/features/snap/matcher/coverFile.ts";
import { COVER_SIDE, findFeatures, photoFeatures } from "../src/features/snap/matcher/features.ts";
import { fitInside, toGray } from "../src/features/snap/matcher/image.ts";
import { decide, scoreCovers } from "../src/features/snap/matcher/match.ts";
import { takePhoto } from "../src/features/snap/matcher/testPictures.ts";

/*
 * How well photo search does on real covers, with photos made by the computer:
 *   node scripts/snap-benchmark.mjs <folder of cover pictures> [--every N] [--from 0] [--details 300]
 * Keep the pictures outside the repository. Pass marks (docs/superpowers/plans/2026-12-22-...): easy 98% found,
 * hard 85% found, and no wrong book shown as the best match.
 */

const load = async (file) => {
  const { data, info } = await sharp(await readFile(file)).rotate().toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data };
};

if (isMainThread) {
  const args = process.argv.slice(2);
  const option = (name, fallback) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : fallback);
  const folder = args[0];
  const details = option("--details", 300);
  const files = (await readdir(folder)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => path.join(folder, f));
  const covers = [];
  for (const [id, file] of files.entries()) {
    try {
      covers.push({ id, title: path.basename(file), cover: file, inSeries: false, features: findFeatures(fitInside(toGray(await load(file)), COVER_SIDE), details) });
    } catch {
      console.log(`Not a picture: ${file}`);
    }
  }
  const jobs = covers.filter((_, i) => i % option("--every", 1) === option("--from", 0)).flatMap((c) => [[c.id, false], [c.id, true]]);
  const share = Math.max(1, Math.min(cpus().length, 4));
  const results = (await Promise.all(Array.from({ length: share }, (_, n) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { covers, jobs: jobs.filter((_, i) => i % share === n) } }).on("message", done).on("error", fail);
  })))).flat();
  console.log(`${covers.length} covers, ${details} details each, ${Math.round(encodeCovers(covers).length / 1024)} KB`);
  for (const hard of [false, true]) {
    const all = results.filter((r) => r.hard === hard);
    const count = (test) => `${all.filter(test).length}/${all.length}`;
    console.log(`${hard ? "hard" : "easy"}: best and right ${count((r) => r.kind === "best" && r.right)}, offered among several ${count((r) => r.kind === "close" && r.offered)}, ` +
      `WRONG as best ${count((r) => r.kind === "best" && !r.right)}, not found ${count((r) => !r.offered)}; ` +
      `book not in shop: wrongly best ${count((r) => r.without === "best")}, wrongly offered ${count((r) => r.without === "close")}`);
    console.log(`  details ${Math.round(all.reduce((s, r) => s + r.look, 0) / all.length)} ms, compare ${Math.round(all.reduce((s, r) => s + r.compare, 0) / all.length)} ms`);
    console.log("  not found:", all.filter((r) => !r.offered).map((r) => covers.find((c) => c.id === r.id).title).join(" "));
    console.log("  wrongly best without the book:", all.filter((r) => r.without === "best").map((r) => `${covers.find((c) => c.id === r.id).title}>${covers.find((c) => c.id === r.instead).title}`).join(" "));
  }
} else {
  const out = [];
  for (const [id, hard] of workerData.jobs) {
    const cover = workerData.covers.find((c) => c.id === id);
    const photo = toGray(takePhoto(await load(cover.cover), id + 1, hard));
    const t0 = performance.now();
    const features = photoFeatures(photo);
    const t1 = performance.now();
    const scored = scoreCovers(features, workerData.covers);
    const t2 = performance.now();
    const result = decide(scored);
    const without = decide(scored.filter((s) => s.book.id !== id));
    out.push({ id, hard, kind: result.kind, right: result.books[0]?.book.id === id, offered: result.books.some((b) => b.book.id === id), without: without.kind, instead: without.books[0]?.book.id, look: t1 - t0, compare: t2 - t1 });
  }
  parentPort.postMessage(out);
}
