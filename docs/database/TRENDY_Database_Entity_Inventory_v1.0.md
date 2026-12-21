# TRENDY Database Entity Inventory (v1.0)

**Baseline Source:** `docs/database/TRENDY_Database_Design_v2.2_Readable.docx`  
**Total Entities:** 60  
**Total Foreign-Key Relationships:** 116  
**Database Engine:** PostgreSQL (single database, single Prisma schema, NestJS modular monolith)

---

## Summary by Logical Group

| # | Logical Group | Entity Count | Relationships |
|---|---|---:|---:|
| 1 | Identity and access | 7 | 9 |
| 2 | Sellers and marketplace | 3 | 6 |
| 3 | Catalogue and inventory | 10 | 18 |
| 4 | Cart and orders | 8 | 17 |
| 5 | Payments, returns and payouts | 7 | 15 |
| 6 | Delivery and fulfillment | 5 | 8 |
| 7 | TRENDY Connect | 10 | 22 |
| 8 | Events and community | 2 | 4 |
| 9 | Media, safety and notifications | 6 | 14 |
| 10 | Discounts and coupons | 2 | 3 |
| **Total** | **10 Groups** | **60** | **116** |

---

## 1. Identity and Access (7 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `User` | Single shared identity for shopping, selling, staff access, and TRENDY Connect. | `id` (UUID) | Optional N:1 to `Media` (`avatarMediaId`). Referenced by sessions, tokens, addresses, age checks, consents, staff roles, seller, orders, social profile, posts, messages, events, and audit logs. |
| `Session` | Tracks signed-in sessions and hashed refresh tokens. | `id` (UUID) | Mandatory N:1 to `User` (`userId`). |
| `AuthToken` | Stores hashed one-time tokens for email/phone verification and password resets. | `id` (UUID) | Mandatory N:1 to `User` (`userId`). |
| `CustomerAddress` | Stores reusable delivery addresses for registered customers. | `id` (UUID) | Mandatory N:1 to `User` (`userId`). |
| `AgeVerification` | Records age-verification attempts, provider references, and manual reviews. | `id` (UUID) | Mandatory N:1 to `User` (`userId`); optional N:1 to `User` (`reviewedBy`). |
| `ConsentRecord` | Tracks user acceptance/withdrawal of terms, privacy, age confirmation, and marketing policies. | `id` (UUID) | Mandatory N:1 to `User` (`userId`). |
| `UserStaffRole` | Assigns one or more predefined platform staff roles (`SUPER_ADMIN`, `STORE_MANAGER`, etc.) to a user. | `id` (UUID) | Mandatory N:1 to `User` (`userId`); optional N:1 to `User` (`assignedBy`). Unique `(userId, role)`. |

---

## 2. Sellers and Marketplace (3 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `Seller` | Represents TRENDY's own `PLATFORM` storefront or an `INDEPENDENT` seller storefront. | `id` (UUID) | Mandatory N:1 to `User` (`ownerUserId`); optional N:1 to `Media` (`logoMediaId`, `bannerMediaId`). Parent of `SellerPayoutAccount`, `Product`, `SupplierProduct`, `SellerOrder`, `SellerSettlement`, `SellerPayout`. |
| `SellerApplication` | Preserves seller onboarding applications and review outcomes separately from `Seller`. | `id` (UUID) | Mandatory N:1 to `User` (`userId`); optional N:1 to `User` (`reviewedBy`). |
| `SellerPayoutAccount` | Stores encrypted payout destination details (bank, mobile money, etc.) for a seller. | `id` (UUID) | Mandatory N:1 to `Seller` (`sellerId`). Referenced by `SellerPayout`. |

---

