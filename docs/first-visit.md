# First visit on Bookly

The Vite production build keeps the same SPA, React routes, TanStack Query keys, Axios interceptors and Laravel API. Review the changes in this order.

1. **Public snapshot.** The existing Vercel prebuild in `scripts/generate-home-books.mjs` limits each book to ID, title and cover URL. When the file exists, `firstVisitTags` in `scripts/first-visit.ts` advertises it to `public/first-visit.js`. On a direct visit to / the helper preloads it as an anonymous fetch, matching the existing HomePage fetch so React can reuse the response. If generation fails the normal live fallback remains in control.
2. **Route discovery.** The Vite plugin in `vite.config.ts` resolves the homepage chunk and static imports from the final build graph. The helper requests those modules while the application downloads. It skips entry dependencies and dynamic imports. React still decides when to run them. The shared HTML adds one small async same-origin script on all routes. The script exits immediately off the homepage.
3. **API connection.** The build preconnects to the configured public HTTPS API origin. This starts connection setup without sending a catalogue request, credentials or language headers. Relative URLs need no extra connection.

## Evidence and rollout

Five alternating fresh Chromium contexts per build, 390 × 844, 80 ms simulated latency, 10 Mbps download, local Vite previews and local Laravel with identical demo snapshots. Median milliseconds from navigation, rounded.

| Observation | Before | After |
| --- | ---: | ---: |
| Snapshot request start | 1096 | 194 |
| HomePage module request start | 642 | 197 |
| First best-selling request start | 1097 | 1032 |
| TTFB | 7 | 7 |
| FCP | 460 | 472 |
| LCP | 1140 | 1104 |

The large changes concern discovery time. The small paint differences need field validation. Local HTTP does not exercise production DNS, TLS, edge caching or origin sleep. An experiment lowering helper and module priorities delayed median LCP and was discarded.

Before broad rollout, compare identical production previews with an empty cache at the same location. Check the Network panel for one HomePage chunk, one snapshot when available and no homepage preloads on /login. Confirm the existing splash dismissal, sign-in, cart, language change and live prices. Compare mobile p75 FCP, LCP and TTFB for the same routes and network mix. Revert this commit if paint or interactivity regresses.

## Infrastructure checks outside this change

- Inspect Content-Encoding, Age and Vercel cache headers on deployed HTML, JSON and hashed assets. Vercel already serves fingerprinted assets with a year of immutable caching. Keep unversioned HTML and snapshots revalidatable across deployments. Do not share authenticated or language-dependent API responses.
- Compare the first public catalogue response after idle with warm requests. If idle wakeup dominates, evaluate an always-on web instance before tuning the database. The container already enables OPcache and caches Laravel configuration, events and routes.
- Measure database connection wait and query counts before changing PostgreSQL pooling. Book::scopeForCards already eager-loads authors, active variants and offer relations. No database or API changes are required for this release.
