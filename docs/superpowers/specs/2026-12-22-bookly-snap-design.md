# Bookly Snap (search by photo) — design (2026-12-22, version 2)

Status: approved by the owner on 2026-12-22 and built. "Changes while building" at the end wins over the text above it.
Version 1 used Gemini to read covers. The owner chose our own cover matching instead.

## Intent
A shopper has a book in front of them and does not want to type its title, especially in Khmer. They photograph the
cover or the barcode, and Bookly answers "do you sell this book?". The owner approved the name, features and screens.
Khmer label: ស្វែងរកតាមរូបភាព.

## Goals
**Release 1**
1. **Snap a Cover**: take a photo (phone), or choose, drop or paste one (computer).
2. **Scan the Barcode**: a photo of the back cover finds the book by ISBN.
3. **Best Match**: "Is this your book?" with price, stock and Add to cart.
4. **Close Matches**: several possible books, or "We couldn't find this cover" with books to try.
5. **Type the Title** (was Fix the Title): a search field on the not-found screen, using the normal search.

**Release 2** (own plan): Focus Box, Add a Hint, Ask Us to Get It.

## Non-goals
Reading words from a cover, the same book with a different cover (only the barcode can find that), covers that only look
alike, image URLs, a live camera view, the Telegram bot.

## Anti-goals (a failure even if it "works")
- Showing the wrong book as if we were sure.
- Sending the shopper's photo to any server, ours included.
- Slowing down pages for shoppers who don't use Snap.
- A failed fingerprint build stopping the website from deploying.

## Approaches considered
1. **Match against our own covers, in the browser (chosen).** Free, private, no key, and it does not need to read Khmer.
   Trade-off: finds only covers we have, and is more work to build.
2. **Gemini reads the cover.** Handles different covers and names books we don't sell. Needs a key, costs about $1 per
   1,000 photos (estimate), sends photos to Google, and Khmer accuracy is not proven.
3. **Match on our server.** The free host sleeps, is slow, and PHP has no suitable image library.

## Evidence so far
A throwaway Python/OpenCV test on 183 live covers, 300 details per cover, with computer-made photos and a cut-off of 25
matching details:

| | Easy | Hard (tilt, blur, glare, covered corner) |
|---|---|---|
| Right book | 183/183 | 165/183 |
| Wrong book | 0 | 0 |
| Not sure | 0 | 18 |
| Book removed from the shop, wrongly matched | 4 | 1 |

The wrong matches were other volumes of the same series. Not tested: real phone photos, and Khmer covers (only one was
reachable). The website version will be new code, so these numbers must be measured again.

## Step 0: test before building the feature
1. Build the fingerprint and matching code, and repeat the test above. It must do about as well.
2. Build a small test page, not linked from the site. The owner tries about 20 real books that are in the shop, at least
   10 Khmer, plus 5 that are not, on their own phone.
- **Pass:** at least 8 in 10 books in the shop are found, and no wrong book is shown as Best Match.
- **Fail:** stop and decide together (improve it, or go back to approach 2).

## How it works
### Making the fingerprints
- `scripts/generate-cover-fingerprints.mjs` runs before the website build, like `generate-home-books.mjs` does today. It
  reads every book from `GET /books`, downloads the covers and writes one static file.
- A fingerprint is up to 300 details per cover: a position and 32 bytes each (ORB features).
- It reuses unchanged covers from the last published file, so most builds only process new ones.
- A cover that can't be downloaded is skipped and listed in the build log. If the whole step fails, the build continues
  and the Snap button stays hidden.
- **New books** become findable after the next website build. A daily rebuild keeps this under about a day (my call). It
  needs a Vercel deploy hook, which the owner creates and saves as a GitHub secret.

