export function privacyConsentDraftPayload(form) {
  const protect = Boolean(form.enabled);
  return {
    privacy_consent: {
      schema_version: 1,
      policy_version: Number(form.policyVersion) || 1,
      enabled: protect,
      require_external_content_consent: protect,
      privacy_policy_url: String(form.privacyUrl || "").trim(),
      cookie_policy_url: String(form.cookieUrl || "").trim(),
    },
  };
}

export function privacyActivationFromStored(consent) {
  return Boolean(consent && consent.enabled && consent.require_external_content_consent);
}

export function privacyManagerPresentation({
  rolloutEnabled,
  configured,
  draftConsent,
  publishedConsent,
  publishedConfigured,
}) {
  const draftOn = privacyActivationFromStored(configured ? draftConsent : null);
  const publishedOn = privacyActivationFromStored(publishedConfigured ? publishedConsent : null);
  const differs = Boolean(configured) && JSON.stringify(draftConsent || null) !== JSON.stringify(publishedConsent || null);
  const liveActive = publishedOn && rolloutEnabled;
  let primary = "Turned off";
  if (liveActive && differs) primary = "Unpublished changes";
  else if (liveActive) primary = "Active";
  else if ((draftOn || publishedOn) && !rolloutEnabled) primary = "Pending activation";
  else if (differs) primary = "Unpublished changes";
  else if (draftOn) primary = "Draft saved";

  let draftLabel = "Turned off";
  if (configured && differs) draftLabel = "Unpublished changes";
  else if (draftOn && !rolloutEnabled) draftLabel = "Pending activation";
  else if (draftOn) draftLabel = "Draft saved";

  let publishedLabel = "Turned off";
  if (publishedOn && rolloutEnabled) publishedLabel = "Active";
  else if (publishedOn) publishedLabel = "Pending activation";

  return {
    primary,
    draftLabel,
    publishedLabel,
    rolloutNote: rolloutEnabled ? "" : "You can configure and preview your settings now. Live protection is not yet active.",
  };
}

export function policyPageChoices(pages, publicSiteUrl) {
  let origin = "";
  try {
    const url = new URL(String(publicSiteUrl || ""));
    if (url.protocol !== "https:") return [];
    origin = url.origin;
  } catch {
    return [];
  }
  return (Array.isArray(pages) ? pages : []).flatMap((page) => {
    if (!page || page.published === false) return [];
    const rawPath = String(page.path || (page.slug ? `/${String(page.slug).replace(/^\/+/, "")}` : "")).trim();
    if (!rawPath) return [];
    try {
      const url = new URL(rawPath.startsWith("/") ? rawPath : `/${rawPath}`, origin);
      if (url.protocol !== "https:") return [];
      return [{ label: page.title || rawPath, url: url.toString() }];
    } catch {
      return [];
    }
  });
}

export function privacyOverviewStatusLabel(row) {
  const published = Array.isArray(row?.published_pages) ? row.published_pages : [];
  const draft = Array.isArray(row?.draft_pages) ? row.draft_pages : [];
  if (row?.status === "Protected" && published.length === 0 && draft.length > 0) return "Unpublished changes";
  if (row?.status === "Protected") return "Active";
  if (row?.status === "Configured but rollout inactive") return "Pending activation";
  if (row?.status === "Not configured") return "Turned off";
  if (row?.status === "Unknown") return "Unknown";
  return "Not detected";
}

