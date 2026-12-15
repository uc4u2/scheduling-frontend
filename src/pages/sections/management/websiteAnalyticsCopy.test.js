import { analyticsChangeLabel, analyticsDraftPayload } from "./websiteAnalyticsCopy";

describe("website analytics copy", () => {
  it("hides the change when the prior period is empty", () => {
    expect(analyticsChangeLabel(null)).toBeNull();
    expect(analyticsChangeLabel(undefined)).toBeNull();
    expect(analyticsChangeLabel(Number.POSITIVE_INFINITY)).toBeNull();
    expect(analyticsChangeLabel(12)).toBe("+12%");
  });

  it("saves only the analytics enabled flag", () => {
    const payload = analyticsDraftPayload(true);
    expect(payload.website_analytics).toEqual({ schema_version: 1, enabled: true });
    expect(JSON.stringify(payload)).not.toMatch(/utm_|campaign name|gclid/i);
  });
});
