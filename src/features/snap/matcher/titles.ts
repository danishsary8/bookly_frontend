import type { CoverBook } from "./match.ts";

/*
 * When no cover matches, the words read from the photo (reader.ts) are compared with the shop's titles: the shopper may
 * hold another edition. The reader makes mistakes and often leaves out spaces, so a few wrong letters are allowed.
 * Two books can share a title: never show one of these as the shopper's book.
 */

/** `height`: of the letters, in any unit. */
export type TextLine = { text: string; height: number };

export const MAX_TITLED = 4;
/** How rare the words of a title must be, together. "The" is worth nearly nothing, a long word in one title of 400 about 6. */
const ENOUGH_WORTH = 3;
/** The part of the title that must be found. */
const ENOUGH_TITLE = 0.7;
/** A title found only without its spaces may be large or small. */
const JOINED = 0.8;
/** The words after the main title only help to choose between books. */
const REST_WORTH = 0.7;
/** A book is offered next to the best one only when it is nearly as good. */
const NEAR_BEST = 0.6;
/** What the smallest print still counts for, next to the largest letters. */
const SMALL_PRINT = 0.5;

const words = (text: string): string[] => text.normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
/** "Death Note, Vol. 1: Boredom" is "Death Note": another edition may leave out the rest. */
const mainPart = (title: string) => title.split(/[:(]/)[0].replace(/,?\s*\b(vol\.?|volume|book)\s*\d+.*$/i, "");
const COMMON = new Set("the a an of and to in on for is it my you your i with from at by how what no not all new one".split(" "));

/** The fewest wrong, missing or extra letters with which `word` stands somewhere in `text`, or is the whole of it. */
function mistakes(word: string, text: string, whole: boolean): number {
  let row = Array.from({ length: text.length + 1 }, (_, j) => (whole ? j : 0));
  for (let i = 1; i <= word.length; i++) {
    const next = [i];
    for (let j = 1; j <= text.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (word[i - 1] === text[j - 1] ? 0 : 1));
    row = next;
  }
  return whole ? row[text.length] : Math.min(...row);
}
const allowed = (length: number) => (length >= 8 ? 2 : length >= 6 ? 1 : 0);

/** 0 (not in this line) to 1 (read without mistakes). `alone`: only as a word of its own, so not "Wonder" in "Wonderland". */
function inLine(word: string, line: { words: string[]; joined: string }, alone: boolean): number {
  if (line.words.includes(word)) return 1;
  if (!alone && word.length >= 5 && line.joined.includes(word)) return 1; // the reader left out a space
  const most = allowed(word.length);
  if (most === 0) return 0;
  const wrong = Math.min(...line.words.filter((w) => Math.abs(w.length - word.length) <= most).map((w) => mistakes(word, w, true)));
  return wrong <= most ? 1 - wrong / word.length : 0;
}

export function matchTitles(lines: TextLine[], shop: CoverBook[]): CoverBook[] {
  const largest = Math.max(...lines.map((l) => l.height), 1);
  const read = lines
    .map(({ text, height }) => ({ words: words(text), joined: words(text).join(""), size: SMALL_PRINT + (1 - SMALL_PRINT) * Math.min(1, height / largest) }))
    .filter((l) => l.joined);
  if (read.length === 0) return [];
  const everything = read.map((l) => l.joined).join("");

  const books = shop.flatMap((book) => {
    const title = words(mainPart(book.title));
    if (title.length === 0) return []; // all Khmer: the reader only knows Latin letters
    const rest = new Set(words(book.title.slice(mainPart(book.title).length)).filter((w) => !title.includes(w) && !/^(\d+|vol|volume|book|edition)$/.test(w)));
    return [{ book, title: [...new Set(title)], rest: [...rest], joined: title.join("") }];
  });
  const booksWith = new Map<string, number>();
  for (const { title, rest } of books) for (const word of [...title, ...rest]) booksWith.set(word, (booksWith.get(word) ?? 0) + 1);
  const worth = (word: string) => (COMMON.has(word) ? 0.3 : Math.log(Math.max(400, books.length) / booksWith.get(word)!) * Math.min(1, word.length / 5));

  const scored = books.flatMap(({ book, title, rest, joined }) => {
    const alone = title.length === 1;
    const right = (word: string) => Math.max(...read.map((line) => inLine(word, line, alone)));
    const found = (word: string) => Math.max(...read.map((line) => line.size * inLine(word, line, alone)));
    const sum = (list: string[], value: (word: string) => number) => list.reduce((all, word) => all + value(word), 0);
    const total = sum(title, worth);
    if (total < ENOUGH_WORTH) return [];
    let got = sum(title, (w) => worth(w) * found(w));
    let part = sum(title, (w) => (right(w) > 0 ? worth(w) : 0)) / total;
    if (!alone && part < 1) {
      // Read without spaces, with mistakes, or spread over lines.
      const wrong = mistakes(joined, everything, false);
      if (wrong <= Math.floor(joined.length / 5)) {
        got = Math.max(got, total * (1 - wrong / joined.length) * JOINED);
        part = 1;
      }
    }
    if (part < ENOUGH_TITLE) return [];
    return [{ book, score: got * part + REST_WORTH * sum(rest, (w) => worth(w) * found(w)) }];
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score >= scored[0].score * NEAR_BEST).slice(0, MAX_TITLED).map(({ book: { id, title, cover, inSeries } }) => ({ id, title, cover, inSeries })); // not the heavy details of a cover
}
