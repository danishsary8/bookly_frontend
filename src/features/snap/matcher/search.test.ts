import { describe, expect, it } from "vitest";
import { resize, toGray, type Gray } from "./image.ts";
import { decide, scoreCovers, type Scored } from "./match.ts";
import { aimedFirst, searchPhoto } from "./search.ts";
import { drawCover, drawnShop, lookAt, onBusyScreen, takePhoto } from "./testPictures.ts";

const shop = drawnShop();

it("finds a small book in a busy photo, which the whole photo alone does not show", { timeout: 60_000 }, () => {
  const ids = [3, 7, 12, 18];
  const photos = ids.map((id) => onBusyScreen(drawCover(id), id, 0.4));
  const whole = photos.filter((photo, i) => decide(scoreCovers(lookAt(photo), shop)).books[0]?.book.id === ids[i]);
  expect(whole.length).toBeLessThan(ids.length);
  expect(photos.map((photo) => searchPhoto(toGray(photo), shop).result)).toMatchObject(ids.map((id) => ({ kind: "best", books: [{ book: { id } }] })));
});

it("does not turn a book that is not in the shop into a match by looking closer", { timeout: 60_000 }, () => {
  for (const id of [101, 102, 103]) {
    expect(searchPhoto(toGray(onBusyScreen(drawCover(id), id, 0.4)), shop).result.kind).toBe("none");
    expect(searchPhoto(toGray(takePhoto(drawCover(id), id, false)), shop).result.kind).toBe("none");
  }
});

it("says that a photo was too dark when nothing is found", () => {
  const { width, height, data } = toGray(takePhoto(drawCover(101), 101, false));
  expect(searchPhoto({ width, height, data: data.map((v) => v * 0.1) }, shop).result).toEqual({ kind: "none", books: [], problem: "dark" });
});

it("counts the details of the whole photo", () => {
  expect(searchPhoto({ width: 300, height: 400, data: new Uint8Array(120_000).fill(200) }, shop)).toMatchObject({ details: 0, result: { kind: "none" } });
});

it("finds a small book that is not in the middle", { timeout: 60_000 }, () => {
  const ids = [3, 7, 12, 18];
  for (const [corner, id] of ids.entries()) {
    const { width, height, data } = toGray(onBusyScreen(drawCover(id), id, 0.4));
    // Cut away a third on two sides, as a shopper does by dragging one corner of the frame.
    const part = { width: Math.round(width * 0.68), height: Math.round(height * 0.68) };
    const left = corner % 2 ? width - part.width : 0;
    const top = corner > 1 ? height - part.height : 0;
    const cut = new Uint8Array(part.width * part.height);
    for (let y = 0; y < part.height; y++) cut.set(data.subarray((top + y) * width + left, (top + y) * width + left + part.width), y * part.width);
    expect(searchPhoto({ ...part, data: cut }, shop).result).toMatchObject({ kind: "best", books: [{ book: { id } }] });
  }
});

it("offers the book in the middle too when a larger one lies at the edge", { timeout: 60_000 }, () => {
  const table: Gray = { width: 1125, height: 1500, data: new Uint8Array(1125 * 1500).fill(120) };
  const lay = (id: number, height: number, left: number, top: number) => {
    const cover = resize(toGray(drawCover(id)), Math.round(height / 1.5), height);
    for (let y = 0; y < height; y++) table.data.set(cover.data.subarray(y * cover.width, Math.min((y + 1) * cover.width, y * cover.width + table.width - left)), (top + y) * table.width + left);
  };
  lay(5, 900, 20, 20);
  lay(9, 420, 480, 640);
  const { result } = searchPhoto(table, shop);
  expect(result.kind).toBe("close");
  expect(result.books.map((b) => b.book.id)).toEqual([9, 5]);
});

describe("aimedFirst", () => {
  const book = (id: number, score: number, left: number): Scored => ({
    book: { id, title: "", cover: "", inSeries: false }, score, elsewhere: 20, place: null, outline: [left, 0.3, left + 0.2, 0.3, left + 0.2, 0.7, left, 0.7],
  });
  const ids = (scored: Scored[]) => aimedFirst(decide(scored), scored).books.map((b) => b.book.id);
  it("keeps the book in the middle when there are more books than fit", () => {
    const edge = [1, 2, 3, 4, 5, 6, 7].map((id) => book(id, 200 - id, id * 1.5));
    expect(ids([...edge, book(8, 70, 0.4)])).toEqual([8, 1, 2, 3, 4, 5]);
  });
  it("also offers a weak match in the middle beside a clear neighbour", () => expect(ids([book(1, 200, 0.75), book(2, 24, 0.4)])).toEqual([2, 1]));
  it("changes nothing when the best book is the one in the middle", () => expect(ids([book(1, 200, 0.4), book(2, 90, 0.75)])).toEqual([1, 2]));
});