## 3. Catalogue and Inventory (10 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `Category` | Hierarchical product category tree. | `id` (UUID) | Optional self-FK N:1 to `Category` (`parentId`); optional N:1 to `Media` (`imageMediaId`). Parent of `Product`. |
| `Product` | Product listing owned by a single seller. | `id` (UUID) | Mandatory N:1 to `Seller` (`sellerId`) and `Category` (`categoryId`). Unique `(sellerId, slug)`. Parent of `ProductVariant`, `ProductImage`, `WishlistItem`. |
| `ProductVariant` | Purchasable SKU/option (size, colour, price) under a product. | `id` (UUID) | Mandatory N:1 to `Product` (`productId`). Referenced by `SupplierProduct`, `StockLevel` (1:1), `StockMovement`, `CartItem`, `OrderItem`. |
| `ProductImage` | Associates ordered product images with a product. | `id` (UUID) | Mandatory N:1 to `Product` (`productId`) and `Media` (`mediaId`). |
| `Supplier` | External product supplier or dropshipping fulfillment partner (not a `Seller`). | `id` (UUID) | Parent of `SupplierProduct` and `SupplierOrder`. |
| `SupplierProduct` | Maps a seller's `ProductVariant` to a `Supplier` SKU and cost. | `id` (UUID) | Mandatory N:1 to `Seller` (`sellerId`), `Supplier` (`supplierId`), and `ProductVariant` (`productVariantId`). Referenced by `SupplierOrderItem`. |
| `StockLevel` | Tracks `quantityOnHand` and `quantityReserved` at the single initial stock location per variant. | `id` (UUID) | Mandatory 1:1 to `ProductVariant` (`productVariantId`, unique). |
| `StockMovement` | Audit trail of inventory increases, decreases, reservations, releases, and adjustments. | `id` (UUID) | Mandatory N:1 to `ProductVariant` (`productVariantId`); optional N:1 to `User` (`performedBy`). |
| `SupplierOrder` | Fulfillment request sent to a supplier for items in a `SellerOrder`. | `id` (UUID) | Mandatory N:1 to `Supplier` (`supplierId`) and `SellerOrder` (`sellerOrderId`). Parent of `SupplierOrderItem`. |
| `SupplierOrderItem` | Line items sent to a supplier with unit-cost snapshot. | `id` (UUID) | Mandatory N:1 to `SupplierOrder` (`supplierOrderId`), `OrderItem` (`orderItemId`), and `SupplierProduct` (`supplierProductId`). |

---

## 4. Cart and Orders (8 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `Cart` | Active, converted, or abandoned shopping cart for a signed-in user or guest token. | `id` (UUID) | Optional N:1 to `User` (`userId`). Parent of `CartItem`. |
| `CartItem` | Product variant and quantity inside a cart. | `id` (UUID) | Mandatory N:1 to `Cart` (`cartId`) and `ProductVariant` (`productVariantId`). |
| `Wishlist` | Saved-products container for a registered user. | `id` (UUID) | Mandatory 1:1 to `User` (`userId`, unique). Parent of `WishlistItem`. |
| `WishlistItem` | Product saved in a user's wishlist. | `id` (UUID) | Mandatory N:1 to `Wishlist` (`wishlistId`) and `Product` (`productId`). Unique `(wishlistId, productId)`. |
| `Order` | Complete customer purchase across one or more sellers (supports guest checkout and address snapshot). | `id` (UUID) | Optional N:1 to `User` (`userId`), `DeliveryZone` (`deliveryZoneId`), and `PickupPoint` (`pickupPointId`). Parent of `SellerOrder`, `OrderItem`, `OrderStatusHistory`, `Payment`, `Return`, and `CouponRedemption` (1:1). |
| `SellerOrder` | Seller-specific suborder split from a customer `Order`. | `id` (UUID) | Mandatory N:1 to `Order` (`orderId`) and `Seller` (`sellerId`). Unique `(orderId, sellerId)`. Parent of `OrderItem`, `SupplierOrder`, `Shipment`, and `SellerSettlement` (1:1). |
| `OrderItem` | Purchased line item with historical price, commission, and seller-amount snapshots. | `id` (UUID) | Mandatory N:1 to `Order` (`orderId`), `SellerOrder` (`sellerOrderId`), and `Seller` (`sellerId`); optional N:1 to `ProductVariant` (`productVariantId`). Referenced by `SupplierOrderItem`, `Refund`, `ReturnItem`, `ShipmentItem`. |
| `OrderStatusHistory` | Immutable audit log of order status transitions. | `id` (UUID) | Mandatory N:1 to `Order` (`orderId`); optional N:1 to `User` (`changedBy`). |

