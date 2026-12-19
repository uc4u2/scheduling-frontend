import { countAvailableWebsiteDesignAssignments, isWebsiteDesignOfferActive, websiteDesignOfferWindowLabel, websiteDesignPromotionErrorMessage, websiteDesignServiceBenefits } from "./websiteDesignOfferState";

describe("websiteDesignPromotionErrorMessage", () => {
  test("keeps temporary Stripe validation failures distinct from invalid customer codes", () => {
    expect(websiteDesignPromotionErrorMessage("promotion_validation_unavailable"))
      .toBe("We could not verify that promo code right now. Please try again shortly.");
  });

  test("does not expose internal promotion validation identifiers", () => {
    expect(websiteDesignPromotionErrorMessage("promotion_unavailable"))
      .toBe("That promo code is unavailable for Website Design. You can try another code or continue at the regular price.");
    expect(websiteDesignPromotionErrorMessage("promotion_response_invalid", "Unable to save that promotion."))
      .toBe("Unable to save that promotion.");
  });
});

test("a paid service never advertises its still-active saved promotion", () => {
  expect(isWebsiteDesignOfferActive({ status: "active", paid_at: "2026-12-19T00:00:00Z" })).toBe(false);
});

test("uses the real campaign expiry for unclaimed catalogue offers", () => {
  expect(websiteDesignOfferWindowLabel({ expires_at: "2030-01-20T00:00:00Z" })).toEqual({ label: "Offer expires", value: "2030-01-20T00:00:00Z", isStripeExpiry: true });
  expect(websiteDesignOfferWindowLabel({ saved_until: "2030-01-20T00:00:00Z" }).isStripeExpiry).toBe(false);
});

test("counts distinct available assignments across tiers and excludes expired or exhausted offers", () => {
  const rows = [
    { status: "available", promotion: { id: 1, promotion_identity: "a" } },
    { status: "available", promotion: { id: 1, promotion_identity: "a" } },
    { status: "available", promotion: { id: 2, promotion_identity: "b" } },
    { status: "available", promotion: { id: 3, expires_at: "2020-01-01T00:00:00Z" } },
    { status: "available", promotion: { id: 4, max_redemptions: 2, stripe_times_redeemed: 2 } },
    { status: "claimed", promotion: { id: 5 } },
  ];
  expect(countAvailableWebsiteDesignAssignments(rows, null)).toBe(2);
  expect(countAvailableWebsiteDesignAssignments(rows, { status: "active", promotion_identity: "a" })).toBe(1);
});

test("excludes saved and purchased promotions independently across tiers", () => {
  const rows = [
    { status: "available", promotion: { id: 1, service_key: "website_design_basic", promotion_identity: "basic" } },
    { status: "available", promotion: { id: 2, service_key: "website_design_growth", promotion_identity: "growth" } },
    { status: "available", promotion: { id: 3, service_key: "website_design_premium", promotion_identity: "premium" } },
  ];
  const saved = [
    { service_key: "website_design_growth", status: "active", promotion_identity: "growth" },
    { service_key: "website_design_premium", status: "purchased", paid_at: "2026-12-01T00:00:00Z" },
  ];
  expect(countAvailableWebsiteDesignAssignments(rows, saved)).toBe(1);
});

test("explicit campaign commitments replace overlapping tier copy, including false and zero", () => {
  const benefits = ["Services and products setup", "Domain connection assistance", "Two revision rounds", "Branded website setup"];
  expect(websiteDesignServiceBenefits(benefits, { website_design_products_limit: 0, website_design_domain_connection_assistance: false, website_design_revision_rounds: 0 })).toEqual(["Branded website setup"]);
  expect(websiteDesignServiceBenefits(benefits, {})).toEqual(benefits);
});
