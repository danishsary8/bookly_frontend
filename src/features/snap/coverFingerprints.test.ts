import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { buildCoverFile } from "./coverFingerprints.ts";
import { decodeCovers } from "./matcher/coverFile.ts";
import { drawCover } from "./matcher/testPictures.ts";

const API = "https://api.test/api/v1";
const PREVIOUS = "https://shop.test/snap-covers.bin";
type Book = { id: number; title: string; cover_image_url: string | null; series_order: number | null };
const book = (id: number, extra: Partial<Book> = {}): Book =>
  ({ id, title: `Book ${id}`, cover_image_url: `https://covers.test/${id}.png`, series_order: null, ...extra });

let png: Buffer;
beforeAll(async () => {
  const { width, height, data } = drawCover(1);
  png = await sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } }).png().toBuffer();
});

/** A pretend internet: the book list in pages of two, covers, and the file published last time. */
function web(books: Book[], { previous, covers = {} }: { previous?: BodyInit; covers?: Record<string, () => Response> } = {}) {
  return vi.fn(async (input: string | URL) => {
    const url = new URL(input);
    if (url.href === PREVIOUS) return previous === undefined ? new Response("", { status: 404 }) : new Response(previous);
    if (url.hostname === "api.test") {
      expect(url.searchParams.get("per_page")).toBe("100");
      const page = Number(url.searchParams.get("page"));
      return Response.json({ data: books.slice((page - 1) * 2, page * 2), meta: { last_page: Math.max(1, Math.ceil(books.length / 2)) } });
    }
    return covers[url.href]?.() ?? new Response(new Uint8Array(png));
  });
}
const build = (fetch: ReturnType<typeof web>, previousUrl: string | null = null) =>
  buildCoverFile({ apiUrl: API, previousUrl, fetch: fetch as unknown as typeof globalThis.fetch });
const read = (bytes: Uint8Array) => decodeCovers(bytes.slice().buffer as ArrayBuffer);

describe("buildCoverFile", () => {
  it("reads every page and marks books in a series", async () => {
    const result = await build(web([book(1), book(2, { series_order: 2 }), book(3)]));
    expect(read(result.bytes).map((c) => [c.id, c.title, c.inSeries])).toEqual([[1, "Book 1", false], [2, "Book 2", true], [3, "Book 3", false]]);
    expect(read(result.bytes)[0].features.count).toBeGreaterThan(100);
    expect(result).toMatchObject({ made: 3, reused: 0, skipped: [] });
  });

  it("skips covers it cannot use and says why", async () => {
    const at = (id: number) => `https://covers.test/${id}.png`;
    const result = await build(web(
      [book(1), book(2, { cover_image_url: null }), book(3, { cover_image_url: "http://covers.test/3.png" }), book(4), book(5), book(6), book(7)],
      { covers: {
        [at(4)]: () => new Response("", { status: 404 }),
        [at(5)]: () => new Response(new Uint8Array(5 * 1024 * 1024 + 1)),
        [at(6)]: () => new Response("<html></html>"),
        [at(7)]: () => { throw new TypeError("fetch failed"); },
      } },
    ));
    expect(read(result.bytes).map((c) => c.id)).toEqual([1]);
    expect(result.skipped.map((s) => s.id)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(result.skipped.map((s) => s.reason)).toEqual(["no cover", "not https", "answered 404", "over 5 MB", "not a picture", "no answer"]);
  });

  it("reuses unchanged covers, makes changed ones and drops removed books", async () => {
    const first = await build(web([book(1), book(2), book(3)]));
    const fetch = web([book(1, { title: "New title" }), book(2, { cover_image_url: "https://covers.test/2b.png" })], { previous: first.bytes.slice() });
    const result = await build(fetch, PREVIOUS);
    expect(result).toMatchObject({ made: 1, reused: 1 });
    expect(read(result.bytes).map((c) => [c.id, c.title])).toEqual([[1, "New title"], [2, "Book 2"]]);
    expect(fetch.mock.calls.map(([url]) => String(url))).not.toContain("https://covers.test/1.png");
  });

  it("adds the look of each cover, also to covers made before without one", async () => {
    const see = vi.fn(async () => new Float32Array(1280).fill(0.5));
    const options = { apiUrl: API, previousUrl: PREVIOUS, see };
    const before = await build(web([book(1)]));
    const second = await buildCoverFile({ ...options, fetch: web([book(1)], { previous: before.bytes.slice() }) as never });
    expect(second).toMatchObject({ made: 1, reused: 0 });
    expect(read(second.bytes)[0].look).toHaveLength(1280);
    const third = await buildCoverFile({ ...options, fetch: web([book(1)], { previous: second.bytes.slice() }) as never });
    expect(third).toMatchObject({ made: 0, reused: 1 });
    expect(read(third.bytes)[0].look).toHaveLength(1280);
  });

  it("keeps the known details of a cover when its look can't be added", async () => {
    const before = await build(web([book(1)]));
    const down = { "https://covers.test/1.png": () => new Response("", { status: 503 }) };
    const result = await buildCoverFile({
      apiUrl: API, previousUrl: PREVIOUS, see: async () => new Float32Array(1280).fill(1),
      fetch: web([book(1)], { previous: before.bytes.slice(), covers: down }) as never,
    });
    expect(result).toMatchObject({ made: 0, reused: 1, skipped: [] });
    expect(read(result.bytes)[0].features.count).toBeGreaterThan(100);
  });

  it("keeps a cover whose look can't be made", async () => {
    const see = async () => { throw new Error("no model"); };
    const result = await buildCoverFile({ apiUrl: API, previousUrl: null, see, fetch: web([book(1)]) as never });
    expect(result.made).toBe(1);
    expect(read(result.bytes)[0].look).toBeUndefined();
  });

  it("makes everything again when the site answers with a web page", async () => {
    expect(await build(web([book(1)], { previous: "<!doctype html>" }), PREVIOUS)).toMatchObject({ made: 1, reused: 0 });
  });

  it("stops starting new covers when its time is up, and keeps what it has", async () => {
    const slow = () => { const until = performance.now() + 60; while (performance.now() < until); return new Response(new Uint8Array(png)); };
    const covers = { "https://covers.test/1.png": slow };
    const result = await buildCoverFile({ apiUrl: API, previousUrl: null, concurrency: 1, timeLimit: 50, fetch: web([book(1), book(2)], { covers }) as never });
    expect(read(result.bytes).map((c) => c.id)).toEqual([1]);
    expect(result.skipped).toEqual([{ id: 2, reason: "out of time" }]);
  });

  it("fails when the book list fails", async () => {
    await expect(build(vi.fn(async () => new Response("", { status: 500 })) as never)).rejects.toThrow("Book list answered 500");
  });
});
