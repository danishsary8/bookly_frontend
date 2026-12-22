# Bookly Snap, Part 1: Cover Matching and Test Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove that our own code can recognise a shop book from a phone photo, using a private test page.

**Architecture:** A small TypeScript library finds up to 300 details (ORB features) in a picture and compares two pictures. A build script runs it on every shop cover and writes one static file. A test page runs the same library on the shopper's photo in a background worker.

**Tech Stack:** TypeScript, React 19, Vite 7 web worker, Vitest, Node 22 build script, `sharp` (new dev dependency, decodes covers in Node only).

**Spec:** `docs/superpowers/specs/2026-12-22-bookly-snap-design.md`. This plan covers **Step 0 only**. Release 1 (search button, barcode, result screens, daily rebuild) gets its own plan after the owner's phone test passes.

## Global Constraints

- The photo never leaves the device: no upload, no logging, no storage.
- No backend changes. No change to `vercel.json` security headers. No WebAssembly.
- Up to 300 details per cover; each is a position and 32 bytes.
- Best Match needs a score of 25 or more; Close Matches from 20. Both are named constants, tuned in Task 5.
- A failed fingerprint build must never stop the website build.
- Works in iPhone Safari. A result within 3 seconds on a mid-range Android phone once the file is loaded.
- Library files import each other with relative paths ending in `.ts` and no `@/` alias, so Node can run them too.
- Real covers and the owner's photos are never committed. Tests draw their own pictures.
- Branch `claude/upbeat-pasteur-yn00ea`. Human-style commit messages with no tool names and no attribution lines (project rule). The owner merges.

## Review Focus

1. The fingerprint file is missing: the site's catch-all rule returns `index.html` with status 200. The page must say Snap is not available, not crash (Task 3 decode test, Task 6 page test).
2. A phone photo is saved sideways with a rotation tag. It must be turned upright before matching (Task 6 test).
3. The photo is blank, black or almost plain. Answer "not found", with no error (Tasks 1 and 2 tests).
4. The file can't be read as a picture (HEIC on Android or desktop, a PDF). Show "We can't open this photo. Try a JPEG or PNG." (Task 6 test).
5. Two volumes of a series look nearly the same. Show both to choose from, never one as certain (Task 2 test).

## File Structure

| File | Job |
|---|---|
| `src/features/snap/matcher/image.ts` | Grey pictures: convert, resize, blur |
| `src/features/snap/matcher/features.ts` | Find and describe details |
| `src/features/snap/matcher/align.ts` | Check that matching details line up like one flat cover |
| `src/features/snap/matcher/match.ts` | Score every cover and decide best, close or none |
| `src/features/snap/matcher/coverFile.ts` | Read and write the fingerprint file |
| `src/features/snap/matcher/testPictures.ts` | Draws fake covers and fake photos for tests and the benchmark |
| `src/features/snap/snap.worker.ts`, `src/features/snap/snapClient.ts` | Run the matcher in the background |
| `src/pages/dev/SnapTestPage.tsx` | The owner's test page, `/snap-test` |
| `scripts/generate-cover-fingerprints.mjs`, `scripts/lib/coverFingerprints.mjs` | Build step: safe wrapper, and the work |
| `scripts/snap-benchmark.mjs` | Repeats the 183-cover test with our code |

---

### Task 1: Find details in a picture

**Files:** Create `image.ts`, `features.ts`, `testPictures.ts` in `src/features/snap/matcher/`. Test: `features.test.ts` beside them.

**Interfaces — Produces:**

```ts
// image.ts
export type Gray = { width: number; height: number; data: Uint8Array };
export type Rgba = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };
export function toGray(img: Rgba): Gray;                      // 0.299 R + 0.587 G + 0.114 B
export function fitInside(img: Gray, maxSide: number): Gray;   // area average down, bilinear up
export function blur(img: Gray): Gray;                         // 7x7 Gaussian, sigma 2
// features.ts
export const COVER_SIDE = 480, PHOTO_SIDE = 900, COVER_DETAILS = 300, PHOTO_DETAILS = 1000;
export type Features = { count: number; points: Float32Array /* x,y pairs */; bits: Uint32Array /* 8 per detail */ };
export function findFeatures(img: Gray, max: number): Features;
// testPictures.ts
export function drawCover(seed: number): Rgba;                 // 400x600, seeded blocks, lines and letter-like shapes
export function takePhoto(cover: Rgba, seed: number, hard: boolean): Rgba; // 960x1280
```

- [ ] **Step 1: Write the failing tests**

