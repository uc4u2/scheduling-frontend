# Website Design Offers UI source of truth

This document describes the React application presentation of the backend-owned Website Design Offers contract. The canonical offer, Stripe, package, saved-offer, checkout, and campaign data rules remain in the backend `WEBSITE_DESIGN_OFFERS_SOURCE_OF_TRUTH.md`.

## Registration and authentication

- `AuthCardShell` uses the transparent official Schedulaa wordmark from `src/logo/logo.png`, which is the same frontend navigation brand asset. It links to the configured marketing origin through `buildMarketingUrl("/")`.
- The public registration preview of a Schedulaa-hosted website appears only after a business owner enters a non-empty business name. The existing generated slug, availability checks, manual edit flow, reserved slug protections, and backend validation remain authoritative.
- The public Website Design promo accordion remains collapsed by default and intentionally contains no service pricing, package details, interest checkbox, or purchase action. Full commercial details belong to authenticated Offers and order review.

## Manager Offers

- `WebsiteDesignOffersPage` reads its tenant-scoped offer through `useWebsiteDesignOffer`; it never calculates a different discount or makes direct Stripe calls.
- The CTA is placed after authoritative pricing and promotion state, before optional detail. It opens the shared `WebsiteDesignReviewDialog` and never begins payment itself.
- USD is displayed as `US$` with trailing zero decimals omitted. Other currencies retain the existing localized `Intl` formatting.
- Package benefits and normalized campaign commitments are grouped under one closed-by-default **What’s included in your website setup** accordion. The separate **Additional services & costs** accordion stays closed by default. The order review remains the final purchase disclosure.
- The visual showcase uses approved generic template assets in `public/theme-previews`: Still Bloom, Clear Clinic, Black Letter, Circuit North, and Paw & Pine. It is manual-only, responsive, and has no customer-site links. The current offer response does not safely expose a company industry value, so the showcase begins with a general example rather than deriving a customer-specific one.

## Platform Admin promotions

- `src/admin/content/websiteDesignPromotionsHelp.js` is the maintainable in-product help source. Help opens independently of the creation wizard, so unsaved wizard state is retained.
- Fixed discount input is expressed in customer-visible major units (for example `200.00`) and converted with string parsing in `src/admin/utils/websiteDesignPromotionMoney.js` to the existing minor-unit backend field (`20000`). No floating-point conversion is used.
- Existing drafts and duplicates are hydrated from minor units into a two-decimal input. Blank maximum redemptions means Unlimited; a supplied value must be a positive integer.
- The first wizard step presents a live summary from the configured Stripe Price, using the same converted discount value used in the draft/publish payload.

## Validation notes

- The frontend validates presentation and input shape only. Backend authorization, Stripe price retrieval, financial validation, idempotent publishing, offer lifecycle, and checkout revalidation remain mandatory.
- Publishing still requires the platform Stripe permissions documented by the backend source of truth: read Prices/Products and write/read Coupons and Promotion Codes on the platform account. Tenant Stripe Connect accounts are never used.
