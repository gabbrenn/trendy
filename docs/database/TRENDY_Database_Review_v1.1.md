# TRENDY Database Design Review (v1.1)

**Reviewed Baseline:** `docs/database/TRENDY_Database_Design_v2.2_Readable.docx` + v1.1 Correction Pass  
**Scope:** 59 entities, 115 foreign-key relationships across 10 logical domains  
**Architecture Context:** Single PostgreSQL database, single Prisma schema, NestJS modular monolith, single shared `User` identity  
**Status:** Corrected Baseline v1.1 — Ready for Final Sign-Off Before Prisma Implementation

---

## 1. Summary of v1.1 Corrections Applied

Compared to v1.0, the following structural and business-rule corrections are now incorporated into the v1.1 baseline:

1. **User Roles Simplified:**
   - Initial persisted roles on `User.role` are strictly: `CUSTOMER` (default), `INDEPENDENT_SELLER`, and `PLATFORM_ADMIN`.
   - `VISITOR` is an unauthenticated session/request state and is **not** a persisted account role.
   - `UserStaffRole` is **removed** from the initial database scope (entity count: 60 → 59).
   - An `INDEPENDENT_SELLER` (and `PLATFORM_ADMIN`) can shop using the same `User` account (`Cart`, `Wishlist`, `Order`, `SocialProfile`).
   - TRENDY's own store remains a `PLATFORM` `Seller` record managed by `PLATFORM_ADMIN`.
2. **Financial Design Completed:**
   - Added `currency String` to `SellerSettlement` and `Refund`.
   - Added `discountAmount Decimal @default(0)` to `OrderItem`.
   - Defined how `OrderItem` snapshots drive `SellerSettlement` calculations.
   - Preserved direct `SellerSettlement → SellerPayout` (`payoutId`) without `SellerPayoutItem`.
   - Documented post-payout refunds as negative adjustments carried forward into future `SellerSettlement`s.
3. **Product & Supplier Design Hardened:**
   - Denormalized `sellerId` onto `ProductVariant` to enforce native seller-scoped SKU uniqueness (`@@unique([sellerId, sku])`) and composite ownership validation for `SupplierProduct`.
   - Added `supplierSku String` snapshot to `SupplierOrderItem`.
   - Added `PARTIALLY_SHIPPED` and `DELIVERED` to `SupplierOrder.status`, and enforced `SUM(SupplierOrderItem.quantity) <= OrderItem.quantity`.
   - Preserved 1:N `SellerOrder → SupplierOrder` so one `SellerOrder` can use multiple suppliers.
4. **Returns & Refunds Clarified:**
   - Kept `Return` at `Order` level initially; seller and product scope are resolved via `ReturnItem → OrderItem`.
   - Defined partial refund representation via multiple `Refund` rows against `Payment` (`SUM(Refund.amount) <= Payment.amount`) with explicit `currency`.
5. **ERD Completeness:**
   - Every single one of the **115 foreign keys** in `TRENDY_Database_Entity_Inventory_v1.1.md` is now represented 1:1 as an explicit relationship line in `TRENDY_ERD_v1.1.mmd` (including `OrderItem ||--o{ SupplierOrderItem` and all split `Media` FKs).

---

## 2. Entity & Structural Review Table

