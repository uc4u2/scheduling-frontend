import { analyticsChangeLabel, analyticsDraftPayload, formatMinor, formatRate, WEBSITE_ANALYTICS_HELP } from "./websiteAnalyticsCopy";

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

  it("explains booking value with the deposit example", () => {
    expect(formatRate(null)).toBe("—");
    expect(formatMinor(8500, "CAD")).toBe("CAD 85.00");
    expect(formatMinor(6500, "CAD")).toBe("CAD 65.00");
    const help = WEBSITE_ANALYTICS_HELP.flatMap((item) => [item.body, ...(item.lines || [])]).join(" ");
    expect(help).toContain("Booking value CAD 85");
    expect(help).toContain("Deposit 20");
    expect(help).toContain("Balance 65");
    expect(help).toContain("Total collected 85");
    expect(help).toContain("Net 65 after a 20 refund");
    expect(help).not.toMatch(/invoice value|session_hash|webhook|provider_ref/i);
    expect(help).toContain("4 converted visits out of 10 measured visits");
    expect(help).toContain("not 4 confirmed bookings divided by 6 starts");
    expect(help).toContain("not (6 − 4) / 6");
  });
});
