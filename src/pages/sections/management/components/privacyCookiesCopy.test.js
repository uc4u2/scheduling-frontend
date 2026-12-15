import {
  policyPageChoices,
  privacyConsentDraftPayload,
  privacyPresetDraft,
  marketingProviderStatus,
  privacyManagerPresentation,
  privacyOverviewStatusLabel,
  validGa4MeasurementId,
  PRIVACY_HELP_SECTIONS,
} from "./privacyCookiesCopy";

describe("privacy settings copy", () => {
  it("saves privacy controls and external media together", () => {
    const payload = privacyConsentDraftPayload({
      policyVersion: "4",
      enabled: true,
      privacyUrl: " https://example.com/privacy ",
      cookieUrl: "",
    });
    expect(Object.keys(payload)).toEqual(["privacy_consent"]);
    expect(Object.keys(payload.privacy_consent).sort()).toEqual([
      "cookie_policy_url",
      "enabled",
      "policy_version",
      "privacy_policy_url",
      "require_external_content_consent",
      "schema_version",
    ]);
    expect(payload.privacy_consent.policy_version).toBe(4);
    expect(payload.privacy_consent.enabled).toBe(true);
    expect(payload.privacy_consent.require_external_content_consent).toBe(true);
    expect(payload.privacy_consent.privacy_policy_url).toBe("https://example.com/privacy");
    expect(payload.privacy_consent).not.toHaveProperty("analytics");
    expect(payload.privacy_consent).not.toHaveProperty("marketing");
  });

  it("does not call saved settings active while live protection is off", () => {
    const presentation = privacyManagerPresentation({
      rolloutEnabled: false,
      configured: true,
      draftConsent: { enabled: true, require_external_content_consent: true, policy_version: 2 },
      publishedConsent: { enabled: true, require_external_content_consent: true, policy_version: 2 },
      publishedConfigured: true,
    });
    expect(presentation.primary).toBe("Pending activation");
    expect(presentation.primary).not.toBe("Active");
    expect(presentation.rolloutNote).toMatch(/not yet active/i);
    expect(presentation.rolloutNote).not.toMatch(/SCHEDULAA|rollout|flag/i);
    expect(presentation.publishedLabel).not.toBe("Active");
  });

  it("shows unpublished draft changes without inventing a configuration", () => {
    const missing = privacyManagerPresentation({
      rolloutEnabled: false,
      configured: false,
      draftConsent: null,
      publishedConsent: null,
      publishedConfigured: false,
    });
    expect(missing.primary).toBe("Turned off");
    const draft = privacyManagerPresentation({
      rolloutEnabled: true,
      configured: true,
      draftConsent: { enabled: true, require_external_content_consent: true, policy_version: 3 },
      publishedConsent: null,
      publishedConfigured: false,
    });
    expect(draft.primary).toBe("Unpublished changes");
    expect(draft.publishedLabel).toBe("Turned off");
  });

  it("offers a published https page and keeps other addresses out", () => {
    const choices = policyPageChoices([
      { title: "Privacy", path: "/privacy", published: true },
      { title: "Draft policy", path: "/draft-privacy", published: false },
    ], "https://example.com");
    expect(choices).toEqual([{ label: "Privacy", url: "https://example.com/privacy" }]);
    expect(policyPageChoices([{ title: "Privacy", path: "/privacy", published: true }], "http://localhost:3000")).toEqual([]);
  });

  it("maps overview status into business language", () => {
    expect(privacyOverviewStatusLabel({
      status: "Configured but rollout inactive",
      published_pages: [{ title: "Contact" }],
      draft_pages: [],
    })).toBe("Pending activation");
    expect(privacyOverviewStatusLabel({ status: "Not detected", published_pages: [], draft_pages: [] })).toBe("Not detected");
    expect(privacyOverviewStatusLabel({
      status: "Protected",
      published_pages: [],
      draft_pages: [{ title: "Visit" }],
    })).toBe("Unpublished changes");
  });

  it("keeps presets in the draft and does not treat a valid ID as verified", () => {
    const maximum = privacyPresetDraft("maximum_privacy", { policy_version: 4, privacy_policy_url: "https://example.com/privacy" });
    expect(maximum.preset).toBe("maximum_privacy");
    expect(maximum.ga4_enabled).toBe(false);
    expect(maximum.external_media_mode).toBe("load_once");
    expect(maximum.offer_marketing).toBe(false);
    const marketing = privacyPresetDraft("marketing_enabled", {});
    expect(marketing.ga4_enabled).toBe(false);
    expect(marketing.offer_marketing).toBe(true);
    expect(validGa4MeasurementId("G-ABC1234")).toBe(true);
    expect(validGa4MeasurementId("https://www.googletagmanager.com/gtag/js")).toBe(false);
    expect(marketingProviderStatus({ restricted: true, draftId: "G-ABC1234", draftEnabled: true, publishedEnabled: true, rolloutEnabled: true })).toBe("Restricted");
    expect(marketingProviderStatus({ restricted: false, draftId: "G-ABC1234", draftEnabled: true, publishedEnabled: false, rolloutEnabled: false })).toBe("Pending publication");
    expect(marketingProviderStatus({ restricted: false, draftId: "", draftEnabled: false, publishedEnabled: false, rolloutEnabled: false })).toBe("Not configured");
    expect(marketingProviderStatus({ restricted: false, draftId: "G-ABC1234", draftEnabled: true, publishedEnabled: true, providerRollout: true, privacyRollout: true })).toBe("Tracking enabled");
    expect(marketingProviderStatus({ restricted: false, draftId: "G-ABC1234", draftEnabled: true, publishedEnabled: true, rolloutEnabled: true })).not.toBe("Verified");
    const help = JSON.stringify(PRIVACY_HELP_SECTIONS);
    expect(help).toContain("15 Dec 2026");
    expect(help).toContain("https://support.google.com/analytics/answer/9304153");
    expect(help).toContain("A therapy practice");
    expect(help).not.toMatch(/legally compliant|guaranteed ROAS/i);
  });
});