---

## 5. Payments, Returns and Payouts (7 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `Payment` | Payment attempt for an `Order` (`MOBILE_MONEY`, `CARD`, `CASH_ON_DELIVERY`, `OTHER`). | `id` (UUID) | Mandatory N:1 to `Order` (`orderId`). Parent of `PaymentEvent` and `Refund`. |
| `PaymentEvent` | Idempotency and webhook log for payment provider callbacks. | `id` (UUID) | Optional N:1 to `Payment` (`paymentId`). Unique `(provider, providerEventId)`. |
| `Refund` | Money returned to a customer against a `Payment`, optionally tied to a `Return` or `OrderItem`. | `id` (UUID) | Mandatory N:1 to `Payment` (`paymentId`); optional N:1 to `OrderItem` (`orderItemId`) and `Return` (`returnId`). |
| `Return` | Customer return request and staff review record. | `id` (UUID) | Mandatory N:1 to `Order` (`orderId`); optional N:1 to `User` (`userId`, `reviewedBy`). Parent of `ReturnItem`; referenced by `Refund`. |
| `ReturnItem` | Specific `OrderItem` and quantity included in a return, with condition and resolution. | `id` (UUID) | Mandatory N:1 to `Return` (`returnId`) and `OrderItem` (`orderItemId`). |
| `SellerSettlement` | Net amount owed to a seller for a `SellerOrder`, linking directly to a `SellerPayout`. | `id` (UUID) | Mandatory N:1 to `Seller` (`sellerId`); mandatory 1:1 to `SellerOrder` (`sellerOrderId`, unique); optional N:1 to `SellerPayout` (`payoutId`). |
| `SellerPayout` | Disbursement batch grouping one or more `SellerSettlement`s to a seller's payout account. | `id` (UUID) | Mandatory N:1 to `Seller` (`sellerId`) and `SellerPayoutAccount` (`payoutAccountId`). |

---

## 6. Delivery and Fulfillment (5 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `DeliveryZone` | Geographic delivery zone with fee and estimated delivery days. | `id` (UUID) | Referenced by `Order` (`deliveryZoneId`). |
| `PickupPoint` | Physical collection location for `PICKUP` orders. | `id` (UUID) | Referenced by `Order` (`pickupPointId`). |
| `Shipment` | Tracks delivery of a `SellerOrder` (carrier, staff, status, proof of delivery). | `id` (UUID) | Mandatory N:1 to `SellerOrder` (`sellerOrderId`); optional N:1 to `User` (`assignedDeliveryStaffId`) and `Media` (`proofOfDeliveryMediaId`). Parent of `ShipmentItem` and `DeliveryAttempt`. |
| `ShipmentItem` | Items and quantities packed in a specific `Shipment`. | `id` (UUID) | Mandatory N:1 to `Shipment` (`shipmentId`) and `OrderItem` (`orderItemId`). |
| `DeliveryAttempt` | Individual delivery attempt outcome and optional restricted proof media. | `id` (UUID) | Mandatory N:1 to `Shipment` (`shipmentId`); optional N:1 to `User` (`attemptedBy`) and `Media` (`proofMediaId`). |

---

