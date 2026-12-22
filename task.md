# TRENDY – Phase 6: Product Catalogue and Marketplace Product Management

## 1. OBJECTIVE

Implement a complete, production-conscious Product Catalogue for TRENDY.

This must be a unified product system supporting:

1. TRENDY-owned products managed by Platform Admin.
2. Products created and managed by approved Independent Sellers.
3. Customer-facing product discovery and browsing.
4. Platform-wide product administration and moderation.

Develop this as a complete vertical feature across the NestJS backend, PostgreSQL database, Prisma and React frontend.

Do not build separate product systems for the platform and independent sellers.

Both must use the same product architecture with clear ownership, authorization and business rules.

---

## 2. MANDATORY PRE-IMPLEMENTATION REVIEW

Before writing code, inspect the existing project thoroughly.

Review:

- Current project architecture and coding conventions.
- Prisma schema and existing database migrations.
- User, Seller and SellerApplication models.
- Existing Product, ProductVariant, ProductMedia, Category or related models, if any.
- Existing database entity inventory and ERD v1.1.
- Authentication and authorization implementation.
- Platform Admin and Independent Seller dashboards.
- Existing media upload and storage implementation.
- Shared API response utility and exception handling.
- Existing frontend API client, routing and design system.
- Shared Brevo email service, where relevant.

### Dependency verification

Confirm that the previous Seller Onboarding phase is implemented sufficiently to support:

- Approved Independent Sellers.
- Seller records associated with their owners.
- Platform-owned Seller record.
- Seller dashboard authorization.

If essential seller onboarding functionality is incomplete, do not silently bypass it or create temporary seller records. Complete only the missing prerequisite or report the blocker before proceeding.

### Database design verification

Use the approved TRENDY Database Entity Inventory v1.1 and ERD as the design baseline.

Do not blindly recreate models already present in Prisma.

If the existing schema differs from the approved design, investigate the reason before making changes.

Do not introduce duplicate models, redundant fields or unnecessary relationships.

After the review, implement the feature without waiting for unnecessary user confirmation unless a genuinely blocking business decision is required.

---

## 3. PRODUCT OWNERSHIP AND BUSINESS RULES

This section is mandatory. Preserve these distinctions throughout the implementation.

### A. TRENDY-owned products

- TRENDY's products belong to the existing `PLATFORM` Seller record.
- Platform Admin manages their creation, editing, publication and removal.
- Independent Sellers must never be able to modify platform-owned products.
- These products use the same Product model as marketplace products.

### B. Independent Seller products

- Only approved and active Independent Sellers can create product listings.
- Each product must belong to exactly one Seller.
- Sellers can manage only products belonging to their own Seller record.
- Sellers cannot change product ownership by manipulating API requests.
- Sellers cannot manage another seller's products.
- Sellers must not be able to bypass moderation or platform publication rules.

### C. Customer visibility

Customers and visitors can browse products that are published and publicly available.

Do not expose:
- Draft products.
- Rejected products.
- Suspended products.
- Private seller information.
- Internal moderation information.
- Supplier cost or confidential sourcing information.

### D. Dropshipping

Keep the product architecture compatible with future supplier and dropshipping integration.

However, do not implement supplier integrations, supplier APIs, supplier orders or automated fulfilment in this phase.

Do not treat an independent seller as a supplier.

---

## 4. DATABASE IMPLEMENTATION

Inspect and reuse the existing approved database design.

Implement or complete the necessary models and relationships for:

- Product.
- ProductVariant.
- ProductMedia.
- Category and subcategories.
- Any required product attributes or option definitions supported by the existing architecture.

Follow the approved entity inventory wherever possible.

### Product information

Support appropriate product information, including:

- Product name.
- Slug.
- Description.
- Short description where appropriate.
- Category.
- Seller ownership.
- Brand where applicable.
- Product status.
- Product images.
- SEO metadata where already supported by the design.
- Created and updated timestamps.

### Product variants

Support products with or without variants.

Variants should support relevant options such as:

- Size.
- Color.
- Other product-specific attributes.

Each variant must support:

- Unique seller-scoped SKU.
- Price.
- Compare-at price where applicable.
- Variant-specific attributes.
- Active/inactive status.
- Appropriate availability information.

Use the existing composite uniqueness design for seller-scoped SKUs.

Do not create duplicate SKU rules in different parts of the application.

### Pricing

- Use RWF as the default TRENDY platform currency unless the existing design provides a configurable currency model.
- Store monetary values using appropriate database numeric types.
- Do not use floating-point calculations for financial values.
- Keep product and variant pricing consistent.
- Do not introduce unsupported currencies or exchange-rate functionality.

### Product media

Reuse the existing media infrastructure.

Support:
- Multiple product images.
- Main/primary product image.
- Image ordering.
- Product and variant image association where supported by the design.
- Appropriate file validation.

Do not store uploaded image binaries directly in PostgreSQL.

