# TRENDY Database Design Review (v1.0)

**Reviewed Baseline:** `docs/database/TRENDY_Database_Design_v2.2_Readable.docx`  
**Scope:** 60 entities, 116 foreign-key relationships across 10 logical domains  
**Architecture Context:** Single PostgreSQL database, single Prisma schema, NestJS modular monolith, single shared `User` identity  
**Status:** Review Complete — Pending Approval Before Prisma Schema Implementation

---

## 1. Executive Summary

The v2.2 database baseline is well-structured for a modular monolith marketplace + social platform. Key architectural strengths include:
- **Unified Seller Model:** Representing TRENDY as a `PLATFORM` `Seller` and third-party merchants as `INDEPENDENT` `Seller`s keeps catalogue, order-splitting, and settlement flows uniform.
- **Multi-Seller Order Splitting:** `Order` → `SellerOrder` → `OrderItem` cleanly supports mixed-seller checkouts while preserving item-level commercial snapshots.
- **Explicit Scope Discipline:** Deferring `SellerMember`, `InventoryLocation`, `StockReservation`, `SellerPayoutItem`, `ConversationMember`, custom RBAC, and multi-supplier `OrderItem` allocation avoids premature complexity.

However, the review identified **20 concrete structural, financial, referential-integrity, and constraint issues** that should be resolved or clarified before generating Prisma models and migrations.

---

## 2. Detailed Findings & Recommendations

