# Dropshipping (frontend summary)

The full plan is in the backend repo: `bookly_backend_v2/docs/DROPSHIP_PLAN.md`. Status: plan only, waiting for the owner's "confirm".

## How the frontend tells the two shops apart

- The frontend has **no dropship setting of its own**. It reads `dropship` from `GET /api/v1/shop/features`, as it already does for `referrals`.
- The current Vercel project points `VITE_API_BASE_URL` to the current API, which answers `dropship: false`, so nothing changes.
- A new Vercel project points `VITE_API_BASE_URL` to the new dropship API, which answers `dropship: true`, so the dropship pages and labels appear.
- Rule: every dropship screen, menu item or label renders only when `features.dropship === true`. With `false`, the app must look and behave exactly as today, and the browser check after each phase proves it.
