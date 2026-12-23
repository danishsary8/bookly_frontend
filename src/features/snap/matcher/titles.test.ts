import { expect, it } from "vitest";
import { matchTitles, type TextLine } from "./titles.ts";

const shop = ["Secret Wars", "The Secret History", "The Art of War", "Harry Potter and the Chamber of Secrets", "Harry Potter and the Goblet of Fire", "Death Note, Vol. 1: Boredom", "Life of Pi", "It", "សង្សារ៧ថ្ងៃ", "The Kite Runner", "A Thousand Splendid Suns", "Marvel Zombies", "Dracula", "Emma"]
  .map((title, i) => ({ id: i + 1, title, cover: "", inSeries: false }));
const found = (...lines: (string | TextLine)[]) => matchTitles(lines.map((l) => (typeof l === "string" ? { text: l, height: 40 } : l)), shop).map((b) => b.title);

it("finds a title that was read letter for letter, in any case and with accents", () => {
  expect(found("DRÁCULA", "Bram Stoker")).toEqual(["Dracula"]);
});

it("finds a title that was read without spaces and with wrong letters", () => {
  expect(found("MARVEL", "MARVEL SUPER HEROES", "SECRETWAA")[0]).toBe("Secret Wars");
  expect(found("THEARTOFWAR")[0]).toBe("The Art of War");
});

it("finds a title that is spread over lines", () => {
  expect(found("SECRET", "WARS")[0]).toBe("Secret Wars");
  expect(found("Harry Potter", "and the", "GOBLET", "OF FIRE")[0]).toBe("Harry Potter and the Goblet of Fire");
});

it("leaves out the volume, which the cover may write in its own way", () => {
  expect(found("DEATH NOTE", "3")).toEqual(["Death Note, Vol. 1: Boredom"]);
});

it("finds nothing in words that are no title here", () => {
  expect(found()).toEqual([]);
  expect(found("THE", "OF THE", "A NOVEL")).toEqual([]);
  expect(found("Is it a mystery?", "The history of life")).toEqual([]);
  expect(found("THE GREAT GATSBY", "F. Scott Fitzgerald")).toEqual([]);
  expect(found("7")).toEqual([]);
});

it("puts the title in large letters before one in the small print", () => {
  expect(found({ text: "A THOUSAND SPLENDID SUNS", height: 60 }, { text: "from the author of The Kite Runner", height: 12 })[0]).toBe("A Thousand Splendid Suns");
});

it("gives at most four books", () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ id: i, title: `Demon Slayer, Vol. ${i + 1}`, cover: "", inSeries: true }));
  expect(matchTitles([{ text: "DEMON SLAYER", height: 30 }], [...many, ...shop])).toHaveLength(4);
});