```ts
const gray = (seed: number) => fitInside(toGray(drawCover(seed)), COVER_SIDE);
it("finds up to the maximum number of details", () => {
  const f = findFeatures(gray(1), 300);
  expect(f.count).toBeGreaterThan(150); expect(f.count).toBeLessThanOrEqual(300);
  expect(f.points).toHaveLength(f.count * 2); expect(f.bits).toHaveLength(f.count * 8);
});
it("gives the same answer every time", () => expect(findFeatures(gray(1), 300)).toEqual(findFeatures(gray(1), 300)));
it("finds nothing in a blank picture", () =>
  expect(findFeatures({ width: 300, height: 400, data: new Uint8Array(120000).fill(9) }, 300).count).toBe(0));
it("accepts a picture too small to use", () =>
  expect(findFeatures({ width: 10, height: 10, data: new Uint8Array(100) }, 300).count).toBe(0));
it("fits the long side and keeps the shape", () =>
  expect(fitInside({ width: 1000, height: 500, data: new Uint8Array(500000) }, 480)).toMatchObject({ width: 480, height: 240 }));
```

- [ ] **Step 2:** Run `npx vitest run src/features/snap/matcher/features.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** The method is ORB, fixed here so the covers and the photo are always treated alike:
  - 8 sizes, each 1.2 times smaller. Share `max` between sizes in proportion to their area; skip a size under 40 px.
  - FAST-9 corners, threshold 8, at least 16 px from the edge. Rank by Harris score (7x7 window, k 0.04) and keep the strongest in each 3x3 area.
  - Direction from the brightness centre in a radius of 15 px.
  - 256 brightness comparisons on the blurred picture, rotated to that direction. The point pairs come from one fixed table: `mulberry32(1)`, Gaussian with sigma 6.2, rounded, limited to ±13.
  - Points are returned in the coordinates of the input picture.
  - `takePhoto`: easy is tilt up to 8°, corner shift 5%, light blur and JPEG-like noise. Hard is tilt up to 25°, corner shift 13%, size 0.65 to 1, stronger blur, uneven light, a glare spot and a covered corner.
- [ ] **Step 4:** Run the same command. Expected: 5 passed.
- [ ] **Step 5:** Commit: `Find picture details for photo search`

### Task 2: Compare a photo with every cover

**Files:** Create `align.ts`, `match.ts`. Test: `match.test.ts`.

**Interfaces — Consumes:** Task 1. **Produces:**

```ts
// align.ts: RANSAC homography, seeded, 500 tries, 6 px tolerance. Returns 0 if the flat-cover fit is impossible
// (determinant of its 2x2 part outside 0.1 to 20).
export function countAligned(from: Float32Array, to: Float32Array, seed?: number): number;
// match.ts
export const BEST_SCORE = 25, CLOSE_SCORE = 20, CLEAR_LEAD = 1.5, MAX_CLOSE = 6;
export type CoverBook = { id: number; title: string; cover: string; inSeries: boolean };
export type CoverEntry = CoverBook & { features: Features };
export type Scored = { book: CoverBook; score: number };
export type SnapResult = { kind: "best" | "close" | "none"; books: Scored[] };
export function scoreCovers(photo: Features, covers: CoverEntry[]): Scored[]; // highest first
export function decide(scored: Scored[]): SnapResult;
```

- [ ] **Step 1: Write the failing tests**

```ts
const s = (id: number, score: number, inSeries = false) => ({ book: { id, title: `B${id}`, cover: "", inSeries }, score });
it.each([
  ["a clear winner", [s(1, 80), s(2, 9)], "best", [1]],
  ["exactly the best score", [s(1, 25)], "best", [1]],
  ["two alike", [s(1, 87), s(2, 70)], "close", [1, 2]],
  ["a weak score", [s(1, 21)], "close", [1]],
  ["a series book", [s(1, 90, true), s(2, 30, true)], "close", [1, 2]],
  ["too weak", [s(1, 19)], "none", []],
  ["an empty shop", [], "none", []],
])("%s", (_n, scored, kind, ids) => {
  const r = decide(scored); expect(r.kind).toBe(kind); expect(r.books.map((b) => b.book.id)).toEqual(ids);
});
it("finds the right cover from easy and hard photos", () => {
  // 20 drawn covers. Easy: all 20 are "best" and correct. Hard: at least 16 correct, and no wrong book is "best".
});
it("does not claim a cover that is not in the shop", () => {
  // photos of drawCover(101..110) against covers 1..20: kind is "none" for all 10
});
it("answers none for a photo with no details", () => expect(decide(scoreCovers(EMPTY, covers)).kind).toBe("none"));
```

- [ ] **Step 2:** Run `npx vitest run src/features/snap/matcher/match.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** For each cover, pair every photo detail with its nearest cover detail (count of different bits). Keep a pair when it differs by under 70 bits and by under 0.8 of the second nearest. Run `countAligned` only on the 12 covers with the most pairs, and only with 6 pairs or more. The score is the aligned count. In `decide`, any series book in first place gives `close`.
- [ ] **Step 4:** Run the same command. Expected: 10 passed.
- [ ] **Step 5:** Commit: `Match a photo against the shop's covers`

