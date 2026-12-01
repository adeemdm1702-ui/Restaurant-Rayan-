# Restaurant Rayen — Security Specification & Invariants

## 1. Data Invariants
1. **Admin Authority**: Only the verified administrator (`adeemdm1702@gmail.com` with `email_verified == true`, or a UID explicitly stored in `/admins/{uid}`) may create, update, or delete dishes, publish/modify daily menus, list/read full customer orders, or update order statuses.
2. **Authoritative Pricing & Availability**: Every customer order created at `/orders/{orderId}` MUST reference a published `/dailyMenus/{menuDate}` document (`published == true`). Every ordered line item MUST exist in that day's menu with `available == true`, exact authoritative `name`, exact authoritative `unitPrice`, integer `quantity` in `[1..20]`, and `lineTotal == unitPrice * quantity`.
3. **Immutable Delivery Fee & Totals**: Every order MUST enforce `deliveryFee == 300`, `subtotal == sum(lineTotals)`, `total == subtotal + 300`, `paymentMethod == 'cash_on_delivery'`, `status == 'pending'`, and `municipality` strictly within the 12 Annaba municipalities allowlist.
4. **Strict PII Isolation**: `/orders/{orderId}` contains customer PII (`customerName`, `phone`, `address`, `notes`) and is strictly unreadable (`get` and `list` denied) to everyone except the verified admin.
5. **Atomic Zero-PII Tracking**: `/orderTracking/{trackingKey}` contains zero PII (no name, phone, or street address), forbids `list` for non-admins, and can only be created atomically alongside its corresponding `/orders/{orderId}` document via `existsAfter` / `getAfter`.
6. **Temporal Integrity & Anti-Poisoning**: Document IDs must match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces `.size()` limits, timestamps must match `request.time`, and shadow fields are blocked via `hasAll` + `hasOnly`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Price Tampering**: Customer submits order for `شخشوخة لحم` with `unitPrice: 100` instead of `1300`.
2. **Delivery Fee Tampering**: Customer submits order with `deliveryFee: 0` or `deliveryFee: 50`.
3. **Total Calculation Bypass**: Customer submits `subtotal: 1300`, `deliveryFee: 300`, `total: 500`.
4. **Unavailable Dish Order**: Customer submits order containing a dish with `available: false` or not present in today's published menu.
5. **Unpublished Menu Order**: Customer submits order against a `menuDate` where `published == false` or menu document does not exist.
6. **Invalid Municipality**: Customer submits `municipality: "الجزائر العاصمة"` (outside Annaba's 12 municipalities).
7. **Shadow Field Injection**: Customer includes ghost field `discount: 1000` or `isAdmin: true` in order payload.
8. **Order Status Spoofing on Create**: Customer submits `status: "delivered"` instead of `"pending"`.
9. **PII Harvesting (`orders` read/list)**: Unauthenticated or non-admin user attempts `get` or `list` on `/orders`.
10. **Tracking Enumeration (`orderTracking` list)**: Unauthenticated user attempts `list` on `/orderTracking`.
11. **Unverified Admin Email Spoof**: Signed-in user with `email: "adeemdm1702@gmail.com"` and `email_verified: false` attempts to modify `/dishes` or read `/orders`.
12. **Resource Exhaustion / ID Poisoning**: Attacker attempts to create an order with a 500-character document ID or 2000-character customer name or client-forged `createdAt` timestamp.
