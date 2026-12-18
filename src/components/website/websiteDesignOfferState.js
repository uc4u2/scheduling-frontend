export function isWebsiteDesignOfferActive(offer, now = Date.now()) {
  if (offer?.status !== "active") return false;
  const stripeExpiry = offer.stripe_expires_at ? new Date(offer.stripe_expires_at).getTime() : null;
  const savedUntil = offer.saved_until ? new Date(offer.saved_until).getTime() : null;
  if (stripeExpiry && stripeExpiry <= now) return false;
  return !(!stripeExpiry && savedUntil && savedUntil <= now);
}

export function websiteDesignOfferWindowLabel(offer) {
  if (!offer) return null;
  if (offer.stripe_expires_at) return { label: "Offer expires", value: offer.stripe_expires_at, isStripeExpiry: true };
  if (offer.saved_until) return { label: "Saved until", value: offer.saved_until, isStripeExpiry: false };
  return null;
}