### Task 3: The fingerprint file

**Files:** Create `coverFile.ts`. Test: `coverFile.test.ts`.

**Interfaces — Consumes:** `CoverEntry`. **Produces:**

```ts
export const COVER_FILE = "snap-covers.bin";
export const FORMAT_VERSION = 1; // raise when Task 1's method changes, so old fingerprints are not reused
export function encodeCovers(covers: CoverEntry[]): Uint8Array;
export function decodeCovers(bytes: ArrayBuffer): CoverEntry[]; // throws Error("Not a cover file")
```

Layout, little-endian: `BKSN`, u32 version, u32 JSON length, JSON `[{id,title,cover,inSeries,count}]` padded with spaces to 4 bytes, then for each cover its positions (u16, value x 16) and its bits (8 x u32).

- [ ] **Step 1: Write the failing tests:** a round trip keeps Khmer titles, `inSeries`, exact bits, and points within 0.07 px; an empty list round-trips; `decodeCovers` throws `Not a cover file` for `<!doctype html>`, for a cut-off file, and for another version.
- [ ] **Step 2:** Run `npx vitest run src/features/snap/matcher/coverFile.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement both functions.
- [ ] **Step 4:** Run again. Expected: 5 passed.
- [ ] **Step 5:** Commit: `Store cover fingerprints in one small file`

### Task 4: Make the fingerprints when the website is built

**Files:** Create `scripts/generate-cover-fingerprints.mjs`, `scripts/lib/coverFingerprints.mjs`. Modify `package.json` (`prebuild`, dev dependency `sharp`), `.gitignore` (`/public/snap-covers.bin`). Test: `src/features/snap/coverFingerprints.test.ts`, first line `// @vitest-environment node`.

**Interfaces — Produces:**

```js
/** @returns {Promise<{ bytes: Uint8Array, made: number, reused: number, skipped: { id: number, reason: string }[] }>} */
export async function buildCoverFile({ apiUrl, previousUrl, fetch, concurrency = 6 }) {}
```

- [ ] **Step 1: Write the failing tests** with a fake `fetch` and covers drawn by `drawCover` (encoded by `sharp`): reads every page up to `meta.last_page` with `per_page=100`; a book with no cover, an `http://` cover, a 404, a file over 5 MB and a file that is not a picture are each skipped with a reason; a book whose `id` and cover address are in the previous file is reused with no download; `index.html` as the previous file means everything is made again; a book gone from the API is left out; `inSeries` is `series_order !== null`; it rejects when the book list fails.
- [ ] **Step 2:** Run `npx vitest run src/features/snap/coverFingerprints.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Timeouts: 75 s for the book list (the free host may be asleep), 20 s per cover. The wrapper follows `generate-home-books.mjs`: delete the old file first, do nothing unless `VERCEL=1` or `SNAP_COVERS=1`, and load the work with `await import()` inside `try`, so an old Node version or a missing package only prints `Cover fingerprints unavailable. Photo search stays off.` and exits 0. The previous file is `${VITE_SITE_URL}/snap-covers.bin`; without `VITE_SITE_URL` nothing is reused. Set `prebuild` to `node scripts/generate-home-books.mjs && node scripts/generate-cover-fingerprints.mjs`.
- [ ] **Step 4:** Run the test. Expected: all pass. Then run `SNAP_COVERS=1 VITE_API_BASE_URL=https://bookly-api-zasc.onrender.com/api/v1 node scripts/generate-cover-fingerprints.mjs`. Expected: exit 0, a line with made, reused and skipped, and `public/snap-covers.bin`. Some cover sites are blocked in the cloud session, so skipped covers are normal there. Then run it with `VITE_API_BASE_URL=https://localhost:1/api/v1`. Expected: the "unavailable" line and exit 0.
- [ ] **Step 5:** Commit: `Prepare cover fingerprints during the website build`

### Task 5: Repeat the 183-cover test with our code

**Files:** Create `scripts/snap-benchmark.mjs`. Modify `match.ts` constants only if the numbers call for it, and `docs/WORKLOG.md`.

- [ ] **Step 1:** Write the script: `node scripts/snap-benchmark.mjs <folder of covers> [--every N]`. It uses `takePhoto` on each cover and Node worker threads. It prints, for easy and hard: found, wrong shown as best, not sure, and wrongly matched when the book is removed. It also prints the file size and the milliseconds per photo.
- [ ] **Step 2:** Run it on the live covers saved outside the repository, first with `--every 4`, then on all of them. **Pass:** easy at least 98% found, hard at least 85% found, and 0 wrong shown as best. The earlier test had 100%, 90% and 0.
- [ ] **Step 3:** If it fails, find the cause with superpowers:systematic-debugging. If our point-pair table is the cause, use OpenCV's published ORB table with its licence note, and raise `FORMAT_VERSION`. Do not lower the pass marks.
- [ ] **Step 4:** Try 150 details per cover. Keep 300 unless 150 also passes, because it halves the download.
- [ ] **Step 5:** Write the real numbers in `docs/WORKLOG.md`. Commit: `Measure cover matching on the live covers`