| Entity | Issue / Requirement | Impact | Resolution / Recommendation in v1.1 | Priority |
|---|---|---|---|---|
| `User` / `UserStaffRole` | `UserStaffRole` introduced multi-role staff complexity beyond the 4 initial roles. | Extra table and RBAC complexity not needed in v1. | **Resolved:** Removed `UserStaffRole`. Added `User.role` enum (`CUSTOMER`, `INDEPENDENT_SELLER`, `PLATFORM_ADMIN`); `VISITOR` is unauthenticated state. | **High** |
| `SellerSettlement` | Missing `currency` field; `sellerOrderId` is `UNIQUE` (1:1) with direct `payoutId`. | Cannot enforce currency match with `SellerPayout`; post-payout refunds need a clear settlement path. | **Resolved:** Added `currency String` to `SellerSettlement`. Kept direct `payoutId` (no `SellerPayoutItem`). Post-payout refunds carry forward as negative `adjustmentAmount` on future settlements. | **High** |
| `OrderItem` | Missing `discountAmount` snapshot for coupon-discounted orders. | Ambiguous `SellerSettlement` gross/commission/net totals on multi-seller orders with coupons. | **Resolved:** Added `discountAmount Decimal @default(0)` to `OrderItem`. See Section 3.1 for calculation formula. | **High** |
| `ProductVariant` | `sku` required to be unique per seller, but `sellerId` was only on `Product`. | PostgreSQL/Prisma could not enforce `UNIQUE (sellerId, sku)` natively. | **Resolved:** Added `sellerId UUID, FK → Seller` to `ProductVariant` with `@@unique([sellerId, sku])` and composite FK `(productId, sellerId) → Product(id, sellerId)`. | **High** |
| `SupplierProduct` | Spec requires `SupplierProduct.sellerId` to match `ProductVariant` owner. | Cross-seller variant mapping risk. | **Resolved:** Enforce natively via composite FK `(productVariantId, sellerId) → ProductVariant(id, sellerId)`. | **High** |
| `SupplierOrder` / `SupplierOrderItem` | Lacked `PARTIALLY_SHIPPED`/`DELIVERED` statuses and `supplierSku` snapshot. | Partial supplier fulfillment and historical supplier SKU tracking were incomplete. | **Resolved:** Added `PARTIALLY_SHIPPED` and `DELIVERED` to `SupplierOrder.status`, added `supplierSku String` to `SupplierOrderItem`, and enforced `SUM(SupplierOrderItem.quantity) <= OrderItem.quantity`. | **High** |
| `Refund` | Lacked `currency` and clear partial-refund rules. | Refund currency and multi-refund aggregation per `Payment` were implicit. | **Resolved:** Added `currency String` to `Refund`; partial refunds create multiple `Refund` rows bounded by `SUM(Refund.amount) <= Payment.amount`. | **High** |
| `User` (Deletion) | Financial/seller/moderation FKs are non-nullable (`Seller.ownerUserId`, `Media.uploadedBy`). | Hard-deleting a `User` would fail or destroy accounting history. | **Recommendation:** Soft-delete + PII anonymization (`deletedAt`, scrub PII, revoke sessions, deactivate `SocialProfile`) with `ON DELETE RESTRICT` on financial/ownership FKs. | **High** |
| `Payment` / `PaymentEvent` | `Payment` lacked outbound `idempotencyKey` and unique `(provider, providerReference)`. | Client retries could create duplicate `Payment` rows. | **Recommendation:** Add `idempotencyKey String? @unique` on `Payment` and partial unique index on `(provider, providerReference) WHERE provider_reference IS NOT NULL`. | **High** |
| `Category` | `Category.slug` was not marked `unique`. | Duplicate slugs break `/category/:slug` routing. | **Resolved:** Marked `Category.slug` as `@unique`. | **Medium** |
| `Cart` / `CartItem` | Missing `userId XOR guestTokenHash` check and `CartItem` uniqueness. | Cart could bind both user and guest, or duplicate variant rows. | **Recommendation:** Add `CHECK ((user_id IS NOT NULL) <> (guest_token_hash IS NOT NULL))` on `Cart` and `@@unique([cartId, productVariantId])` on `CartItem`. | **Medium** |
| `Order` | `deliveryZoneId` and `pickupPointId` lacked a `CHECK` tied to `deliveryMethod`. | Invalid combinations (e.g., `HOME_DELIVERY` with `pickupPointId`). | **Recommendation:** Add DB `CHECK` enforcing `HOME_DELIVERY ↔ deliveryZoneId` and `PICKUP ↔ pickupPointId`. | **Medium** |
| `Connection` / `ProfileLike` / `Block` | Missing self-interaction `CHECK`s and pair uniqueness. | Self-likes/blocks or bidirectional duplicate `Connection`s. | **Recommendation:** Add `CHECK` self-guards, `UNIQUE` on `ProfileLike` & `Block`, and partial functional index on `Connection(LEAST, GREATEST) WHERE status IN ('PENDING', 'ACCEPTED')`. | **Medium** |
| `Match` / `Conversation` | Normalized pair (`userOneId`, `userTwoId`) lacked DB `CHECK`. | Duplicate `(A, B)` and `(B, A)` rows. | **Recommendation:** Enforce `CHECK (user_one_id < user_two_id)` and `@@unique([userOneId, userTwoId])`. | **Medium** |
| `Report` | "Exactly one target" rule not enforced at DB level. | Reports with 0 or 2+ targets. | **Recommendation:** Add `CHECK (((reported_user_id IS NOT NULL)::int + (post_id IS NOT NULL)::int + (message_id IS NOT NULL)::int) = 1)`. | **Medium** |
| `Coupon` / `CouponRedemption` | `Coupon.currency` nullable for `FIXED_AMOUNT`; `CouponRedemption.orderId` uniqueness needed. | Invalid fixed-amount coupons or double-redemption on one order. | **Recommendation:** Add `CHECK (discount_type <> 'FIXED_AMOUNT' OR currency IS NOT NULL)` on `Coupon` and `@unique` on `CouponRedemption.orderId`. | **Medium** |

---

## 3. Financial, Supplier & Integrity Specifications