### Searching
1. The shopper picks a photo. The browser shrinks it.
2. It looks for an ISBN barcode. Found: `GET /books?q=<isbn>`. If the shop has no such ISBN, ask for the front cover.
3. Otherwise it downloads the fingerprint file once and compares, in a background worker so the page doesn't freeze.
4. The best candidates get a position check: the matching details must line up like one flat cover.
5. The matched books' price and stock are read live from the API. A book that is no longer sold is dropped.

### Result rules
- **Best Match:** score of 25 or more, clearly ahead of second place. Tune the numbers in step 0.
- **Close Matches:** two or more books close together, a weaker score (from about 20), or a book in a series: show the
  other volumes too, and let the shopper choose.
- **Not found:** anything lower. Offer Type the Title and popular books. Never call these matches.

### Size, speed and privacy
- About 4 MB for 402 books now. Try to halve it. It loads only after the shopper picks a photo, and shows progress.
- Target: a result within 3 seconds on a mid-range Android phone once the file is loaded.
- Revisit this design at about 2,000 books, when the file becomes too large.
- Message: "Your photo stays on your device."

### Website
- The button sits inside the header search field and the search page field, 44x44 px, with a label for screen readers.
- Phone: bottom sheet with "Take a photo" (opens the phone's camera app) and "Choose a photo". Computer: panel with
  drop, paste and choose. No change to the camera or script security settings.
- Results open at `/search/photo`. The photo is in memory only, so a refresh returns to the start.
- Works in iPhone Safari, by keyboard, in English and Khmer. The owner checks the Khmer wording.

### Backend
No changes: no new endpoint, table, key or running cost.

## Testing
- Matching: covers drawn by the tests (real covers are other people's artwork, so they are not committed), with tilted, dark,
  blurred and unknown photos, run in CI. Real covers are measured by a separate script.
- Fingerprint script: missing covers, API down, reuse, removed books.
- Screens: unit tests, plus browser tests at phone and computer sizes in both languages.
- Real phones: one iPhone and one Android phone, checked by the owner.

## Left to the builder
The barcode library, the file format, exact scores, file and function names.

## Addition: similar covers (2026-12-22)
The owner asked for a smart part as well. When no cover matches, a small vision model on the shopper's device compares the look of the photo with the look of each cover and suggests up to six under "These look similar".
- Suggestions only: never "Is this your book?". None for a nearly plain photo, without WebGL, or after 15 seconds.
- The model (MobileNet V2 by Google, Apache 2.0, cut to 2.3 MB) is on our own site and loads only when it is needed. No key, no outside service, and the photo stays on the device.
- The website build makes the look of each cover (1280 bytes in the cover file). WebAssembly is used only there, so the security headers stay as they are.
- Remove it if the phone test shows that it rarely helps.

## Changes while building (2026-12-22, after the owner's iPhone test)
The owner's photo of *Secret Wars* on a computer screen was not found, and the vision model "took too long".
- **Looking closer:** the book was a small part of the photo. The search now also compares the middle of the photo at two
  sizes, and its corners when nothing is found.
- **No graphics chip:** the vision model runs in plain JavaScript in the browser (`network.ts`), about 0.4 s per look on a
  computer, so it works the same everywhere. TensorFlow.js is only used by the website build. The time limit is 20 s.
- **Focus Box** moved from release 2 to release 1: it is the shopper's own way out when a photo is too busy.
- **Barcode reader** is our own (`matcher/barcode.ts`): ISBN barcodes at any angle, two lines must agree.
- One match that belongs to a series shows as a single book with "Other books in this series" below it.
- The test page `/snap-test` is gone; the real page does the same.

## Changes after the release (2026-12-22)
- Several clear books in one photo are all offered, the one in the middle of the photo first.
- A single book that does not cover the middle of the photo is only "This may be your book".
- "Is this your book?" needs matching details in more than one band of the cover, or 60 of them.
- When nothing is found, the page names a dark or blurred photo as the reason. "Ask Us to Get It" is a Telegram link.
- The covers load when the photo panel opens, not on other pages. With the browser's data saver on, they load with the photo.