Use the existing storage implementation. Keep future S3/R2 compatibility without introducing unnecessary storage infrastructure now.

### Migrations

- Generate proper Prisma migrations.
- Preserve existing data.
- Do not reset the database.
- Do not delete or recreate existing user, seller or authentication records.
- Validate foreign keys, indexes, uniqueness and ownership constraints.

---

## 5. PRODUCT LIFECYCLE AND MODERATION

Implement a clear product publication lifecycle.

Support the appropriate states, including:

- DRAFT.
- PENDING_REVIEW.
- PUBLISHED.
- REJECTED.
- SUSPENDED.
- ARCHIVED.

Do not introduce redundant statuses.

### Seller workflow

1. Seller creates a product.
2. Product is initially saved as a draft.
3. Seller completes product information, variants and media.
4. Seller submits the listing for review.
5. Product becomes pending review.
6. Platform Admin reviews the listing.
7. Admin approves or rejects it, providing a reason when rejected.
8. Approved product becomes available for publication according to the defined business rules.
9. Seller can update and manage their product.
10. Material changes that affect compliance or listing integrity should follow a clearly defined review policy.

A seller must not publish a rejected, suspended or pending product simply by changing a status through the API.

### Platform Admin workflow

Platform Admin must be able to:

- View all marketplace products.
- View products by seller.
- Filter by status and category.
- Search product listings.
- Review pending seller products.
- Approve or reject submitted products.
- Suspend problematic products.
- Archive products where appropriate.
- Manage TRENDY-owned products directly.

Admin moderation decisions must be authorized and recorded appropriately.

Do not create a separate moderation system if the existing product design already supports the required information.

---

## 6. BACKEND IMPLEMENTATION

Implement the Product Catalogue using the existing NestJS modular monolith architecture.

Organize business operations logically. Do not create a separate module for every database table.

Implement appropriate APIs for the following areas.

### Public catalogue

- Browse published products.
- Retrieve product details by slug or ID.
- Browse categories.
- Browse products by category.
- Search products.
- Filter by category, price and relevant attributes.
- Sort products by supported criteria.
- Pagination.

### Independent Seller

- Create a product.
- Save and update drafts.
- Retrieve their own products.
- Edit their own products.
- Manage variants.
- Manage product images.
- Submit products for review.
- View moderation status and rejection reasons.
- Archive their own products where permitted.

### Platform Admin

- Retrieve all products.
- Retrieve products by seller.
- Search and filter products.
- Manage platform-owned products.
- Review submitted seller products.
- Approve and reject listings.
- Suspend and archive products.
- Manage product categories and category hierarchy.

### API requirements

- Follow existing REST API conventions.
- Use the existing API response utility.
- Apply DTO validation.
- Implement proper pagination.
- Return consistent error responses.
- Enforce authorization in the backend, not only through frontend navigation.
- Prevent mass assignment and unauthorized ownership changes.
- Avoid exposing internal fields through public responses.

Do not duplicate business logic across controllers.

---

## 7. FRONTEND IMPLEMENTATION

Implement all product catalogue experiences using the existing TRENDY frontend architecture.

### A. Customer storefront

Create a complete customer-facing product browsing experience.

Include:

- Shop All page.
- Category browsing.
- Product listing/grid.
- Product search.
- Filters and sorting.
- Product detail page.
- Product image gallery.
- Product variants and selection.
- Product price and availability.
- Seller/store identification where appropriate.

Product cards should display useful information without overcrowding the interface.

Product detail pages should make it easy to understand the product and select the appropriate variant.

Use the existing TRENDY brand identity and public storefront design.

### B. Independent Seller Dashboard

Add product management functionality to the existing seller workspace.

Include:

- Product overview.
- Product list.
- Create product form.
- Edit product form.
- Product image management.
- Variant management.
- Draft saving.
- Product submission for review.
- Publication and moderation status.
- Rejection reasons and correction workflow.

Sellers must clearly understand which products are published, pending review, rejected or suspended.

### C. Platform Admin Dashboard

Add product management to the existing admin workspace.

Include:

- Platform product list.
- Marketplace product list.
- Product details.
- Category management.
- Product moderation queue.
- Approval and rejection actions.
- Suspension actions.
- Seller ownership visibility.

Keep the existing professional admin dashboard design direction.

Do not redesign the admin dashboard from scratch.

### Design requirements

- Maintain consistency with the approved TRENDY admin, seller and customer design references.
- Do not use the same dashboard layout for all three user types.
- Customer storefront should remain shopping-oriented.
- Seller interface should remain business-oriented.
- Admin interface should remain management-oriented.
- Avoid excessive cards, rounded containers, gradients and decorative elements.
- Use real product information and appropriate empty states.
- Make forms clear and practical, not unnecessarily complicated.

---

## 8. ADULT-PRODUCT BRAND AND CONTENT REQUIREMENTS

TRENDY is exclusively an adult-products platform.

Product categories, descriptions and product listings must reflect this business identity.

