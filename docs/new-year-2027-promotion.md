# New Year 2027 campaign

Merge and deploy the Laravel change before activating the campaign. Deploy the storefront change before the campaign starts.

In Admin → Coupons, schedule a public percentage coupon with code `NEWYEAR27`, value 10%, and the launch and end times you want. Leave the minimum subtotal unset. Choose a redemption cap if needed. Checkout checks for previous non-cancelled orders, including archived orders, before accepting this code.

In Admin → Promotions, schedule a promotion with the exact English title `New Year 2027`, the same launch and end times, and a shop link such as `/books`. Leave the automatic offer unset. Upload a 1200 × 640 px image to replace the built-in layout with a full-image popup. The copy action remains available when the coupon is active. The storefront uses its dedicated layout only for this title with the coupon returned by the API. The promotion is hidden if the coupon is unavailable or its discount does not match the artwork.

The popup loads covers for Atomic Habits and The 48 Laws of Power from the Bookly catalogue. Confirm both covers are present before launch. The popup uses title cards if a cover is missing or unavailable. Clear the campaign's browser dismissal state or use a fresh browser profile to preview the first visit again.

Confirm the first-visit delay, desktop and phone layout, copy button, Escape dismissal, and eligibility in a test checkout. Leave the campaign inactive until these checks pass on the deployment preview.