export const PRIVACY_HELP_SECTIONS = [
  {
    title: "Essential website features",
    body: [
      "Booking, availability, forms, sign-in, basket, checkout, and payment stay available. Visitors are not asked to turn those off.",
    ],
  },
  {
    title: "External media",
    body: [
      "When privacy controls are on, Google Maps, YouTube, and Vimeo stay hidden until a visitor allows them.",
      "Accept all allows only external media. A category that is not shown stays off.",
    ],
  },
  {
    title: "What visitors see",
    body: [
      "The notice uses this website's colors, type, and corner shape. It does not add a font or a Schedulaa logo.",
      "On a computer it sits clear of the chatbot and the review button. On a phone it is a short sheet. After a choice, only Privacy & Cookies remains.",
      "Closing the notice hides it for this visit. It does not save a choice. Load once shows that item until the visitor leaves or withdraws permission. Always allow saves external media for 180 days.",
    ],
  },
  {
    title: "Policy version",
    body: [
      "Request consent again asks visitors who already chose to choose again after you publish. Saving a link, a toggle, or another website setting does not change the version.",
    ],
  },
  {
    title: "What this does not certify",
    body: [
      "These controls do not decide whether a website meets a privacy law. Policy wording and the business's own obligations stay with the business.",
    ],
  },
  {
    title: "Analytics and marketing",
    body: [
      "Analytics appears only after website analytics is published and privacy controls are on. It helps understand how visitors use the site. If a visitor allows it, a booking completed during that visit can be counted with the visit. An earlier choice that did not include this is not changed. External media permission does not turn analytics on. Accept all grants only the categories shown at that time.",
      "Traffic is stored as a source and a channel, such as Google / Organic or Instagram / Campaign. Campaign names, raw links, and free-form text are not kept. A visit from before the visitor allows analytics is not reconstructed.",
      "Visitor # numbers are labels for people on the site at that moment. They are not a lasting identity.",
      "Marketing, ads, and booking revenue are not part of this report.",
    ],
  },
  {
    title: "Privacy presets",
    body: [
      "Maximum Privacy keeps native analytics, live visitors, booking attribution, Google Analytics, Google Ads, and Meta off. External media can load once for that view. It does not save Always allow, and an older allowance does not turn it back on.",
      "Balanced Privacy can ask for external media, Schedulaa website analytics, and booking conversion. It does not turn analytics on or publish the website for you, and it does not add Google Analytics, Google Ads, or Meta.",
      "Marketing Enabled makes Google Analytics, Google Ads, and Meta available to configure. Choosing it does not run them. Each one still needs a valid ID, a published setting, visitor permission, and an eligible business.",
      "Custom is any mix you edit yourself. It cannot skip visitor permission or the limit for healthcare, therapy, and uncertain businesses. There is no unrestricted mode.",
      "Schedulaa does not buy ads. A preset is not a statement that the website meets a privacy law.",
    ],
  },
  {
    title: "Marketing integrations",
    steps: [
      "Open Marketing Integrations on this page.",
      "Choose the service and paste only the ID or conversion label from that service. Schedulaa does not ask for an ad account password.",
      "Save the draft. Publishing the website is a separate step. A visitor still has to allow the matching category.",
    ],
    body: [
      "Not configured means no ID is saved. Draft means an ID is saved and not ready to publish. Pending publication means the draft is valid and the published site still has it off. Configured means it is published while the platform switch is off. Tracking enabled means Schedulaa's gates can run the browser tag after a visitor allows it. Provider receipt unverified means Google or Meta has not confirmed an event. A valid ID is not verification, and this screen never says verified.",
      "Google Analytics uses a measurement ID that looks like G-XXXXXXXX and Google's basic consent mode. It is separate from Schedulaa's own analytics. It is not loaded in the booking frame, the manager, or the customer portal.",
      "Google Ads can record a confirmed booking and one eligible payment. A Book click or a confirmation page is not a conversion. The browser tag cannot adjust a refund at Google.",
      "Meta uses one pixel for Facebook and Instagram. A deposit and the rest of the payment are one purchase, not two. Schedulaa does not send a server event to Meta.",
    ],
    links: [
      { label: "Google Analytics measurement ID", href: "https://support.google.com/analytics/answer/9304153" },
      { label: "Google basic consent mode", href: "https://developers.google.com/tag-platform/security/guides/consent" },
      { label: "Google Ads conversion tag", href: "https://support.google.com/google-ads/answer/7548399" },
      { label: "Meta Pixel getting started", href: "https://developers.facebook.com/docs/meta-pixel/get-started" },
    ],
  },
  {
    title: "Common questions",
    body: [
      "Does choosing a preset turn on ads? No. It only changes the draft. Publishing is a separate step.",
      "Does an older visitor choice cover Google Analytics, Google Ads, or Meta? No. A new purpose needs a new choice.",
      "Does Schedulaa website analytics allow marketing? No. A booking measurement choice does not allow ads.",
      "Does a saved ID start tracking? No. The ID, a published setting, the platform switch, the business type, and the visitor's choice all have to allow it.",
      "What does withdrawal do? It stops later browser dispatch, drops queued provider events in this browser, and clears the marketing keys stored here. It does not erase data that Google or Meta may already have.",
      "Why is a beauty salon different from a medspa? Salon, brow, lash, hair, barber, and nail businesses are ordinary beauty. Medspa, healthcare, psychotherapy, dental, and physiotherapy stay restricted. An unknown or general business is not treated as eligible for ads.",
      "What did Schedulaa check? It checks the ID shape, that the draft is unpublished until you publish, and that a restricted business cannot save a third-party tag. Google or Meta still has to show the event in their own account.",
      "Why can a report show 40% conversion, 6 booking starts, 4 confirmed bookings, and 60% abandonment together? Those are different groups. 40% is 4 converted visits out of 10 measured visits, not 4 divided by 6.",
    ],
  },
  {
    title: "Examples",
    body: [
      "A therapy practice sees third-party marketing as unavailable. Maximum Privacy is the recommendation. Booking still works.",
      "A beauty salon uses Schedulaa website analytics only. Google Analytics, Google Ads, and Meta stay off.",
      "A salon that advertises on Instagram can save a Meta pixel as a draft. Nothing runs until it is published and a visitor allows marketing.",
      "A contractor with Google Ads can measure a confirmed booking. A Book click is not a conversion, and Schedulaa does not buy the ads.",
      "A business with no ad account can use Maximum Privacy or Balanced Privacy. An ad account is not required.",
    ],
  },
  {
    title: "Support",
    body: [
      "Contact Schedulaa support. Official Google and Meta articles were reviewed on 15 Dec 2026. Schedulaa does not copy their setup screens.",
    ],
  },
];

