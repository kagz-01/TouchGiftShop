# TouchGift Payment Settlement, Fulfillment Lock & End-to-End Lifecycle Hardening

## Objectives
1. **Bank & Paystack Settlement Proof (`A1`, `A2`):**
   - Server-derived minimum payment validation in `app/api/payment/create-order/route.ts` and `paidAmount` check inside `lib/payment-settlement.ts` so underpaid charges cannot flip orders to `processing`.
   - Live Paystack verification & bank payout reporting API (`app/api/admin/settlements/route.ts`) querying Paystack `GET /transaction/verify/:ref`, `GET /balance`, and `GET /settlement`.
   - Strict fulfillment lock on `PATCH /api/admin/orders/[id]` and `POST /api/orders/[id]/dispatch` refusing to pack/dispatch `pending_payment` orders unless Paystack verifies `completed`.
2. **HCI Payment Confirmation & Guest Checkout Fixes (`A3`):**
   - True 3-state `PaymentSuccessCard` + `PaymentStatusPoller` (`pesapal_tracking_id` fix): Verifying spinner while `pending_payment`, green Receipt celebration only when confirmed, red Retry CTA if failed/cancelled, clearing `touchgift_cart` only after payment confirmation.
   - Allow guest buyers to book delivery slots in `app/api/delivery-slots/book/route.ts` so chosen time windows save cleanly onto `orders.delivery_time_window`.
3. **Full Admin Order Detail & Rider Lifecycle Visibility (`A3`):**
   - Upgrade `app/admin/orders/[id]/page.tsx` with Payment Verification Card (Paystack Verify button, Receipt #, Reference), Sender details, Anonymous / Do Not Call warnings, Engraving & Customization Photo preview, Pre-Dispatch Photo upload, and Tracking/Pin-Drop actions.
   - Upgrade `app/admin/orders/page.tsx` with Paystack Balance & Bank Settlement Batches drawer.
   - Upgrade `app/rider/RiderLocationClient.tsx` with `Do Not Call` alert, exact coordinate Google Maps link, and a `Confirm Gift Delivered` button (`POST /api/tracking/[orderId]/deliver`).

## Verification
- Purple Ban scan: `PURPLE_BAN_CLEAN`
- `npx tsc --noEmit`: exit `0`
- `npx next lint` across all touched payment, admin, checkout, and rider files: exit `0` (2 pre-existing `no-explicit-any` warnings in `lib/payment.ts:354` & `app/api/admin/orders/[id]/route.ts:94`)
- Clean production build (`rm -rf .next/cache && npm run build`): exit `0`
