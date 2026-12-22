# Photo search: phone test

This decides whether photo search is good enough to release. It takes about 15 minutes and a shelf of books.

## Before you start
1. Put this branch online (a Vercel preview is enough). Its build log should say `Cover fingerprints: ... made`. Preview builds need `VITE_API_BASE_URL`. Below it, the log lists the books photo search can't find and why: do not use those books in the test.
2. On your phone, open `/snap-test` on that website. Use Wi-Fi the first time: it downloads about 5 MB.

## Take the photos
If you can, use an Android phone and an iPhone, and note the iOS version (Settings, General, About). Take about 25 photos: 20 of books that are in the shop (at least 10 with a Khmer cover), and 5 of books that are not. Mix them:
- straight and at an angle
- good light, weak light, and a lamp shining on the cover
- in the hand, on a table, and in a shelf with other books
- a few volumes of the same series

For each photo:
1. Choose "This book is in the shop" or "This book is not in the shop".
2. Press "Take a photo".
3. Press the button that fits:

| Button | When |
|---|---|
| Right | The right book is shown as "your book", or is one of the choices |
| Wrong | Only wrong books are shown as "your book" or as choices |
| Not found | It says it couldn't find the cover, and the right book is not under "These look similar" |
| Right one is under similar | It says it couldn't find the cover, but the right book is under "These look similar" |

At the end press "Copy results" and send the text. It holds titles and scores, never your photos.

## Good enough to release
- Books in the shop: at least 16 of 20 are "Right".
- No wrong book is ever shown under "Is this your book?". In the copied results that is a line with `wrong` and `best`.
- Most answers take 3 seconds or less. (Similar covers may take a few seconds longer.)

If "Right one is under similar" is almost never pressed, first check the copied results: `off` or `timed out` means the vision model did not run on that phone, so the test says nothing about it. If it did run (`shown`), the vision model is not worth its 2.5 MB and should be removed.
