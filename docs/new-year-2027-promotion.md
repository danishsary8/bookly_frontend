# Schedule the New Year 2027 coupon banner

Deploy the backend and its database migration before the frontend.

1. In **Admin → Coupons**, create or edit the public percentage coupon `NEWYEAR27` and set its value to 10%. Set its schedule and enable it. Checkout enforces first-order eligibility for this code.
2. In **Admin → Promotions**, create or edit the promotion. Choose **Coupon** under **Promotion type**, then select `NEWYEAR27` under **Coupon to announce**.
3. Upload your banner under **Picture**. A 1200 × 640 px image fits the popup proportions. Set **Button opens** to the shop page you want, such as `/books`. Match the coupon and promotion schedules.
4. Save and enable the promotion when ready. In a fresh browser session, check the banner appears after the splash and **Copy code** copies the exact coupon. At checkout, verify the discount with an eligible account.

For another event, choose **Announcement** or **Automatic offer**. Those types display the artwork without a copy button. Disable the promotion to remove the popup early. Disable the coupon separately to stop checkout redemption.