## 7. TRENDY Connect (10 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `SocialProfile` | User's community/dating profile, discovery preferences, and visibility settings. | `id` (UUID) | Mandatory 1:1 to `User` (`userId`, unique); optional N:1 to `Media` (`avatarMediaId`, `coverMediaId`). |
| `Post` | Community post authored by a user. | `id` (UUID) | Mandatory N:1 to `User` (`userId`). Parent of `PostMedia`, `PostLike`, `Comment`; referenced by `Report` and `ModerationAction`. |
| `PostMedia` | Ordered media attachments on a post. | `id` (UUID) | Mandatory N:1 to `Post` (`postId`) and `Media` (`mediaId`). |
| `PostLike` | Records a user's like on a post. | `id` (UUID) | Mandatory N:1 to `Post` (`postId`) and `User` (`userId`). Unique `(postId, userId)`. |
| `Comment` | Comments and nested replies on a post. | `id` (UUID) | Mandatory N:1 to `Post` (`postId`) and `User` (`userId`); optional self-FK N:1 to `Comment` (`parentId`). |
| `Connection` | Mutual connection/friendship request between two users. | `id` (UUID) | Mandatory N:1 to `User` (`requesterId`, `recipientId`). |
| `ProfileLike` | One-way interest signal from one user to another's profile. | `id` (UUID) | Mandatory N:1 to `User` (`senderId`, `receiverId`). |
| `Match` | Mutual interest record for a normalized user pair (`userOneId < userTwoId`). | `id` (UUID) | Mandatory N:1 to `User` (`userOneId`, `userTwoId`). |
| `Conversation` | 1:1 private messaging thread for a normalized user pair. | `id` (UUID) | Mandatory N:1 to `User` (`userOneId`, `userTwoId`). Parent of `Message`. |
| `Message` | Individual message (text and/or media) inside a conversation. | `id` (UUID) | Mandatory N:1 to `Conversation` (`conversationId`) and `User` (`senderId`); optional N:1 to `Media` (`mediaId`). Referenced by `Report`. |

---

## 8. Events and Community (2 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `Event` | Community event published in TRENDY Connect. | `id` (UUID) | Mandatory N:1 to `User` (`createdBy`); optional N:1 to `Media` (`coverMediaId`). Parent of `EventParticipant`. |
| `EventParticipant` | User RSVP and attendance status for an event. | `id` (UUID) | Mandatory N:1 to `Event` (`eventId`) and `User` (`userId`). Unique `(eventId, userId)`. |

---

## 9. Media, Safety and Notifications (6 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `Media` | Metadata and visibility/moderation status for files stored in object storage. | `id` (UUID) | Mandatory N:1 to `User` (`uploadedBy`). Referenced by 12 FKs across `User`, `Seller`, `Category`, `ProductImage`, `Shipment`, `DeliveryAttempt`, `SocialProfile`, `PostMedia`, `Message`, and `Event`. |
| `Block` | User-to-user block preventing unwanted interactions. | `id` (UUID) | Mandatory N:1 to `User` (`blockerId`, `blockedId`). |
| `Report` | Safety/moderation report targeting exactly one user, post, or message. | `id` (UUID) | Mandatory N:1 to `User` (`reporterId`); optional N:1 to `User` (`reportedUserId`, `reviewedBy`), `Post` (`postId`), and `Message` (`messageId`). Referenced by `ModerationAction`. |
| `ModerationAction` | Enforcement action taken by a moderator against a user or post. | `id` (UUID) | Mandatory N:1 to `User` (`moderatorId`); optional N:1 to `Report` (`reportId`), `User` (`targetUserId`), and `Post` (`targetPostId`). |
| `Notification` | Privacy-conscious in-app notifications. | `id` (UUID) | Mandatory N:1 to `User` (`userId`). |
| `AuditLog` | Security and administrative action log. | `id` (UUID) | Optional N:1 to `User` (`actorUserId`). |

---

## 10. Discounts and Coupons (2 Entities)

| Entity | Purpose | Primary Key | Key Relationships |
|---|---|---|---|
| `Coupon` | Discount code definition, validity window, and usage limits. | `id` (UUID) | Parent of `CouponRedemption`. |
| `CouponRedemption` | Records application of a coupon to a specific order. | `id` (UUID) | Mandatory N:1 to `Coupon` (`couponId`); mandatory 1:1 to `Order` (`orderId`, unique); optional N:1 to `User` (`userId`). |

---

## Postponed Items (Out of v1 Scope per Section 11)

The following entities are intentionally deferred until their workflows are required:
- `SellerMember` (multi-staff seller accounts)
- `InventoryLocation` (multi-warehouse inventory)
- `StockReservation` (separate reservation lifecycle table)
- `SellerPayoutItem` / payout allocation table (partial settlement payouts)
- `ConversationMember` (group conversations)
- Configurable `Role` / `Permission` tables (custom RBAC)
- Supplier allocation table (splitting one `OrderItem` across multiple suppliers)
