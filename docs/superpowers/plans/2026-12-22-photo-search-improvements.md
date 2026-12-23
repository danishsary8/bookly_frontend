# Photo search improvements

**Goal:** find more books from bad photos, answer faster on phones, and tell shoppers what to do when nothing is found.
**Spec:** `docs/superpowers/specs/2026-12-22-bookly-snap-design.md`

## Global constraints
- Never show a wrong book more often than today. The photo never leaves the device. No new service, key or backend change.
- A change to matching stays only if the stress benchmark shows a gain. Cover fingerprints keep their format.

### Task 1: Stress benchmark
`scripts/snap-stress.mjs`: real covers in dark, blurred, shaky, turned, tilted, half-covered, small and crowded photos,
against the live cover file. Prints found / offered / wrong for each, also with the book taken out of the shop.

### Task 2: Better matching
Try, one at a time, and keep what helps: spread details over the photo, lift the contrast of dark photos, sharpen blurred ones.
Each kept change gets a unit test that failed first.

### Task 3: Faster first answer
Start the downloads when the shopper opens the photo panel. Load the panel's code only when needed. Measure on a slowed-down phone profile.

### Task 4: Helpful "not found"
Say when the photo is too dark or blurred. Offer to ask the shop for the book, with what already exists on the site.

### Task 5: Full check, docs, review
All checks, browser tests on two Chromium versions and WebKit, WORKLOG, a fresh reviewer, a morning report.

## Review Focus
- Wrong book as "Is this your book?" after the matching gets more generous.
- A slow phone: several searches in a row, photo changed while one runs.
- Download fails while warming up, then the shopper picks a photo.
- Very large, very small and very long photos.
- Khmer text length on phones.
