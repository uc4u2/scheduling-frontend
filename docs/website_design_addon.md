# Website Design Service — Phase 1

This document is the source of truth for the implemented Website Design
purchase flow. It is a one-time professional setup service; it is not a
subscription plan and it does not change normal registration or website
publishing behaviour.

## Phase 1 — Implemented

- **Basic Website Setup:** standard displayed price of **US$499** (rendered as
  `$499 USD` in the existing shared catalogue).
- **Growth Website Setup:** `$1,500 USD`; contact-led, unchanged.
- **Premium Website Setup:** `From $2,500 USD`; contact-led, unchanged.
- Website & Pages offers a compact, dismissible discovery card.
- Visual Site Builder offers the secondary action **Hire a Schedulaa designer**.
- Public Basic purchase, Website & Pages, Visual Site Builder, and the existing
  upgrade intent use one shared review dialog before Checkout starts.
- The dialog identifies the authenticated active business, shows the existing
  Basic deliverables, discloses that the subscription is separate, and directs
  Growth and Premium enquiries to contact.
- Explicit logged-out `website_design` intent returns through the established
  authentication redirect to the review dialog. It never starts Checkout
  automatically.
- Stripe Checkout remains tenant-scoped through existing manager authentication
  and session metadata. Stripe remains authoritative for configured pricing,
  customer-entered promotion codes, discounts, redemption rules, currencies,
  and payment results.
- Paid standard, discounted, and currency-converted sessions create the same
  idempotent Website Design ticket from the authoritative webhook.
- The browser waits for a tenant-authorized, webhook-created ticket using the
  Checkout Session ID. A return URL alone is not a payment confirmation.
- The initial ticket system message may include generic verified payment values
  already in the event: package, original amount, discount, amount paid, and
  currency. Optional enrichment cannot block fulfilment.

## Manager Entry Experience
- The public Basic setup CTA, Website & Pages card, and Visual Site Builder
  secondary action use the same review dialog before checkout starts.
- The dialog identifies the authenticated active business, describes the
  standard Basic deliverables, and makes clear that the subscription is
  separate.
- Logged-out Basic setup intent returns to `/upgrade?addon=website_design`
  after authentication; it never starts Checkout automatically.

## Existing Subscription Eligibility Behaviour

The public catalogue states that Website Setup requires an active Schedulaa
subscription. The current checkout endpoint authenticates and scopes a manager
to the active company, but it does not independently enforce subscription
status. This Phase 1 release deliberately preserves that existing entitlement
behaviour: it adds neither a paywall nor a bypass.

An authenticated manager who can initiate this existing checkout can access the
resulting tenant-scoped Support Ticket, communicate through it, and approve an
existing eligible paid support session. No support access is granted
automatically.

## Manager Checkout Endpoint
**POST** `/api/manager/website-design/checkout`

Auth:
- Manager JWT required
- `_require_manager_for_company()`

Behavior:
- Creates Stripe Checkout Session (mode=payment)
- Line item: `WEBSITE_DESIGN_PRICE_ID`
- Standard Basic Website Setup is displayed as US$499. Stripe remains the
  authoritative configured price and the source of any customer-entered
  promotion, currency conversion, and final payment amount.
- Success URL: `${FRONTEND_URL}/manager/tickets?wd=success&session_id={CHECKOUT_SESSION_ID}`
- Cancel URL: `${FRONTEND_URL}/pricing?wd=cancel`
- Session metadata:
  - company_id
  - manager_user_id
  - addon=website_design
  - source=pricing_addon

Response:
```
{ "checkout_url": "https://checkout.stripe.com/..." }
```

The browser never creates a design ticket. After Checkout returns, the manager
uses `GET /api/manager/website-design/confirmation?session_id=...` to wait for
the webhook-created, tenant-authorized ticket. A pending response is not a
payment confirmation.

## Webhook (authoritative)
Handled in `/billing/webhook` for `checkout.session.completed`.

If:
- `session.metadata.addon == "website_design"`
- `session.payment_status == "paid"`
- `session.mode == "payment"`

Then:
- Create a ticket (idempotent):
  - `external_source = "stripe_checkout_session"`
  - `external_id = session.id`
- Ticket fields:
  - type: `website_design`
  - subject: `website`
  - sub_subject: `website_design`
  - status: `new`
- Create a system message with requirements checklist
- Include generic payment details already present in the verified Stripe event
  (package, original amount, discount when present, amount paid, and currency)
- Audit log: `ticket.website_design.created`

Idempotency:
- Unique index on `(external_source, external_id)`
- Duplicate webhook retries are safely ignored (IntegrityError handled).

## Ticket Visibility
- Manager sees the ticket in `/manager/tickets`
- Admin sees the ticket in `/admin/tickets`

## Environment / Config
- `WEBSITE_DESIGN_PRICE_ID` must be set
- `FRONTEND_URL` used for redirects

## Validation and Remaining Live Verification

Validated locally with mocked Stripe events:

1. Checkout creates a tenant-scoped Session with customer-entered promotion
   codes enabled and the Checkout Session ID in the return URL.
2. Paid standard, discounted, and CAD-converted sessions create one ticket;
   duplicate delivery remains idempotent.
3. Unpaid sessions do not create a ticket.
4. Confirmation is tenant-scoped and an unauthorized Session ID does not reveal
   another tenant's ticket.
5. Optional payment-detail enrichment cannot prevent a paid ticket.

Still requires normal post-release operational verification without making a
payment: public price display, unauthenticated-to-authenticated intent return,
manager entry points, and application health. A real payment receipt remains a
manual operational verification; this release does not alter Stripe
configuration or depend on Stripe test-mode credentials.

## Future Roadmap — Phase 2 (Deferred, Not Implemented)

The following are explicitly deferred possibilities, not release behaviour:

- Optional first-visit choice between DIY setup and professional setup.
- Active Website Design order status.
- Structured requirements collection.
- Secure logo and media uploads.
- Design milestones.
- Revision tracking.
- Customer review and approval.
- Existing consent-based support access integration.

No Phase 2 code, campaign-specific production logic, project-management
workflow, or new payment architecture is included in Phase 1.
