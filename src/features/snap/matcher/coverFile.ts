import type { CoverBook, CoverEntry } from "./match.ts";
import { LOOK_SIZE } from "./similar.ts";

/*
 * The fingerprints of every cover in one file, little-endian:
 *   "BKSN" · version (u32) · length of the JSON (u32) · JSON list of books with their number of details, padded to 4
 *   then per book: x, y of each detail (u16, 1/16 pixel) and its 256 bits (8 x u32): 36 bytes per detail,
 *   and, if the JSON says so, its look (LOOK_SIZE bytes).
 */

export const COVER_FILE = "snap-covers.bin";
/** Raise this when the way details are found or described changes, or the vision model, so that old fingerprints are not reused. */
export const FORMAT_VERSION = 1;

const MAGIC = 0x4e534b42; // "BKSN"
const HEADER = 12;
const BYTES_PER_DETAIL = 36;

type Listed = CoverBook & { count: number; look: boolean };

const bodySize = (list: Listed[]) => list.reduce((sum, b) => sum + b.count * BYTES_PER_DETAIL + (b.look ? LOOK_SIZE : 0), 0);

export function encodeCovers(covers: CoverEntry[]): Uint8Array {
  const list: Listed[] = covers.map(({ id, title, cover, inSeries, features, look }) => ({ id, title, cover, inSeries, count: features.count, look: !!look }));
  const json = new TextEncoder().encode(JSON.stringify(list));
  const jsonLength = Math.ceil(json.length / 4) * 4;
  const bytes = new Uint8Array(HEADER + jsonLength + bodySize(list)).fill(0x20, HEADER, HEADER + jsonLength);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, FORMAT_VERSION, true);
  view.setUint32(8, jsonLength, true);
  bytes.set(json, HEADER);
  let at = HEADER + jsonLength;
  for (const { features, look } of covers) {
    for (const value of features.points) {
      view.setUint16(at, Math.round(value * 16), true);
      at += 2;
    }
    for (const value of features.bits) {
      view.setUint32(at, value, true);
      at += 4;
    }
    if (look) {
      bytes.set(look, at);
      at += LOOK_SIZE;
    }
  }
  return bytes;
}

export function decodeCovers(bytes: ArrayBuffer): CoverEntry[] {
  const wrong = () => new Error("Not a cover file");
  if (bytes.byteLength < HEADER) throw wrong();
  const view = new DataView(bytes);
  if (view.getUint32(0, true) !== MAGIC || view.getUint32(4, true) !== FORMAT_VERSION) throw wrong();
  let at = HEADER + view.getUint32(8, true);
  if (at > bytes.byteLength) throw wrong();
  let list: Listed[];
  try {
    list = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, HEADER, at - HEADER)));
  } catch {
    throw wrong();
  }
  if (at + bodySize(list) !== bytes.byteLength) throw wrong();
  return list.map(({ count, look, ...book }) => {
    const points = new Float32Array(count * 2);
    const bits = new Uint32Array(count * 8);
    for (let i = 0; i < points.length; i++, at += 2) points[i] = view.getUint16(at, true) / 16;
    for (let i = 0; i < bits.length; i++, at += 4) bits[i] = view.getUint32(at, true);
    const entry: CoverEntry = { ...book, features: { count, points, bits } };
    if (look) entry.look = new Uint8Array(bytes.slice(at, (at += LOOK_SIZE)));
    return entry;
  });
}
