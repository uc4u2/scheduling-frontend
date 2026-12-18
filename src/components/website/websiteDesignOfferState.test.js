import { websiteDesignPromotionErrorMessage } from "./websiteDesignOfferState";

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
