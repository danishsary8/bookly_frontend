import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import sharp from "sharp";
import { decodeCovers } from "../src/features/snap/matcher/coverFile.ts";
import { toGray } from "../src/features/snap/matcher/image.ts";
import { convincing } from "../src/features/snap/matcher/match.ts";
import { searchPhoto } from "../src/features/snap/matcher/search.ts";
import { mulberry32 } from "../src/features/snap/matcher/random.ts";

/*
 * Photo search with bad photos, against a real cover file (https://<shop>/snap-covers.bin):
 *   node scripts/snap-stress.mjs <cover file> <folder of cover pictures named by book id> [--every 12] [--from 0] [--only dark,blurred] [--keep <folder>]
 * --keep saves the photos and uses them again the next time, which is much faster.
 * Keep the pictures outside the repository.
 */

const WIDTH = 1125;
const HEIGHT = 1500;
const { min, max, round } = Math;

/** Every kind of photo: how large the cover is (part of the photo's height), how it is turned, and what goes wrong. */
const KINDS = {
  clean: { size: 0.75 },
  dark: { size: 0.65, light: 0.16, noise: 5 },
  blurred: { size: 0.65, blur: 4.5 },
  shaky: { size: 0.65, shake: 17 },
  sideways: { size: 0.6, turn: 90 },
  "upside down": { size: 0.65, turn: 180 },
  tilted: { size: 0.7, tilt: 0.3 },
  "half covered": { size: 0.65, hide: 0.5 },
  glare: { size: 0.65, glare: true },
  small: { size: 0.3, away: 0.2 },
  crowded: { size: 0.42, others: 4 },
  "small and dim": { size: 0.38, light: 0.35, blur: 1.5, noise: 5, away: 0.15 },
};

const raw = async (image) => {
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data };
};

async function table(random) {
  const cells = Buffer.from(Array.from({ length: 24 * 32 * 3 }, () => 50 + random() * 160));
  return sharp(cells, { raw: { width: 24, height: 32, channels: 3 } }).resize(WIDTH, HEIGHT, { kernel: "cubic" }).png().toBuffer();
}

async function photograph(file, kind, seed, otherFiles) {
  const random = mulberry32(seed * 7907 + 3);
  const between = (a, b) => a + (b - a) * random();
  const k = KINDS[kind];
  const height = round(HEIGHT * k.size);
  const place = async (f, h, angle, tilt = 0) => {
    let cover = sharp(await sharp(f).rotate().resize({ height: h }).ensureAlpha().png().toBuffer());
    if (tilt) {
      const slope = tilt * (random() < 0.5 ? -1 : 1);
      cover = sharp(await cover.affine([[1 - tilt * 0.8, slope * 0.35], [slope * 0.25, 1]], { background: "#0000" }).png().toBuffer());
    }
    const turned = await cover.rotate(angle, { background: "#0000" }).png().toBuffer({ resolveWithObject: true });
    const fit = await sharp(turned.data).resize({ width: min(turned.info.width, WIDTH - 10), height: min(turned.info.height, HEIGHT - 10), fit: "inside" }).png().toBuffer({ resolveWithObject: true });
    return { input: fit.data, w: fit.info.width, h: fit.info.height };
  };
  const at = (p, x, y) => ({ input: p.input, left: round(max(0, min(WIDTH - p.w, x - p.w / 2))), top: round(max(0, min(HEIGHT - p.h, y - p.h / 2))) });
  const layers = [];
  for (let i = 0; i < (k.others ?? 0); i++)
    layers.push(at(await place(otherFiles[Math.floor(random() * otherFiles.length)], round(HEIGHT * 0.4), between(-12, 12)), WIDTH * [0.15, 0.85, 0.15, 0.85][i], HEIGHT * [0.2, 0.2, 0.8, 0.8][i]));
  const book = await place(file, height, (k.turn ?? 0) + between(-7, 7), k.tilt);
  const away = k.away ?? 0;
  const centre = { x: WIDTH * (0.5 + between(-away, away)), y: HEIGHT * (0.5 + between(-away, away)) };
  layers.push(at(book, centre.x, centre.y));
  if (k.hide) layers.push({ input: await sharp({ create: { width: round(book.w * k.hide), height: book.h, channels: 3, background: "#c49a80" } }).png().toBuffer(), left: round(centre.x - book.w / 2), top: round(max(0, centre.y - book.h / 2)) });
  if (k.glare) layers.push({ input: Buffer.from(`<svg width="${WIDTH}" height="${HEIGHT}"><defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="${round(centre.x + between(-120, 120))}" cy="${round(centre.y + between(-150, 150))}" rx="330" ry="420" fill="url(#g)"/></svg>`), left: 0, top: 0 });
  let photo = sharp(await sharp(await table(random)).composite(layers).removeAlpha().png().toBuffer());
  photo = photo.blur(k.blur ?? 0.8);
  if (k.shake) photo = sharp(await photo.png().toBuffer()).convolve({ width: k.shake, height: k.shake, kernel: Array.from({ length: k.shake ** 2 }, (_, i) => (Math.floor(i / k.shake) === i % k.shake ? 1 : 0)), scale: k.shake });
  if (k.light) photo = sharp(await photo.png().toBuffer()).linear(k.light, 6);
  const picture = await raw(photo);
  const noise = k.noise ?? 2;
  for (let i = 0; i < picture.data.length; i += 4) {
    const grain = (random() + random() + random() - 1.5) * 2 * noise;
    for (let c = 0; c < 3; c++) picture.data[i + c] = max(0, min(255, picture.data[i + c] + grain));
  }
  // As a phone stores it.
  return sharp(picture.data, { raw: { width: picture.width, height: picture.height, channels: 4 } }).removeAlpha().jpeg({ quality: 82 }).toBuffer();
}

