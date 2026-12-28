# Simplified Chinese storefront localization

The `CH` (`简体中文` / `zh-CN`) option is now enabled for storefront shoppers in both development and production builds (`chinesePreviewEnabled = true` in `src/i18n/index.ts`).

## Completed storefront coverage

Customer-facing UI and help/policy copy across the storefront now have Simplified Chinese translations in `src/i18n/zh-CN.ts` and `src/pages/content/`:

- **Policy & help pages**: `/shipping`, `/returns-policy`, `/faq`, `/about`, `/contact`, `/privacy`, `/terms`, and `/404` (`NotFoundPage`).

- **Browsing & discovery**: Header, mobile navigation, announcement bar, home shelves, search, photo search, filters, catalogue, authors, series, series volumes, categories, publishers, book details, ratings, reviews, and reading lists.
- **Auth & verification**: Sign-in, registration, phone/Telegram sign-in, email verification, Facebook sign-up completion, forgot/reset password, and session/error messages.
- **Cart, offers & checkout**: Cart drawer and page, coupons, bundle/set/amount offers, reward coupons, store credits, delivery address and map pin, checkout review, cash on delivery, and Bakong KHQR.
- **Orders, tracking & returns**: Order confirmation, KHQR payment pending/expired/cancelled states, order list/search/filters, order details and delivery timeline, cancellation, and return requests/details.
- **Account & support**: Account overview, profile, security checklist, connected accounts, signed-in devices, data download, account deletion, saved addresses, wishlist & price drops, notifications, referrals, Telegram updates, newsletter controls, customer support, assistant UI chrome, and ebook library/reader.

## Standardized storefront terms

| English | Simplified Chinese | Notes |
|---|---|---|
| Cart | 购物车 | Consistent across header, drawer, and cart page |
| Add to cart | 加入购物车 | Primary add action |
| Checkout | 去结算 | Primary checkout CTA |
| Delivery address | 收货地址 | Checkout and account addresses |
| Cash on delivery | 货到付款 | COD payment option and confirmation |
| Coupon code | 优惠码 | Cart, rewards, and promotions |
| Copy code | 复制优惠码 | Promotions and reward coupons |
| View order | 查看订单 | General order detail link |
| Track this order | 查看配送进度 | Bookly's order timeline / delivery updates |
| Placed / Paid / Shipped / Delivered | 已下单 / 已付款 / 已发货 / 已送达 | Order timeline and status badges |
| Free delivery on $50+ | 满 50 美元免运费 | Matches backend `>=` threshold rule |

## Remaining English fallbacks & backend dependencies

The backend currently supports only `en` and `km`. In Chinese preview, the frontend keeps `zh-CN` in `localStorage` and sends `Accept-Language: en` via `apiLanguage()` so API requests and account language settings remain compatible.

1. **Long-form policy & help prose** (`src/i18n/en.ts` `content.*` and `/shipping`, `/returns-policy`, `/faq`, `/about`, `/contact`, `/privacy`, `/terms` body copy): Navigation chrome (`infoPages.*`) is localized, while policy body prose intentionally preserves the existing English fallback until legally reviewed Chinese policy text is authored.
2. **Account language persistence across devices**: `PATCH /api/v1/customer/profile` (or account preferences `locale` field) and `POST /api/v1/newsletter/subscribe` (`locale`) currently accept only `"en" | "km"`. Supporting `"zh-CN"` requires backend validation and email template support.
3. **Dynamic catalogue, campaign & offer records**: Book titles/descriptions, category/collection titles (`title_en`/`title_km`, `description_en`/`description_km` on `GET /api/v1/catalog/*`, `GET /api/v1/collections/*`), promotions (`title_en`/`title_km`, `body_en`/`body_km`, `cta_label_en`/`cta_label_km` on `GET /api/v1/promotions/*`), free gift names (`name_en`/`name_km`), and delivery estimates (`delivery_time_en`/`delivery_time_km`) currently have English and Khmer fields only. Shoppers in Chinese preview see the English record values as fallback.
4. **Server-generated messages & assistant replies**: Validation/business errors from `POST /api/v1/orders`, `POST /api/v1/cart/coupon`, `POST /api/v1/returns`, auth endpoints, and `POST /api/v1/assistant/ask` return English messages when `Accept-Language: en` is sent.
5. **Staff/admin portals & printable invoices**: `/admin/*`, `/staff/*`, and `/account/orders/:id/invoice` remain wrapped in `<EnglishOnly>` and intentionally stay in English.

## Wording flagged for native-speaker review

The copy in `src/i18n/zh-CN.ts` is a review draft and has **not** yet been approved by a native-speaking editor. In particular, please review:

- **Payment & cancellation phrasing**: KHQR 15-minute expiry notices, test-mode banner, and COD maximum-order limit wording (`checkoutPage.codOverLimit`, `pay.autoCancelNotice`, `pay.verifyingLead`).
- **Returns & store credit rules**: Return window phrasing, withdrawal dialog, and store credit vs. external refund labels (`returns.rulesNote`, `credit.restored`, `credit.externalRefund`).
- **Referral & account closure legalities**: 7-day hold / $10 minimum first order (`credit.referralLead`, `credit.referralRules`) and 30-day data erasure / `DELETE` confirmation (`closeAccount.lead`, `closeAccount.typeDelete`).
- **Telegram bot button references**: `signin.confirmPhoneLead` and `telegram.tapStart` / `tapShare` / `tapYes` keep the English Telegram button labels alongside Chinese explanations because the bot UI itself is currently English/Khmer.

## Review roadmap

1. Walk the translated storefront from search and catalogue through cart, checkout, KHQR instructions, order history, and returns at 320px, 1280px, and 1440px.
2. Have a native Simplified Chinese speaker review the glossary and customer copy above before public launch.
3. Decide whether Chinese needs backend `locale: "zh-CN"` persistence, Chinese email templates, or Chinese fields on promotions/collections.
4. Once copy and launch scope are approved, enable Chinese in normal builds and repeat the keyboard and browser checks with a release candidate.
