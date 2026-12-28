# Simplified Chinese storefront preview

The CH option is enabled in Vite development and builds made explicitly with `npm run build -- --mode chinese-preview`. Run `npm run preview` to check that build locally. Normal production builds keep CH disabled, including for browsers with a saved `zh-CN` preference.

## Review roadmap

1. Walk the translated storefront from search and catalogue through cart, checkout, KHQR instructions, order history, and returns. Check 320px mobile and desktop for glyphs, line breaks, and actual actions.
2. Review the Chinese glossary and customer copy, with particular attention to payment deadlines, retry instructions, shipping, and returns. The draft needs native-speaker approval for public launch.
3. Catalogue search, account and wishlist, return requests, preorders, and the storefront footer have Chinese draft copy. Inventory remaining English UI strings, including secondary account security, support, legal, and newsletter surfaces. Review untranslated catalogue and campaign content with whoever owns those records.
4. Decide whether Chinese needs to follow the account across devices and whether server messages or campaign data need Chinese fields. The current API supports only English and Khmer. The preview stores Chinese in the browser and retains English fallback for API messages, emails, and records without Chinese content.
5. Once copy and launch scope are approved, enable Chinese in normal builds and repeat the keyboard and browser checks with a release candidate.

Currency, order state, coupon codes, and product data use the existing values. This preview translates customer-facing labels and formats supported dates, while missing translations fall back to English.
