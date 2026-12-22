import { expect, it } from "vitest";
import { readIsbn } from "./barcode.ts";
import { blur, type Gray } from "./image.ts";
import { drawBarcode, drawCover, takePhoto } from "./testPictures.ts";
import { toGray } from "./image.ts";

const ISBN = "9780785193999";
/** A barcode on a back cover, turned by `angle` degrees. */
const photo = (angle: number, unit = 4, digits = ISBN): Gray => toGray(drawBarcode(digits, { angle, unit }));

it.each([0, 6, -9, 18, -25, 90, 97, 180, 270])("reads a barcode turned by %i degrees", (angle) => {
  expect(readIsbn(photo(angle))).toBe(ISBN);
});

it("reads a blurred barcode", () => {
  expect(readIsbn(blur(photo(4, 5)))).toBe(ISBN);
});

it("reads other ISBNs", () => {
  for (const digits of ["9789996350016", "9781408855652", "9791032305690"]) expect(readIsbn(photo(0, 4, digits))).toBe(digits);
});

it("does not accept a wrong check digit or a barcode that is not a book", () => {
  expect(readIsbn(photo(0, 4, "9780785193998"))).toBeNull();
  expect(readIsbn(photo(0, 4, "9400785193995"))).toBeNull();
});

it("finds nothing on front covers", { timeout: 20_000 }, () => {
  for (let i = 1; i <= 6; i++) expect(readIsbn(toGray(takePhoto(drawCover(i), i, true)))).toBeNull();
});