| Entity | Issue | Impact | Recommendation | Priority |
|---|---|---|---|---|
| `SellerSettlement` | Missing `currency` field, while `SellerPayout`, `Order`, `SupplierOrder`, `SupplierProduct`, and `Coupon` all define `currency`. | Grouping settlements into a `SellerPayout` cannot enforce currency consistency at the settlement level. | Add `currency String` (matching `Order.currency`) to `SellerSettlement` and validate `settlement.currency === payout.currency`. | **High** |
| `SellerSettlement` | `sellerOrderId` is `UNIQUE` (1:1) and `payoutId` is a direct FK (`SellerPayoutItem` removed). | (1) Post-payout refunds/chargebacks cannot create a second adjustment settlement for the same `SellerOrder`. (2) If a `SellerPayout` fails and settlements are retried, clearing/overwriting `payoutId` loses failed payout history. | Keep direct `payoutId` for v1 simplicity, but define whether post-payout adjustments carry forward as negative `adjustmentAmount` on the seller's *next* settlement or require removing `UNIQUE` on `sellerOrderId`. | **High** |
| `OrderItem` | Missing `discountAmount` (coupon allocation) and `lineTotal` snapshot fields. `Order.discountTotal` exists only at the order header level. | For multi-seller orders with a coupon, `SellerSettlement.grossAmount`, `commissionAmount`, and `netAmount` are ambiguous (unclear whether platform or seller absorbs the discount). | Add `discountAmount Decimal @default(0)` (and optionally `lineTotal Decimal`) to `OrderItem`, and document the coupon-allocation rule across sellers. | **High** |
| `ProductVariant` | Spec states *"SKU should be unique within the seller"*, but `ProductVariant` has no `sellerId` column (`sellerId` is on `Product`). | PostgreSQL/Prisma cannot enforce `UNIQUE (sellerId, sku)` on `ProductVariant` without `sellerId` on the table. | Either denormalize `sellerId` onto `ProductVariant` (enabling `@@unique([sellerId, sku])` and composite FK `(id, sellerId)`), or enforce seller-scoped SKU uniqueness in application logic/DB trigger. | **High** |
| `SupplierOrder` / `SupplierOrderItem` | `SupplierOrder.status` lacks `PARTIALLY_SHIPPED` and `DELIVERED`. `SupplierOrderItem` lacks `supplierSku` snapshot and shipped/cancelled quantity tracking. | Partial supplier fulfillment cannot be tracked on `SupplierOrder` itself, and if `SupplierProduct.supplierSku` changes later, historical supplier orders lose the original SKU. | Add `PARTIALLY_SHIPPED` and `DELIVERED` to `SupplierOrder.status`, add `supplierSku String` snapshot to `SupplierOrderItem`, and enforce `SUM(SupplierOrderItem.quantity) <= OrderItem.quantity`. | **High** |
| `Return` / `Refund` | `Return` links to `Order` (not `SellerOrder`), and `Refund` has no `currency`, no `orderId`, and no mutual-exclusivity rule between `orderItemId` and `returnId`. | In a multi-seller order, a return involving two sellers cannot be tracked or approved independently per seller. `Refund` also lacks a clear link when refunding a multi-item `Return` vs. a single `OrderItem`. | Add optional `sellerOrderId` on `Return` (or derive seller scope via `ReturnItem → OrderItem`), add `currency` to `Refund`, and document when `returnId` vs. `orderItemId` is populated. | **High** |
| `User` (Deletion) | `User` has `deletionRequestedAt` and `deletedAt`, but `Seller.ownerUserId`, `Media.uploadedBy`, `Post.userId`, etc. are non-nullable FKs. | Hard-deleting a `User` would either fail on FK constraints or cascade-delete `Seller`, `OrderItem`, and financial/payout records, violating accounting retention. | Enforce **soft-delete + PII anonymization** (`deletedAt`, scrub email/phone/name/passwordHash, revoke sessions, deactivate `SocialProfile`). Use `ON DELETE RESTRICT` on ownership/financial FKs. | **High** |
| `Payment` / `PaymentEvent` | `Payment.providerReference` is not unique, and `Payment` has no `idempotencyKey` for outbound initiation requests. | Duplicate webhook deliveries are guarded by `PaymentEvent(provider, providerEventId)`, but client retries/double-clicks can create duplicate `Payment` rows or two `Payment`s claiming the same `providerReference`. | Add a partial unique index on `Payment(provider, providerReference) WHERE provider_reference IS NOT NULL`, and add `idempotencyKey String? @unique` on `Payment`. | **High** |
| `Category` | `Category.slug` is not marked `unique` (unlike `Seller.storeSlug` and `Product(sellerId, slug)`). | Duplicate category slugs break `/category/:slug` routing. | Add `@unique` to `Category.slug`. | **Medium** |
| `Cart` / `CartItem` | `Cart` lacks a DB `CHECK` ensuring `userId XOR guestTokenHash`; `CartItem` lacks `UNIQUE (cartId, productVariantId)`. | A cart could accidentally bind both `userId` and `guestTokenHash`, or duplicate variant rows could appear in one cart. | Add `CHECK ((user_id IS NOT NULL) <> (guest_token_hash IS NOT NULL))` on `Cart`, partial unique index on active user carts, and `@@unique([cartId, productVariantId])` on `CartItem`. | **Medium** |
| `Order` | `deliveryZoneId` and `pickupPointId` are both nullable with no `CHECK` tying them to `deliveryMethod`. | An order could have `HOME_DELIVERY` with a `pickupPointId` (or neither set). | Add DB `CHECK` constraint enforcing `HOME_DELIVERY → deliveryZoneId IS NOT NULL AND pickupPointId IS NULL`, and vice versa for `PICKUP`. | **Medium** |
| `Order` / `Payment` | `Order.status` has `REFUNDED` but no `PARTIALLY_REFUNDED`; `Payment.status` has no `REFUNDED` / `PARTIALLY_REFUNDED`. | Item-level partial refunds leave `Order.status` and `Payment.status` inaccurate. | Add `PARTIALLY_REFUNDED` to `Order.status` (and optionally `REFUNDED`/`PARTIALLY_REFUNDED` to `Payment.status`), or document that refund state is derived from `Refund` totals. | **Medium** |
| `Shipment` / `DeliveryAttempt` | Proof-of-delivery media exists on both `Shipment.proofOfDeliveryMediaId` and `DeliveryAttempt.proofMediaId`; `DeliveryAttempt` has no `attemptNumber`. | Both fields can diverge if updated independently; max-attempt rules require counting rows by timestamp. | Document `Shipment.proofOfDeliveryMediaId` as the canonical/latest POD synced from the `SUCCESSFUL` `DeliveryAttempt`, and consider adding `attemptNumber Int` on `DeliveryAttempt`. | **Medium** |
| `Connection` / `ProfileLike` / `Block` | `ProfileLike` and `Block` lack explicit `UNIQUE` constraints and self-target `CHECK`s; `Connection` bidirectional uniqueness requires a functional index. | Duplicate likes/blocks or `(A→B)` + `(B→A)` duplicate connections can occur under concurrency. | Add `UNIQUE (senderId, receiverId)` + `CHECK (senderId <> receiverId)` on `ProfileLike`, same on `Block`, and a partial functional unique index on `Connection(LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id)) WHERE status IN ('PENDING', 'ACCEPTED')`. | **Medium** |
| `Match` / `Conversation` | Spec requires normalized user pairs (`userOneId`, `userTwoId`), but no DB `CHECK` is specified. | Application bugs could insert `(B, A)` alongside `(A, B)`, creating duplicate matches or conversations. | Enforce `CHECK (user_one_id < user_two_id)` and `@@unique([userOneId, userTwoId])` on both `Match` and `Conversation`. | **Medium** |
| `Report` | Spec states *"Exactly one report target should be supplied"*, but `reportedUserId`, `postId`, `messageId` are all nullable. | A report could be saved with 0 targets or multiple targets. | Add DB `CHECK (((reported_user_id IS NOT NULL)::int + (post_id IS NOT NULL)::int + (message_id IS NOT NULL)::int) = 1)`. | **Medium** |
| `Coupon` / `CouponRedemption` | `Coupon.currency` is nullable even when `discountType = FIXED_AMOUNT`; `CouponRedemption.orderId` is not explicitly marked `unique` in the field table. | Fixed-amount coupons without a currency are invalid; duplicate redemptions on one order could occur without `UNIQUE (orderId)`. | Add `CHECK (discount_type <> 'FIXED_AMOUNT' OR currency IS NOT NULL)` on `Coupon`, and `@unique` on `CouponRedemption.orderId`. | **Medium** |
| `Media` | `Media` has 12 incoming FK references across public, member, and restricted contexts, with only a coarse `visibility` enum (`PUBLIC`, `PRIVATE`, `RESTRICTED`). | A `PRIVATE` message attachment or `RESTRICTED` POD photo cannot be authorized solely by `Media.visibility` without knowing the owning resource. | Enforce authorization through parent-entity ownership checks (or add `contextType` metadata) in the Media service; never serve `PRIVATE`/`RESTRICTED` media by raw ID alone. | **Medium** |
| `SupplierProduct` | Spec states *"sellerId must match the owner of productVariantId"*, which is not enforced by simple FKs. | A seller could link a `SupplierProduct` to another seller's `ProductVariant`. | Enforce in service layer on write, or via composite FK `(productVariantId, sellerId)` if `sellerId` is added to `ProductVariant`. | **Low** |
| Global Data Types | `Decimal` precision/scale, `String` max lengths, and `onDelete` behaviors are not yet specified. | Prisma defaults `Decimal` to `(65, 30)` and leaves `onDelete` to defaults if unspecified. | Standardize `Decimal(12, 2)` for money, `Decimal(5, 4)` for `commissionRate`, explicit `@db.VarChar(...)` where appropriate, and explicit `onDelete` (`Restrict` for financial/catalog history, `Cascade` for child items like `CartItem`). | **Low** |

