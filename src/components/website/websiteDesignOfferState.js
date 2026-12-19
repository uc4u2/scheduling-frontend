export const websiteDesignPrimaryButtonSx = {
  bgcolor: "#c2410c",
  color: "#fff",
  "&:hover": { bgcolor: "#9a3412" },
  "&.Mui-disabled": { bgcolor: "#e2e8f0", color: "#475569" },
};

export function isWebsiteDesignOfferActive(offer, now = Date.now()) {
  if (offer?.status !== "active" || offer?.paid_at) return false;
  const stripeExpiry = offer.stripe_expires_at ? new Date(offer.stripe_expires_at).getTime() : null;
  const savedUntil = offer.saved_until ? new Date(offer.saved_until).getTime() : null;
  if (stripeExpiry && stripeExpiry <= now) return false;
  return !(!stripeExpiry && savedUntil && savedUntil <= now);
}

export function websiteDesignServiceBenefits(benefits = [], commitments = {}) {
  return benefits.filter((item) => {
    if (commitments.website_design_revision_rounds != null && /revision rounds?/i.test(item)) return false;
    if (commitments.website_design_domain_connection_assistance != null && /domain connection assistance/i.test(item)) return false;
    if (commitments.website_design_products_limit != null && /services and products setup|products or services/i.test(item)) return false;
    return true;
  });
}

export function countAvailableWebsiteDesignAssignments(assignments, savedOffer, now = Date.now()) {
  const seen = new Set();
  const savedOffers = Array.isArray(savedOffer) ? savedOffer : [savedOffer];
  return (assignments || []).filter((assignment) => {
    const promotion = assignment?.promotion;
    if (assignment.status !== "available" || !promotion) return false;
    const expiresAt = promotion.expires_at ? new Date(promotion.expires_at).getTime() : null;
    if (expiresAt && expiresAt <= now) return false;
    if (promotion.max_redemptions != null && (promotion.stripe_times_redeemed || 0) >= promotion.max_redemptions) return false;
    const identity = promotion.promotion_identity || promotion.id;
    if (!identity || seen.has(identity)) return false;
    if (savedOffers.some((saved) => saved && (saved.paid_at || saved.status === "redeemed" || saved.status === "purchased") && saved.service_key && saved.service_key === promotion.service_key)) return false;
    if (savedOffers.some((saved) => isWebsiteDesignOfferActive(saved, now) && saved.promotion_identity && saved.promotion_identity === promotion.promotion_identity && (!saved.service_key || !promotion.service_key || saved.service_key === promotion.service_key))) return false;
    seen.add(identity);
    return true;
  }).length;
}

export function websiteDesignOfferWindowLabel(offer) {
  if (!offer) return null;
  if (offer.stripe_expires_at) return { label: "Offer expires", value: offer.stripe_expires_at, isStripeExpiry: true };
  if (offer.expires_at) return { label: "Offer expires", value: offer.expires_at, isStripeExpiry: true };
  if (offer.saved_until) return { label: "Saved until", value: offer.saved_until, isStripeExpiry: false };
  return null;
}

export function websiteDesignPromotionErrorMessage(errorCode, fallback = "That promo code is unavailable for Website Design.") {
  if (errorCode === "promotion_validation_unavailable") {
    return "We could not verify that promo code right now. Please try again shortly.";
  }
  if (errorCode === "promotion_unavailable") {
    return "That promo code is unavailable for Website Design. You can try another code or continue at the regular price.";
  }
  return fallback;
}

export function formatWebsiteDesignMoney(amount, currency = "usd") {
  if (amount == null) return "—";
  const value = Number(amount) / 100;
  if (!Number.isFinite(value)) return "—";
  const minimumFractionDigits = Number.isInteger(value) ? 0 : 2;
  const normalizedCurrency = String(currency || "usd").toUpperCase();
  const number = new Intl.NumberFormat(undefined, {
    minimumFractionDigits,
    maximumFractionDigits: 2,
  }).format(value);
  if (normalizedCurrency === "USD") return `US$${number}`;
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: normalizedCurrency,
    currencyDisplay: "code",
    minimumFractionDigits,
    maximumFractionDigits: 2,
  }).format(value);
}
