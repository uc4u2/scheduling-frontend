import { WEBSITE_SETUP_SERVICES } from "./pricingCatalog";

describe("website design service catalogue", () => {
  it("publishes the verified standard setup prices", () => {
    expect(WEBSITE_SETUP_SERVICES.items.map(({ price }) => price)).toEqual([
      "$499 USD",
      "$1,500 USD",
      "From $2,500 USD",
    ]);
  });
});
