# Website Design Offers UI source of truth

This document describes the React application presentation of the backend-owned Website Design Offers contract. The canonical offer, Stripe, package, saved-offer, checkout, and campaign data rules remain in the backend `WEBSITE_DESIGN_OFFERS_SOURCE_OF_TRUTH.md`.

## Registration and authentication

- `AuthCardShell` uses the transparent official Schedulaa wordmark from `src/logo/logo.png`, which is the same frontend navigation brand asset. It links to the configured marketing origin through `buildMarketingUrl("/")`.
- The public registration preview of a Schedulaa-hosted website appears only after a business owner enters a non-empty business name. It contains the independent, default-off **Publish after signup** switch; this is still sent as `publish_starter_website` and is not coupled to legal or marketing consent. The existing generated slug, availability checks, manual edit flow, reserved slug protections, and backend validation remain authoritative.
- Business-name and phone examples are compact, keyboard- and touch-accessible tooltips, not permanent helper copy. Field validation errors remain inline.
- The public Website Design promo accordion remains collapsed by default and intentionally contains no service pricing, package details, interest checkbox, or purchase action. Full commercial details belong to authenticated Offers and order review.

## Manager Offers

- `WebsiteDesignOffersPage` reads its tenant-scoped offer through `useWebsiteDesignOffer`; it never calculates a different discount or makes direct Stripe calls.
- The CTA is placed after authoritative pricing and promotion state, before optional detail. It opens the shared `WebsiteDesignReviewDialog` and never begins payment itself.
- USD is displayed as `US$` with trailing zero decimals omitted. Other currencies retain the existing localized `Intl` formatting.
- Package benefits and normalized campaign commitments are grouped under one closed-by-default **What’s included in your website setup** accordion. The separate **Additional services & costs** accordion stays closed by default. The order review remains the final purchase disclosure.
- Manager Offers deliberately has no website-template showcase or preview action. It is an offer centre: compact tenant-scoped saved, assigned, and publicly discoverable promotion cards are de-duplicated by immutable catalogue promotion identity. Removing this presentation does not remove Website Builder templates, tenant websites, images, default provisioning, or the Visual Site Builder.
- An individually assigned Available offer uses **Claim offer**. Claiming calls the authenticated backend assignment endpoint and saves the existing promotion through the same shared offer state used by order review and Checkout. If a different saved offer is active, the manager must explicitly approve replacement. No Stripe redemption or Checkout starts on claim.

## Platform Admin promotions

- `src/admin/content/websiteDesignPromotionsHelp.js` is the maintainable in-product help source. Help opens independently of the creation wizard, so unsaved wizard state is retained.
- Fixed discount input is expressed in customer-visible major units (for example `200.00`) and converted with string parsing in `src/admin/utils/websiteDesignPromotionMoney.js` to the existing minor-unit backend field (`20000`). No floating-point conversion is used.
- Existing drafts and duplicates are hydrated from minor units into a two-decimal input. Blank maximum redemptions means Unlimited; a supplied value must be a positive integer.
- The first wizard step presents a live summary from the configured Stripe Price, using the same converted discount value used in the draft/publish payload.
- Tenant Search, Tenant 360, and the promotion catalogue reuse one compact assignment dialog. Tenant Search supports Gmail-style individual/current-page selection plus a server-side **Select all matching businesses** snapshot with manual exclusions. It snapshots the reviewed business IDs before confirmation and supports an optional dashboard popup.
- Tenant Search has separate administrative business-data CSV export and consent-safe Google Contacts export. The latter displays a point-in-time eligibility summary and downloads only primary owners eligible for platform marketing; it does not send email, create SalesLead records, or alter consent. Campaign assignment reports can export available/claimed assignment contacts using the same backend service.
- Automated promotional email, an owner CRM recipient adapter, reminders, QR attribution, conversion reporting, subscription discounts, and other campaign types remain future work. They are not enabled by the assignment or export UI.

## Validation notes

- The frontend validates presentation and input shape only. Backend authorization, Stripe price retrieval, financial validation, idempotent publishing, offer lifecycle, and checkout revalidation remain mandatory.
- Publishing still requires the platform Stripe permissions documented by the backend source of truth: read Prices/Products and write/read Coupons and Promotion Codes on the platform account. Tenant Stripe Connect accounts are never used.
