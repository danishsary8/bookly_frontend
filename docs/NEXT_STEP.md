# Next step

**Everything still to do, in order, is in `docs/ROADMAP.md`.**

## Current state (2026-12-29)
- **Merged on `main`**: Full V2 storefront & admin migration, trilingual English / Khmer / Simplified Chinese (`en`, `km`, `zh-CN`) storefront + policy pages + lazy-loaded locale bundles + Noto Sans SC / Noto Serif SC typography, Bakong KHQR payment flow, Ebook Canvas Reader (`/read/:bookId` & `/read/:bookId/preview`), Store Credit & Referrals, Support Inbox & AI Assistant, Storefront Notification Center, Bookly Snap Photo Search, Strict Delete & 30-day Trash, Staff Permissions & Sessions, Reports (including Profit & Inventory), and strict `/admin/*` vs `/staff/*` portal separation + printable Daily Sales & Settlement Register (`DailySalesPrintPage.tsx`).

## Owner's open steps
1. **Cloudflare R2 Private Bucket (Ebooks)**: Follow `DANISH_TODO.md` to configure `EBOOK_DISK=r2_private` on Render and smoke-test PDF upload + `/read/{bookId}`.
2. **Shop Contact & Custom Domain**: Update `src/content/shop.ts` (`contact.email`, `contact.telegram`) and `vercel.json` CSP `connect-src` once the custom domain is live.
3. **Human Native-Speaker Copy Spot-Check**: Have native Khmer (`src/i18n/km.ts`) and Simplified Chinese (`src/i18n/zh-CN.ts`, `/terms`, `/privacy`) readers do a final legal/marketing skim as desired.

## Quality & Verification Bar
Before every push or PR:
1. Backend: `php artisan test` + `vendor/bin/pint --test`
2. Frontend: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
