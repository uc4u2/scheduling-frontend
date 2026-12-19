import { websiteDesignCommitmentItems } from "./WebsiteDesignCommitments";

test("keeps explicit false and zero campaign commitments visible without inventing benefits", () => {
  expect(websiteDesignCommitmentItems({
    website_design_products_limit: 0,
    website_design_domain_connection_assistance: false,
    website_design_revision_rounds: 0,
    website_design_delivery_business_days: 7,
  })).toEqual([
    "Product or service setup is not included in this offer",
    "Domain connection assistance is not included",
    "Revision rounds are not included in this offer",
    "7-business-day delivery target after we receive your materials",
  ]);
});
