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
    title: "Support",
    body: [
      "Contact Schedulaa support.",
    ],
  },
];