### Task 6: The test page

**Files:** Create `snap.worker.ts`, `snapClient.ts` in `src/features/snap/`, and `src/pages/dev/SnapTestPage.tsx`. Modify `src/routes/index.tsx`. Test: `src/pages/dev/snap-test-page.test.tsx`, `e2e/snap-test.spec.ts`.

**Interfaces — Produces:**

```ts
// snapClient.ts
export class SnapError extends Error { constructor(readonly reason: "unavailable" | "unreadable" | "failed") }
export function openPhoto(file: File): Promise<ImageData>;   // createImageBitmap(file, { imageOrientation: "from-image" }), long side 900
export function snap(file: File): Promise<{ result: SnapResult; ms: number }>; // loads the cover file once, runs the worker
```

- [ ] **Step 1: Write the failing page tests** with `snap` mocked: `best` shows "Is this your book?", the title and score; `close` lists every book; `none` shows "We couldn't find this cover"; `unavailable` shows "Photo search is not available right now."; `unreadable` shows "We can't open this photo. Try a JPEG or PNG."; choosing a second photo while the first is running shows only the second result; the tally counts "Right", "Wrong" and "Not found" separately for "This book is in the shop" and "This book is not in the shop"; "Copy results" copies one line per photo (expected, result, title, score, ms) and never a picture. One test checks that `openPhoto` asks for `imageOrientation: "from-image"`.
- [ ] **Step 2:** Run `npx vitest run src/pages/dev/snap-test-page.test.tsx`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Route `/snap-test` inside `ClientLayout`, lazy-loaded, `noindex`, not linked from anywhere, English only. Buttons: "Take a photo" (`<input type="file" accept="image/*" capture="environment">`) and "Choose a photo" (no `capture`). Show the loading steps "Getting covers…" and "Looking…". Use existing `Button` and design tokens. The line under the buttons is "Your photo stays on your device." The route is removed in Release 1.
- [ ] **Step 4:** Run the page tests. Expected: all pass.
- [ ] **Step 5: Browser test.** `e2e/snap-test.spec.ts` serves a small cover file made from drawn covers, chooses a drawn photo at phone and computer sizes, and expects "Is this your book?" with the right title. It also records every request after the photo is chosen and expects none with a body. A second test serves `index.html` for the cover file and expects the "not available" message. Run `npx playwright test e2e/snap-test.spec.ts --trace off`. Expected: all pass.
- [ ] **Step 6:** Commit: `Add a private page to test photo search`

### Task 8 (added while building, done before Task 7): Similar covers

The owner asked for a smart part. See "Addition: similar covers" in the spec.

- `matcher/similar.ts`: `views(photo)`, `packLook(look)`, `similarCovers(photoLooks, scored, covers)`; at most 6, likeness plus 0.01 per matching detail.
- `vision.ts` runs the model; `nodeVision.ts` starts it for the build; the worker starts it with WebGL, only when no cover matches.
- `CoverEntry.look` is optional, in the cover file and in the build: a cover without one still matches photos.
- `scripts/shrink-snap-model.mjs` makes `public/snap-model` from Google's files.
- The page shows "These look similar" and counts "Right one is under similar".

### Task 7: Check everything and hand over the phone test

**Files:** Modify `docs/WORKLOG.md`. Create `docs/SNAP_PHONE_TEST.md`.

- [ ] **Step 1:** Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Expected: no errors. Check in the build output that the main bundle has not grown by more than 1 kB.
- [ ] **Step 2:** Open `/snap-test` in the built site with the live cover file. Test one real cover photo and take a screenshot. Report the time with a 4x slower processor setting; this is only a guide until a real phone is used.
- [ ] **Step 3:** Write `docs/SNAP_PHONE_TEST.md`: open the Vercel preview link with `/snap-test` on the phone; photograph about 20 shop books (at least 10 Khmer) and 5 that are not in the shop; mark each result; tap "Copy results" and send them. Pass: at least 8 in 10 shop books found (as best or close) and no wrong book shown as "Is this your book?". Also check the build log for skipped covers first, because a skipped book can't be found.
- [ ] **Step 4:** Update the worklog with what was and was not verified. Commit: `Add the phone test guide for photo search`

**Then stop.** Release 1 is planned only after the owner's results.