### 3.1 `OrderItem` Snapshots & `SellerSettlement` Calculation
At checkout, each `OrderItem` freezes:
- `unitPrice`: customer unit price at purchase time.
- `quantity`: units purchased.
- `discountAmount`: coupon discount allocated to this line item (default `0`).
- `commissionRate`: seller's applicable commission rate at purchase time.
- `commissionAmount` & `sellerAmount`: snapshotted per line item (where `grossLine = unitPrice * quantity`, and `commissionAmount + sellerAmount` reconcile against `grossLine` / `discountAmount` per the platform's coupon-absorption rule).

When a `SellerOrder` becomes eligible for settlement, `SellerSettlement` aggregates from its `OrderItem`s:
- `grossAmount = SUM(OrderItem.unitPrice * OrderItem.quantity)` (or net of item discounts, per coupon policy).
- `commissionAmount = SUM(OrderItem.commissionAmount)`.
- `adjustmentAmount`: sum of pre-payout refund adjustments **plus** any carried-forward negative adjustments from prior post-payout refunds for that `Seller`.
- `netAmount = grossAmount - commissionAmount + adjustmentAmount` (with `adjustmentAmount <= 0` for deductions).
- `currency`: matches `Order.currency` and `SellerPayout.currency`.
- `payoutId`: nullable FK directly to `SellerPayout` (no `SellerPayoutItem` table).

### 3.2 Partial Supplier Fulfillment
- One `SellerOrder` can spawn **multiple `SupplierOrder`s** (e.g., items sourced from different `Supplier`s).
- `SupplierOrder.status` supports `PENDING`, `SUBMITTED`, `CONFIRMED`, `PARTIALLY_SHIPPED`, `SHIPPED`, `DELIVERED`, `FAILED`, `CANCELLED`.
- `SupplierOrderItem` snapshots `supplierSku` and `unitCost` at order submission time.
- Across all non-cancelled/non-failed `SupplierOrderItem`s for a given `OrderItem`, `SUM(SupplierOrderItem.quantity) <= OrderItem.quantity`.
- Physical delivery to the customer (whether `SELLER_STOCK` or `SUPPLIER`) is tracked uniformly via `Shipment` and `ShipmentItem`.

### 3.3 Order-Level `Return` & Partial `Refund`
- `Return` remains at the `Order` level (`orderId`).
- Each `ReturnItem` references `OrderItem` (`orderItemId`), which directly identifies the `Seller` (`OrderItem.sellerId`), `SellerOrder` (`OrderItem.sellerOrderId`), and `ProductVariant`.
- `ReturnItem.quantity` cannot exceed `OrderItem.quantity - alreadyReturnedQuantity`.
- Partial refunds are represented by creating one or more `Refund` records against `Payment` (`paymentId`), with explicit `currency`, optional `returnId` (for return-driven refunds) or `orderItemId` (for item-level goodwill/cancellation refunds), and invariant `SUM(Refund.amount) <= Payment.amount`.

### 3.4 Required PostgreSQL Integrity Constraints (SQL Migration Layer)
Because Prisma schema syntax does not natively express `CHECK` constraints or functional/partial unique indexes, the following must be added in the initial SQL migration:

1. **Cart ownership:** `CHECK ((user_id IS NOT NULL) <> (guest_token_hash IS NOT NULL))` + partial unique index `UNIQUE (user_id) WHERE status = 'ACTIVE'`.
2. **Unique cart items:** `UNIQUE (cart_id, product_variant_id)` on `CartItem`.
3. **Unique likes & blocks:** `UNIQUE (post_id, user_id)` on `PostLike`; `UNIQUE (sender_id, receiver_id)` on `ProfileLike`; `UNIQUE (blocker_id, blocked_id)` on `Block`.
4. **Self-interaction prevention:** `CHECK (sender_id <> receiver_id)` on `ProfileLike`; `CHECK (blocker_id <> blocked_id)` on `Block`; `CHECK (requester_id <> recipient_id)` on `Connection`.
5. **Normalized social pairs:**
   - `Connection`: partial functional index `UNIQUE (LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id)) WHERE status IN ('PENDING', 'ACCEPTED')`.
   - `Match` & `Conversation`: `CHECK (user_one_id < user_two_id)` + `UNIQUE (user_one_id, user_two_id)`.
6. **Single target per `Report`:** `CHECK (((reported_user_id IS NOT NULL)::int + (post_id IS NOT NULL)::int + (message_id IS NOT NULL)::int) = 1)`.
7. **Coupon redemption uniqueness & currency:** `UNIQUE (order_id)` on `CouponRedemption`; `CHECK (discount_type <> 'FIXED_AMOUNT' OR currency IS NOT NULL)` on `Coupon`.
8. **Delivery method & location consistency on `Order`:** `CHECK ((delivery_method = 'HOME_DELIVERY' AND delivery_zone_id IS NOT NULL AND pickup_point_id IS NULL) OR (delivery_method = 'PICKUP' AND pickup_point_id IS NOT NULL AND delivery_zone_id IS NULL))`.

---

## 4. Remaining Ambiguities (To Confirm Before Prisma Implementation)

1. **Coupon Discount Absorption:** When a coupon is applied to a multi-seller order, does the platform absorb the discount (seller still earns commission-adjusted full price), or is `OrderItem.discountAmount` deducted from `sellerAmount` / prorated between platform and seller?
2. **Order/Payment Partial Refund Status:** Should `PARTIALLY_REFUNDED` be added to `Order.status` and `Payment.status` enums, or should partial refund state be derived from `Refund` totals?
3. **Guest Coupon `perUserLimit`:** For guest checkouts (`userId IS NULL`), should `perUserLimit` be skipped or matched against `guestEmail` / `guestPhone`?