---

## 3. Analysis of Known Design Considerations

### 3.1 `SellerSettlement` and `SellerPayout` Relationships
- **Current Design:** `SellerSettlement` has `sellerOrderId` (`UNIQUE`, 1:1 with `SellerOrder`) and `payoutId` (`FK -> SellerPayout`, nullable). `SellerPayoutItem` is intentionally omitted.
- **Tradeoffs:**
  - *Pros:* Very simple v1 model; each settlement belongs to at most one payout, avoiding a join table.
  - *Cons:* Cannot represent partial payouts of a single settlement, loses audit history if a `SellerPayout` fails and `payoutId` is reassigned to a retry payout, and `UNIQUE (sellerOrderId)` prevents creating a second settlement row for post-payout refunds/adjustments. Also, `SellerSettlement` is missing `currency`.
- **Recommendation:** Keep the direct `payoutId` FK for v1, **add `currency String` to `SellerSettlement`**, enforce `settlement.sellerId === payout.sellerId` and `settlement.currency === payout.currency`, and decide how post-payout refunds are settled (either carried forward as a negative `adjustmentAmount` on the seller's next open settlement, or by removing `@unique` on `sellerOrderId`).

### 3.2 `SupplierOrder` and `SellerOrder` Relationships
- **Current Design:** `SupplierOrder` references `sellerOrderId` (1:N) and `supplierId` (N:1). `SupplierOrderItem` references `supplierOrderId`, `orderItemId`, and `supplierProductId`.
- **Tradeoffs:**
  - *Pros:* Cleanly separates marketplace suborders (`SellerOrder`) from external dropshipping requests (`SupplierOrder`), allowing one `SellerOrder` to split across multiple `Supplier`s.
  - *Cons:* `SupplierOrder` does not carry `sellerId` directly (must join `SellerOrder`), and `SupplierOrderItem` does not snapshot `supplierSku`.
- **Recommendation:** Keep the 1:N `SellerOrder -> SupplierOrder` structure; add `supplierSku` snapshot to `SupplierOrderItem` and validate that `SupplierOrder.sellerOrder.sellerId === SupplierProduct.sellerId`.

### 3.3 `OrderItem` Financial Snapshots
- **Current Design:** `OrderItem` snapshots `productName`, `variantName`, `sku`, `quantity`, `unitPrice`, `commissionRate`, `commissionAmount`, and `sellerAmount`.
- **Tradeoffs:**
  - *Pros:* Protects historical accounting from later product price, name, or seller commission-rate edits.
  - *Cons:* Lacks `discountAmount` (order-level coupon share) and `lineTotal`. In multi-seller orders with coupons, calculating `SellerSettlement` amounts is ambiguous.
- **Recommendation:** Add `discountAmount Decimal @default(0)` (and `lineTotal Decimal`) to `OrderItem`, and define whether discounts reduce `sellerAmount`, platform `commissionAmount`, or are prorated.

### 3.4 Partial Supplier Fulfillment
- **Current Design:** `SupplierOrder.status` has `PENDING, SUBMITTED, CONFIRMED, SHIPPED, FAILED, CANCELLED`. `SupplierOrderItem` has `quantity` and `unitCost`. Physical delivery is tracked by `Shipment` / `ShipmentItem`.
- **Tradeoffs:**
  - *Pros:* Avoids a separate `SupplierShipment` table in v1.
  - *Cons:* `SupplierOrder.status` cannot express `PARTIALLY_SHIPPED` or `DELIVERED`, and nothing in the schema prevents `SUM(SupplierOrderItem.quantity) > OrderItem.quantity`.
- **Recommendation:** Add `PARTIALLY_SHIPPED` and `DELIVERED` to `SupplierOrder.status`, enforce `SUM(SupplierOrderItem.quantity) <= OrderItem.quantity` in transactions, and use `Shipment` / `ShipmentItem` as the unified physical tracking layer for both `SELLER_STOCK` and `SUPPLIER` items.

### 3.5 `DeliveryAttempt` and Proof-of-Delivery Records
- **Current Design:** Both `Shipment.proofOfDeliveryMediaId` and `DeliveryAttempt.proofMediaId` reference `Media` (`RESTRICTED`).
- **Tradeoffs:**
  - *Pros:* `Shipment` gives O(1) access to the final POD without joining `DeliveryAttempt`s; `DeliveryAttempt` preserves per-attempt evidence (e.g., failed delivery photo).
  - *Cons:* Risk of divergence between `Shipment.proofOfDeliveryMediaId` and the successful `DeliveryAttempt.proofMediaId`.
- **Recommendation:** Keep both, but enforce in the delivery service that completing a `SUCCESSFUL` `DeliveryAttempt` atomically sets `Shipment.proofOfDeliveryMediaId` and `Shipment.status = DELIVERED`. Consider adding `attemptNumber Int` on `DeliveryAttempt`.

### 3.6 `Return` and `Refund` Relationships
- **Current Design:** `Return` links to `Order`; `ReturnItem` links to `Return` and `OrderItem`; `Refund` links to `Payment`, `OrderItem?`, and `Return?`.
- **Tradeoffs:**
  - *Pros:* Supports both return-driven refunds and goodwill/cancellation refunds without a return.
  - *Cons:* `Return` at `Order` level doesn't isolate multi-seller returns; `Refund` lacks `currency` and cannot cleanly link to *multiple* `ReturnItem`s if a partial return is refunded in one transaction (unless `returnId` is used for the whole return).
- **Recommendation:** Add `currency` to `Refund`, add optional `sellerOrderId` to `Return` (or scope seller views via `ReturnItem -> OrderItem.sellerId`), and enforce `ReturnItem` quantity <= remaining returnable quantity.

### 3.7 User Deletion and Financial Record Retention
- **Current Design:** `User` has `deletionRequestedAt` and `deletedAt`. `Order.userId`, `Return.userId`, and `CouponRedemption.userId` are nullable, while `Seller.ownerUserId`, `Media.uploadedBy`, `Post.userId`, etc. are required.
- **Tradeoffs:**
  - *Pros:* Clearly anticipates soft-deletion/anonymization.
  - *Cons:* Without explicit `ON DELETE RESTRICT` rules, accidental hard deletes could fail or destroy financial/audit history.
- **Recommendation:** Never hard-delete `User` rows that have financial, seller, or moderation records. Implement an anonymization workflow (scrub PII, revoke `Session`s, set `accountStatus = DEACTIVATED`, set `deletedAt = now()`, disable `SocialProfile`) and use `ON DELETE RESTRICT` on `Seller`, `OrderItem`, `Payment`, `SellerSettlement`, and `SellerPayout`.

### 3.8 Seller Staff Management Being Postponed (`SellerMember`)
- **Current Design:** `Seller.ownerUserId` links a single `User` to a `Seller`. All marketplace entities (`Product`, `SellerOrder`, `SellerSettlement`, `SellerPayoutAccount`) reference `sellerId`, not `ownerUserId`.
- **Tradeoffs:**
  - *Pros:* Keeps v1 simple while ensuring zero schema migration pain when `SellerMember` is introduced later—only the authorization guard needs to expand from `seller.ownerUserId === user.id` to `SellerMember` lookup.
  - *Cons:* An independent seller cannot delegate store management to another login in v1.
- **Recommendation:** Keep `SellerMember` postponed as planned; ensure all NestJS services authorize via `sellerId` ownership helpers rather than assuming 1:1 `userId === sellerId`.

### 3.9 `Payment` and `PaymentEvent` Idempotency
- **Current Design:** `PaymentEvent` has `UNIQUE (provider, providerEventId)` and nullable `paymentId`.
- **Tradeoffs:**
  - *Pros:* Protects webhook processing from duplicate provider callbacks and allows logging unmatched callbacks.
  - *Cons:* `Payment` itself lacks `idempotencyKey` for outbound initiation, and `Payment.providerReference` is not uniquely indexed.
- **Recommendation:** Add `idempotencyKey String? @unique` on `Payment`, add a partial unique index on `(provider, providerReference) WHERE provider_reference IS NOT NULL`, and guard `Order` payment completion inside a serializable/locked DB transaction so two `Payment` attempts cannot both mark an `Order` paid.

---

## 4. Recommended Indexing Baseline (For Prisma Phase)

Beyond primary keys and unique constraints, add indexes on:
- **Identity:** `Session(userId)`, `AuthToken(userId, purpose)`, `CustomerAddress(userId)`, `AgeVerification(userId, status)`
- **Marketplace & Catalogue:** `Product(sellerId, status)`, `Product(categoryId, status)`, `ProductVariant(productId)`, `SupplierProduct(sellerId, supplierId)`
- **Orders & Payments:** `Order(userId, createdAt)`, `Order(status, createdAt)`, `SellerOrder(sellerId, status)`, `OrderItem(sellerOrderId)`, `OrderItem(orderId)`, `Payment(orderId, status)`, `SellerSettlement(sellerId, status)`, `SellerPayout(sellerId, status)`
- **Delivery:** `Shipment(sellerOrderId, status)`, `Shipment(assignedDeliveryStaffId, status)`, `DeliveryAttempt(shipmentId)`
- **TRENDY Connect & Safety:** `Post(userId, createdAt)`, `Comment(postId, parentId)`, `Connection(recipientId, status)`, `Message(conversationId, createdAt)`, `Notification(userId, isRead, createdAt)`, `AuditLog(entityType, entityId, createdAt)`

---

## 5. Decisions Requiring Clarification Before Prisma Implementation

1. **Coupon Discount Allocation (`OrderItem.discountAmount`):** When a customer applies a coupon to a multi-seller order, who absorbs the discount (platform, prorated across sellers, or platform-funded promo), and is commission calculated on gross or discounted item price?
2. **Post-Payout Refunds (`SellerSettlement.sellerOrderId`):** If a refund occurs *after* `SellerSettlement` is `PAID`, should it create a negative adjustment on the seller's next settlement, or should `sellerOrderId` allow multiple settlement/adjustment rows?
3. **`ProductVariant` SKU Uniqueness:** Should `sellerId` be denormalized onto `ProductVariant` so PostgreSQL enforces `@@unique([sellerId, sku])` natively, or enforced in the NestJS service layer?
4. **Multi-Seller `Return` Ownership:** Should `Return` be scoped per `SellerOrder` (adding `sellerOrderId` to `Return`) or remain at `Order` level with platform staff mediation?
5. **Partial Refunds on `Order` & `Payment`:** Should `PARTIALLY_REFUNDED` be added to `Order.status` and `Payment.status`?
6. **Guest Checkout Coupon `perUserLimit`:** For guest orders (`userId IS NULL`), should `perUserLimit` be skipped, or tracked by `guestEmail` / `guestPhone`?
