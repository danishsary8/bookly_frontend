import { expect, it } from "vitest";
import { decide, scoreCovers } from "./match.ts";
import { drawCover, drawnShop, lookAt, takePhoto } from "./testPictures.ts";

// In its own file so that it runs beside match.test.ts.
it("finds most hard photos and is never sure of a wrong book", { timeout: 60_000 }, () => {
  const covers = drawnShop();
  const results = covers.map(({ id }) => ({ id, result: decide(scoreCovers(lookAt(takePhoto(drawCover(id), id, true)), covers)) }));
  expect(results.filter(({ id, result }) => result.kind === "best" && result.books[0].book.id !== id)).toEqual([]);
  expect(results.filter(({ id, result }) => result.books[0]?.book.id === id).length).toBeGreaterThanOrEqual(16);
});
