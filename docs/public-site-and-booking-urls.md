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

`ServiceDetails` displays the time and provider drawers above the calendar dialog on small screens. Availability for a newly selected date opens the time drawer once. Automatic preselection leaves that drawer in control. Selecting a time opens the provider picker, and a refresh or manual dismissal must leave the active view in place. The provider-specific calendar uses its existing independent selection flow. Both paths retain the canonical selected UTC instant and availability ID through Booking Review.

The all-provider time buttons display the slot's reference provider timezone alongside the localized time. Provider choices use the same time formatting with each provider's own timezone, and include the provider-local date when it differs from the selected slot's reference date. The repeated-hour occurrence label remains part of the display. Provider rows reserve space for the Select action, show the service name once above the choices, and allow text to wrap. The mobile time and provider sheets adapt to the content within their existing viewport caps and remain scrollable when there are longer lists. Desktop scrolls only as far as required to bring the choices into view. Mobile keeps one action to reopen the active selection sheet.

The isolated browser regression in `scripts/booking-calendar-browser-fixture/` exercises the actual React calendar and Review, provider-specific and direct booking entry, and the Next `LegacyServiceModal` with its production stylesheet and readiness handler. Set `BOOKING_BROWSER_OUTPUT` to a disposable directory and `SCHEDULAA_TENANT_WEB_DIR` to the verified tenant renderer checkout. Run `node scripts/booking-calendar-browser-fixture/build.cjs`, then `node scripts/booking-calendar-browser-fixture/verify.cjs` using the installed Playwright browsers. API data is fictional and all non-fixture requests are blocked.

## Related guides

- `frontend/docs/custom-domain-guide.md`
- `frontend/docs/domain-settings-how-to.md`
- `frontend/docs/website-seo-og.md`