Requirements:

- Support adult-product categories and relevant subcategories.
- Maintain the existing 18+ access policy.
- Validate uploaded product images and supported file types.
- Do not allow unsafe file uploads.
- Keep public product presentation tasteful and commercially appropriate.
- Do not introduce unrelated general-lifestyle categories simply to populate the catalogue.
- Do not create fabricated products or fake reviews.

Use only real data created through the platform or explicitly configured seed data.

---

## 9. PRODUCT CATEGORY INITIAL DATA

If the category system requires initial records, create a separate, safe and idempotent category seed.

Requirements:

- Use relevant TRENDY adult-product categories.
- Support parent and child categories.
- Avoid duplicate category records when the seed is run again.
- Use stable slugs.
- Do not overwrite administrator-edited category information unexpectedly.
- Keep the seed separate from the Platform Admin account seed.
- Do not create fake products or fake seller records.

Document the seed execution command.

---

## 10. SECURITY AND DATA INTEGRITY

Pay particular attention to:

- Seller product ownership.
- Platform product ownership.
- Role-based authorization.
- Product status transitions.
- Variant ownership.
- SKU uniqueness.
- Product media access.
- Public product visibility.
- Category integrity.
- Input validation.
- SQL injection prevention through existing Prisma practices.
- Rate limiting for sensitive or expensive endpoints where appropriate.

Do not trust seller IDs, user IDs, product statuses or ownership information submitted by the frontend without server-side verification.

Use database transactions when multiple related records must be updated together.

Ensure that one seller cannot access another seller's private product information.

---

## 11. TESTING

Add meaningful tests for business-critical functionality.

At minimum, verify:

### Ownership and permissions
- Platform Admin can manage platform products.
- Platform Admin can manage marketplace products.
- Independent Seller can manage only their own products.
- Unapproved sellers cannot create active listings.
- Customers cannot access seller or admin management endpoints.

### Product lifecycle
- Product creation.
- Draft saving.
- Submission for review.
- Approval.
- Rejection and rejection reason.
- Suspension.
- Archiving.
- Unauthorized status changes are rejected.

### Variants and pricing
- Products without variants.
- Products with multiple variants.
- Seller-scoped SKU uniqueness.
- Valid price handling.
- Invalid variant ownership.

### Public catalogue
- Published product visibility.
- Hidden product protection.
- Search.
- Filtering.
- Sorting.
- Pagination.
- Product detail retrieval.

### Frontend
- Product listing.
- Product details.
- Variant selection.
- Seller product management.
- Admin moderation.
- Responsive layouts.
- Loading, empty and error states.

Run relevant backend and frontend tests, lint and production builds.

Fix issues introduced by this phase.

---

## 12. IMPLEMENTATION RULES

These rules are mandatory.

1. Work inside the existing local TRENDY repository.
2. Preserve the existing architecture and approved business decisions.
3. Do not introduce microservices.
4. Do not introduce unnecessary dependencies.
5. Do not duplicate existing services or utilities.
6. Do not create unnecessary files or excessive abstractions.
7. Write concise, natural, maintainable code.
8. Do not use generated-looking boilerplate for simple operations.
9. Do not make unrelated changes to completed features.
10. Do not silently skip requirements.
11. Do not invent data to make dashboards appear populated.
12. Do not redesign completed authentication or customer account functionality.
13. Do not modify the existing shared email service unless a genuine product-related notification is required.
14. Do not push changes to GitHub.
15. Do not reset the database.

Develop backend and frontend together so each product feature is usable as it is implemented.

Do not implement the entire system as disconnected placeholder screens.

---

## 13. EXECUTION ORDER

Implement in this order:

1. Review architecture, dependencies and existing models.
2. Confirm product ownership and schema alignment.
3. Implement necessary Prisma changes and migrations.
4. Implement backend product and category services.
5. Implement seller product management.
6. Implement admin product management and moderation.
7. Implement customer-facing catalogue and product details.
8. Integrate media handling.
9. Add category seed data if required.
10. Add tests and resolve integration issues.
11. Verify frontend and backend builds.

Avoid unnecessary pauses for confirmation between these steps.

If an actual technical or business blocker appears, report it clearly instead of inventing a workaround that changes the agreed architecture.

---

## 14. COMPLETION REPORT

At completion, provide a concise but specific report covering:

1. Product Catalogue features implemented.
2. Database models changed or added.
3. Migrations created and executed.
4. API endpoints implemented.
5. Customer storefront functionality.
6. Seller product management functionality.
7. Admin product management and moderation functionality.
8. Media storage implementation.
9. Category seed file and execution command.
10. Security and authorization tests.
11. Backend and frontend build results.
12. Known limitations and configuration requirements.

Clearly distinguish completed functionality from deferred functionality.

Do not claim a feature is complete merely because its frontend page exists.

**The final objective is one reliable product system powering TRENDY's own store, independent sellers and the customer storefront, with clear ownership and secure business rules.**