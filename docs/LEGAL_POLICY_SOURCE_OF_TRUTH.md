# Legal Policy Source of Truth

Last updated: December 17, 2026

This document defines how the React application links to Schedulaa's canonical
public legal policy copy.

## Canonical public policy source (authoritative)

The published `schedulaa-marketing-techwind` legal pages are authoritative for
customer-facing policy copy and versioning. The React application redirects its
public legal routes to those pages and business-owner registration retrieves
the accepted version from the backend agreement registry.

- User Agreement: `/en/user-agreement`
- Terms of Service: `/en/terms`
- Privacy Policy: `/en/privacy`
- Acceptable Use Policy: `/en/acceptable-use`
- Refund Policy: `/en/refund-policy`
- Data Processing Addendum: `/en/data-processing`

The versions published on December 17, 2026 are `2026.10`. Do not assume that
all future documents share a version: the backend registry must be updated only
after the corresponding marketing pages are published and verified.

## Non-Canonical / Legacy / Vendor Content

The following are not authoritative legal policy sources for Schedulaa production policy text:

- `src/landing/pages/legal/*` and `src/PrivacyPolicy.js` (legacy fallback copy;
  do not treat as the production policy source)
- `src/vendor-*/*` policy-like components and app pages (template/vendor content)
- FAQ/help snippets that mention privacy/terms wording

If local legacy copy diverges, the published marketing page takes precedence.

## Update Rule

When policy language changes:

1. Publish and verify the relevant marketing legal page(s).
2. Update the backend business-owner agreement registry with the exact accepted
   version and applicable document links.
3. Validate the React redirects and registration/activation agreement display.
4. Optionally sync or remove stale duplicate local copy.
5. Include a legal-change note in the release record.

## Current Coverage

Legacy local policy pages currently include:

- Fraud/security telemetry processing disclosures
- Masked-vs-full IP handling and restricted access language
- Risk-state and billing anti-abuse enforcement wording
- DPA security-log and subprocessor security processing clarifications
- AUP payment-abuse prohibition and review hold/suspension language