if (isMainThread) {
  const [coverFile, folder, ...args] = process.argv.slice(2);
  const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const files = (await readdir(folder)).map((f) => ({ id: parseInt(f), file: path.join(folder, f) })).sort((a, b) => a.id - b.id);
  const kinds = option("--only")?.split(",") ?? Object.keys(KINDS);
  const jobs = files.filter((_, i) => i % option("--every", 12) == option("--from", 0)).flatMap((f) => kinds.map((kind) => ({ ...f, kind })));
  const share = 4;
  const results = (await Promise.all(Array.from({ length: share }, (_, n) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { coverFile, files, keep: option("--keep"), jobs: jobs.filter((_, i) => i % share === n) } }).on("message", done).on("error", fail);
  })))).flat();
  const total = { match: 0, offered: 0, missed: 0, wrong: 0, without: 0, time: 0 };
  for (const kind of [...kinds, "all"]) {
    const all = kind === "all" ? results : results.filter((r) => r.kind === kind);
    const sum = Object.fromEntries(Object.keys(total).map((key) => [key, all.reduce((s, r) => s + Number(r[key]), 0)]));
    console.log(`${kind.padEnd(14)} ${String(all.length).padStart(3)} photos: match ${sum.match}, offered ${sum.offered}, missed ${sum.missed}, WRONG ${sum.wrong}, wrong when not sold ${sum.without}, ${round(sum.time / all.length)} ms`);
  }
  for (const r of results) if (r.wrong || r.without) console.log(`  ${r.kind}: book ${r.id} shown as ${r.instead}`);
} else {
  const bytes = await readFile(workerData.coverFile);
  const shop = decodeCovers(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  // The same picture on another book (two editions, or a mistake in the shop) is a right answer too.
  const cover = new Map(shop.map((c) => [c.id, c.features.bits.join()]));
  const { keep } = workerData;
  if (keep) await mkdir(keep, { recursive: true });
  const take = async (id, file, kind) => {
    const kept = keep && path.join(keep, `${kind.replaceAll(" ", "-")}-${id}.jpg`);
    const known = kept && (await readFile(kept).catch(() => null));
    if (known) return known;
    const photo = await photograph(file, kind, id, workerData.files.filter((f) => f.id !== id).map((f) => f.file));
    if (kept) await writeFile(kept, photo);
    return photo;
  };
  const out = [];
  for (const { id, file, kind } of workerData.jobs) {
    const photo = toGray(await raw(sharp(await take(id, file, kind))));
    const start = performance.now();
    const { result } = searchPhoto(photo, shop);
    const time = performance.now() - start;
    const same = (b) => cover.get(b.book.id) === cover.get(id);
    const [first] = result.books;
    const offered = result.books.some(same);
    // One confident answer, however it is shown (as the page decides).
    const single = result.books.length === 1 && convincing(first);
    // Other books really are in a crowded photo, so finding one of them is not wrong.
    const crowded = kind === "crowded";
    const without = crowded ? { books: [] } : searchPhoto(photo, shop.filter((c) => cover.get(c.id) !== cover.get(id))).result;
    const wrongWithout = without.books.length === 1 && convincing(without.books[0]);
    out.push({ id, kind, time, match: single && same(first), offered: offered && !(single && same(first)), missed: !offered, wrong: !crowded && single && !same(first), without: wrongWithout, instead: (wrongWithout ? without : result).books[0]?.book.id });
  }
  parentPort.postMessage(out);
}
