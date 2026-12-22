---
title: Public Site and Booking URLs
description: Public site paths for services, booking, basket, and reviews.
---

# Public Site and Booking URLs

Every company has a public site based on its slug.

## Where to find the slug

Manager Portal → Website & Pages → Website Manager → Public URL

## Common public URLs

- Public site: `https://app.schedulaa.com/{slug}`
- Services: `https://app.schedulaa.com/{slug}?page=services-classic`
- Products: `https://app.schedulaa.com/{slug}?page=products`
- Reviews: `https://app.schedulaa.com/{slug}?page=reviews`
- Booking: `https://app.schedulaa.com/{slug}?page=services-classic`
- Basket / Checkout: `https://app.schedulaa.com/{slug}?page=basket`

If a user asks “Where do clients book?” send them to the Booking URL.

## Mobile all-provider calendar

`ServiceDetails` displays the time and provider drawers above the calendar dialog on small screens. Availability for a newly selected date opens the time drawer once. Automatic preselection leaves that drawer in control. Selecting a time opens the provider picker, and a refresh or manual dismissal must leave the active view in place. The provider-specific calendar closes its time drawer after an explicit choice and retains that choice through availability refreshes. During a date change, previous-day times are unavailable for selection. Both paths retain the canonical selected UTC instant and availability ID through Booking Review.

The all-provider time buttons display the slot's reference provider timezone alongside the localized time. Provider choices use the same time formatting with each provider's own timezone, and include the provider-local date when it differs from the selected slot's reference date. The repeated-hour occurrence label remains part of the display. Individual-provider calendars use the known provider timezone while awaiting available slots. Provider rows reserve space for the Select action and allow text to wrap. Once selected, the provider panel shows the chosen appointment and a Change provider action when applicable. The mobile sheets adapt to content within their viewport caps and remain scrollable for longer lists. The Classic fullscreen booking iframe fills the space below its modal header.

## Customer appointment selection

- **Continue** saves the current explicit appointment and opens its Booking Review. With existing valid appointments, Checkout includes all saved selections.
- **+ Add Another Service** saves the current appointment and returns to the tenant's service catalogue. The same service can be chosen again for another time. Each selection retains its original deadline.
- **Repeat Appointment** appears for eligible authenticated package holders. After accepting occurrences, **Review Basket** opens the existing basket.
- The compact, collapsible basket summary provides the appointment count, nonzero estimated total, earliest selection countdown, details, Change and Remove. Review Basket is available when no new appointment is selected. Availability is checked again at booking; selection countdowns do not represent exclusive payment capacity.

The isolated browser regression in `scripts/booking-calendar-browser-fixture/` exercises the actual React calendar and Review, provider-specific and direct booking entry, and the Next `LegacyServiceModal` with its production stylesheet and readiness handler. Set `BOOKING_BROWSER_OUTPUT` to a disposable directory and `SCHEDULAA_TENANT_WEB_DIR` to the verified tenant renderer checkout. Run `node scripts/booking-calendar-browser-fixture/build.cjs`, then `node scripts/booking-calendar-browser-fixture/verify.cjs` using the installed Playwright browsers. For the multi-service selection regression, build with `BOOKING_ADD_SERVICE_FIXTURE=1` and run `verify-add-service.cjs` with `BOOKING_SELECTION_P1=1 BOOKING_MODES=classic-custom,next-custom`. The synthetic CAD 40, CAD 300 and CAD 540 scenarios are selectable with `BOOKING_P1_SERVICES=single,two,three` (choose one value per run). API data is fictional and all non-fixture requests are blocked.

## Related guides

- `frontend/docs/custom-domain-guide.md`
- `frontend/docs/domain-settings-how-to.md`
- `frontend/docs/website-seo-og.md`