export const PRIVACY_PRESET_CARDS = [
  {
    id: "maximum_privacy",
    title: "Maximum Privacy",
    body: "Keep optional tracking off.",
    recommended: "A good fit when you do not want analytics or ads on this website.",
    tooltip: "External media can still load once for that view. Booking is unchanged. This is not a legal certificate.",
  },
  {
    id: "balanced",
    title: "Balanced Privacy",
    body: "Ask visitors before Schedulaa analytics.",
    recommended: "Visit and booking numbers without Google or Meta. Saving this does not turn analytics on.",
    tooltip: "You still publish the analytics setting separately. Nothing is measured until a visitor allows it.",
  },
  {
    id: "marketing_enabled",
    title: "Marketing Enabled",
    body: "Allow Google and Meta to be configured.",
    recommended: "For a business that already advertises and wants to measure bookings.",
    tooltip: "Choosing this does not buy ads and does not start a tag. Each service still needs its own ID, publish, and visitor permission.",
  },
  {
    id: "custom",
    title: "Custom",
    body: "Choose each setting yourself.",
    recommended: "When another preset is close but not right.",
    tooltip: "Custom cannot turn on a provider the business type does not allow, and it cannot skip visitor permission.",
  },
];

export const MARKETING_PROVIDER_CARDS = [
  { id: "ga4", title: "Google Analytics", body: "A measurement ID for this website only." },
  { id: "google_ads", title: "Google Ads", body: "A conversion ID and label for confirmed bookings and eligible payments." },
  { id: "meta", title: "Meta", body: "One pixel for Facebook and Instagram." },
];

export function validGa4MeasurementId(value) {
  return /^G-[A-Z0-9]{4,12}$/.test(String(value || "").trim());
}

export function validAdsConversionId(value) {
  return /^AW-\d{6,12}$/.test(String(value || "").trim());
}

export function validAdsConversionLabel(value) {
  return /^[A-Za-z0-9_-]{1,64}$/.test(String(value || "").trim());
}

export function validMetaPixelId(value) {
  return /^\d{8,20}$/.test(String(value || "").trim());
}

export function privacyPresetDraft(preset, current = {}) {
  const shared = {
    schema_version: 1,
    policy_version: Number(current.policy_version) || 1,
    privacy_policy_url: String(current.privacy_policy_url || ""),
    cookie_policy_url: String(current.cookie_policy_url || ""),
    ga4_measurement_id: "",
    ga4_enabled: false,
    ads_conversion_id: "",
    ads_conversion_label: "",
    ads_enabled: false,
    meta_pixel_id: "",
    meta_enabled: false,
    offer_native_analytics: false,
    offer_booking_conversion: false,
    offer_third_party_analytics: false,
    offer_marketing: false,
    enabled: true,
    require_external_content_consent: preset !== "maximum_privacy",
    external_media_mode: preset === "maximum_privacy" ? "load_once" : "optional",
    preset,
  };
  if (preset === "balanced" || preset === "marketing_enabled") {
    shared.offer_native_analytics = true;
    shared.offer_booking_conversion = true;
  }
  if (preset === "marketing_enabled") {
    shared.offer_third_party_analytics = true;
    shared.offer_marketing = true;
  }
  if (preset === "custom") {
    return {
      ...shared,
      ...current,
      preset: "custom",
      enabled: current.enabled !== undefined ? Boolean(current.enabled) : false,
      require_external_content_consent: current.require_external_content_consent !== undefined ? Boolean(current.require_external_content_consent) : false,
      external_media_mode: current.external_media_mode || "off",
      ga4_enabled: false,
      ads_enabled: false,
      meta_enabled: false,
    };
  }
  return shared;
}

export function presetChangeSummary(preset) {
  const card = PRIVACY_PRESET_CARDS.find((item) => item.id === preset);
  return [
    card ? card.body : "",
    "This saves a draft. The published website does not change until you publish.",
    "Visitor permission is not reused for a new purpose.",
  ].filter(Boolean);
}

export function marketingProviderStatus({ restricted, draftId, draftEnabled, publishedEnabled, rolloutEnabled, providerRollout, privacyRollout, invalid }) {
  if (invalid) return "Error";
  if (restricted) return "Restricted";
  if (!draftId && !publishedEnabled) return "Not configured";
  const tracking = Boolean(providerRollout ?? rolloutEnabled) && Boolean(privacyRollout ?? rolloutEnabled);
  if (publishedEnabled && tracking) return "Tracking enabled";
  if (publishedEnabled) return "Configured";
  if (draftId && draftEnabled) return "Pending publication";
  if (draftId && !draftEnabled) return "Disabled";
  return "Draft";
}

export function marketingReceiptLabel(status) {
  if (!status || status === "Not configured" || status === "Restricted" || status === "Error") return "";
  return "Provider receipt unverified";
}
