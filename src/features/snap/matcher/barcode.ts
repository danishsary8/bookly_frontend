import type { Gray } from "./image.ts";

/*
 * Reads the ISBN from the barcode on the back of a book (EAN-13). It draws lines across the photo in several directions,
 * turns each into dark and light stretches and looks for 13 digits. A result needs the ISBN start (978 or 979), a right
 * check digit and the same answer from two lines, so a picture without a barcode gives null.
 */

/** Widths of the four stretches of each digit, in sevenths (the left "odd" set; the right set has the same widths). */
const ODD = [[3, 2, 1, 1], [2, 2, 2, 1], [2, 1, 2, 2], [1, 4, 1, 1], [1, 1, 3, 2], [1, 2, 3, 1], [1, 1, 1, 4], [1, 3, 1, 2], [1, 2, 1, 3], [3, 1, 1, 2]];
const EVEN = ODD.map((widths) => [...widths].reverse());
/** Which of the six left digits use the even set tells the first digit. An ISBN always starts with 9. */
const NINE = "OEEOEO";
const ANGLES = [0, 90, 10, -10, 80, 100, 22, -22, 68, 112];
/** Start, 6 digits, middle, 6 digits, end. */
const STRETCHES = 3 + 24 + 5 + 24 + 3;
/** How far the four stretches of a digit may be from the ideal, together, in sevenths of a digit. */
const LOOSE = 1.7;

/** The brightness along a line through the photo. */
function readLine({ width, height, data }: Gray, angle: number, shift: number): Float32Array {
  const cos = Math.cos((angle * Math.PI) / 180);
  const sin = Math.sin((angle * Math.PI) / 180);
  const reach = Math.hypot(width, height) / 2;
  const values: number[] = [];
  for (let t = -reach; t <= reach; t++) {
    const x = width / 2 + t * cos - shift * sin;
    const y = height / 2 + t * sin + shift * cos;
    const left = Math.floor(x);
    const top = Math.floor(y);
    if (left < 0 || top < 0 || left + 1 >= width || top + 1 >= height) continue;
    const at = top * width + left;
    const a = data[at] + (data[at + 1] - data[at]) * (x - left);
    const b = data[at + width] + (data[at + width + 1] - data[at + width]) * (x - left);
    values.push(a + (b - a) * (y - top));
  }
  return Float32Array.from(values);
}

/** Places where the line changes between dark and light, compared with the brightness around each point. */
function findEdges(line: Float32Array, around: number): { edges: number[]; startsDark: boolean } {
  const sums = new Float64Array(line.length + 1);
  for (let i = 0; i < line.length; i++) sums[i + 1] = sums[i] + line[i];
  const lift = (i: number) => {
    const from = Math.max(0, i - around);
    const to = Math.min(line.length, i + around + 1);
    return line[i] - (sums[to] - sums[from]) / (to - from);
  };
  const edges: number[] = [];
  let before = line.length > 0 ? lift(0) : 0;
  const startsDark = before < 0;
  for (let i = 1; i < line.length; i++) {
    const now = lift(i);
    if (now < 0 !== before < 0) edges.push(i - 1 + before / (before - now)); // between the two pixels
    before = now;
  }
  return { edges, startsDark };
}

function readDigit(widths: number[], at: number, sets: { name: string; patterns: number[][] }[]): { digit: number; set: string } | null {
  const total = widths[at] + widths[at + 1] + widths[at + 2] + widths[at + 3];
  let found: { digit: number; set: string } | null = null;
  let least = LOOSE;
  for (const { name, patterns } of sets)
    patterns.forEach((pattern, digit) => {
      let off = 0;
      for (let i = 0; i < 4; i++) off += Math.abs((widths[at + i] / total) * 7 - pattern[i]);
      if (off < least) {
        least = off;
        found = { digit, set: name };
      }
    });
  return found;
}

const LEFT = [{ name: "O", patterns: ODD }, { name: "E", patterns: EVEN }];
const RIGHT = [{ name: "R", patterns: ODD }];

function readFrom(widths: number[], start: number): string | null {
  let total = 0;
  for (let i = 0; i < STRETCHES; i++) total += widths[start + i];
  const unit = total / 95;
  // The start, middle and end marks are all one unit wide.
  for (const mark of [0, 1, 2, 27, 28, 29, 30, 31, 56, 57, 58]) if (widths[start + mark] > unit * 2.2 || widths[start + mark] < unit * 0.25) return null;
  let sets = "";
  let digits = "9";
  for (let n = 0; n < 12; n++) {
    const read = readDigit(widths, start + (n < 6 ? 3 + n * 4 : 32 + (n - 6) * 4), n < 6 ? LEFT : RIGHT);
    if (!read) return null;
    if (n < 6) sets += read.set;
    digits += read.digit;
  }
  if (sets !== NINE || !/^97[89]/.test(digits)) return null;
  const sum = [...digits].reduce((all, digit, i) => all + Number(digit) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0 ? digits : null;
}

function readWidths(widths: number[], firstDark: number): string | null {
  for (let start = firstDark; start + STRETCHES <= widths.length; start += 2) {
    const isbn = readFrom(widths, start);
    if (isbn) return isbn;
  }
  return null;
}

export function readIsbn(photo: Gray): string | null {
  const seen = new Set<string>();
  const across = Math.max(photo.width, photo.height);
  const step = Math.max(4, Math.round(across / 60));
  for (const angle of ANGLES)
    for (let shift = -across / 2; shift <= across / 2; shift += step) {
      const line = readLine(photo, angle, shift);
      for (const around of [Math.round(across / 40), Math.round(across / 14)]) {
        const { edges, startsDark } = findEdges(line, around);
        if (edges.length < STRETCHES + 1) continue;
        const widths = edges.slice(1).map((edge, i) => edge - edges[i]);
        // Stretch 0 begins at the first change, so it is dark when the line starts light.
        const firstDark = startsDark ? 1 : 0;
        const backwards = [...widths].reverse();
        const isbn = readWidths(widths, firstDark) ?? readWidths(backwards, (widths.length - 1 - firstDark) % 2);
        if (!isbn) continue;
        if (seen.has(isbn)) return isbn;
        seen.add(isbn);
        break;
      }
    }
  return null;
}
