import { api as apiClient } from "./api";
import { normalizeCurrency } from "./currency";
import { CartTypes, CartErrorCodes, postCartMessage } from "./cart";

const CHECKOUT_SESSION_KEY = "checkout_stripe_session_id";
const PENDING_CHECKOUT_KEY = "checkout_pending_checkout_id";
const CAPACITY_CANCEL_TOKEN_KEY = "checkout_capacity_cancel_token";
const PRODUCT_ORDER_KEY = "checkout_product_order_id";
const CHECKOUT_REQUEST_PREFIX = "schedulaa_checkout_request:";

const normalizePolicyMode = (mode) => {
  const value = (mode || "pay").toLowerCase();
  return ["pay", "deposit", "capture"].includes(value) ? value : "pay";
};

const ensureArray = (value) => (Array.isArray(value) ? value : []);

const coerceNumber = (value) => {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseProductId = (item) => {
  const direct = coerceNumber(item?.product_id);
  if (direct) return direct;
  const fromId = typeof item?.id === "string" ? item.id.replace(/^product-/, "") : null;
  return coerceNumber(fromId);
};

const normalizeCountryCode = (value) => {
  const token = String(value || "").trim().toUpperCase();
  if (!token) return "";
  if (token === "CA" || token === "CANADA") return "CA";
  if (token === "US" || token === "USA" || token === "UNITED STATES" || token === "UNITED STATES OF AMERICA") return "US";
  if (/^[A-Z]{2}$/.test(token)) return token;
  return "";
};

const collectAddonIds = (item) => {
  const ids = ensureArray(item?.addon_ids || (item?.addons || []).map((addon) => addon?.id));
  return ids
    .map((id) => coerceNumber(id))
    .filter((id) => id != null && id > 0);
};

const sanitizeMetadata = (metadata) => {
  if (!metadata || typeof metadata !== "object") return undefined;
  const entries = Object.entries(metadata)
    .filter(([key, value]) =>
      typeof key === "string" && key.trim() && (value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    )
    .map(([key, value]) => [key.trim(), value]);
  if (!entries.length) return undefined;
  return Object.fromEntries(entries);
};

export const CHECKOUT_SESSION_STORAGE_KEY = CHECKOUT_SESSION_KEY;
export const PENDING_CHECKOUT_STORAGE_KEY = PENDING_CHECKOUT_KEY;
export const PRODUCT_ORDER_STORAGE_KEY = PRODUCT_ORDER_KEY;

const createRequestUuid = () => {
  if (typeof window !== "undefined" && typeof window.crypto?.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (token) => {
    const value = Math.floor(Math.random() * 16);
    const nibble = token === "x" ? value : (value & 0x3) | 0x8;
    return nibble.toString(16);
  });
};

export const getOrCreateCheckoutRequestKey = ({ scope, fingerprint }) => {
  const storageKey = `${CHECKOUT_REQUEST_PREFIX}${scope || "public"}`;
  try {
    const existing = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    if (existing?.fingerprint === fingerprint && typeof existing?.key === "string") {
      return existing.key;
    }
    const key = createRequestUuid();
    sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, key, state: "ready" }));
    return key;
  } catch (_error) {
    return "";
  }
};

export const clearCheckoutRequestKey = ({ scope }) => {
  try {
    sessionStorage.removeItem(`${CHECKOUT_REQUEST_PREFIX}${scope || "public"}`);
  } catch {
    /* ignore storage errors */
  }
};

export const buildHostedCheckoutPayload = ({
  cartItems,
  policyMode = "pay",
  currency,
  clientName,
  clientEmail,
  clientPhone,
  productDelivery,
  selectedShippingRateSnapshot,
  selectedRateId,
  shippingRateQuoteToken,
  manualShippingEstimateToken,
  checkoutRequestKey,
  shippingAddressVerificationToken,
  importChargesAcknowledged,
  importChargesNoticeVersion,
  importChargesAcknowledgementQuotePublicId,
  importChargesAcknowledgementDestinationCountry,
  importChargesAcknowledgementCartFingerprint,
  importChargesAcknowledgementCustomsHash,
  cardOnFileConsent,
  metadata,
}) => {
  const itemsPayload = [];

  ensureArray(cartItems).forEach((item) => {
    const itemType = (item?.type || CartTypes.SERVICE).toLowerCase();

    if (itemType === CartTypes.PRODUCT) {
      const productId = parseProductId(item);
      const quantity = Math.max(1, coerceNumber(item?.quantity) || 1);
      if (!productId || quantity <= 0) {
        throw new Error("Invalid product entry in cart.");
      }
      itemsPayload.push({
        type: "product",
        product_id: productId,
        ...(item?.variant_id != null ? { variant_id: Number(item.variant_id) } : {}),
        quantity,
      });
      return;
    }

    if (itemType === CartTypes.PACKAGE) {
      const templateId = coerceNumber(item?.package_template_id);
      const quantity = Math.max(1, coerceNumber(item?.quantity) || 1);
      if (!templateId || quantity <= 0) {
        throw new Error("Invalid package entry in cart.");
      }
      itemsPayload.push({
        type: "package",
        package_template_id: templateId,
        quantity,
      });
      return;
    }

    const serviceId = coerceNumber(item?.service_id);
    const artistId = coerceNumber(item?.artist_id);
    const date = item?.date || item?.local_date;
    const startTime = item?.start_time || item?.local_time || item?.time;
    const endTime = typeof item?.end_time === "string" ? item.end_time.trim() : "";
    const startUtc = typeof item?.start_utc === "string" ? item.start_utc.trim() : "";
    const endUtc = typeof item?.end_utc === "string" ? item.end_utc.trim() : "";
    const availabilityId = coerceNumber(item?.availability_id);
    const timezone = typeof item?.timezone === "string" ? item.timezone.trim() : "";

    if (!serviceId || !artistId || !date || !startTime) {
      throw new Error("Service items must include service, provider, date, and start time.");
    }

    const entry = {
      type: "service",
      service_id: serviceId,
      artist_id: artistId,
      date,
      start_time: startTime,
    };
    if (endTime) {
      entry.end_time = endTime;
    }
    if (startUtc) {
      entry.start_utc = startUtc;
    }
    if (endUtc) {
      entry.end_utc = endUtc;
    }
    if (availabilityId != null) {
      entry.availability_id = availabilityId;
    }
    if (timezone) {
      entry.timezone = timezone;
    }
    const clientPackageId = coerceNumber(item?.client_package_id);
    if (clientPackageId) {
      entry.client_package_id = clientPackageId;
      if (item.recurrence_token) entry.recurrence_token = item.recurrence_token;
    }

    const addonIds = collectAddonIds(item);
    if (addonIds.length) {
      entry.addon_ids = addonIds;
    }

    const linePrice = coerceNumber(item?.price ?? item?.line_price);
    const normalizedLinePrice = clientPackageId ? 0 : linePrice;
    if (normalizedLinePrice != null && normalizedLinePrice >= 0) {
      entry.line_price = Number(normalizedLinePrice.toFixed(2));
    }

    const tipAmount = coerceNumber(item?.tip_amount ?? item?.tip);
    if (tipAmount != null && tipAmount > 0) {
      entry.tip_amount = Number(tipAmount.toFixed(2));
    } else {
      entry.tip_amount = 0;
    }

    const couponCode =
      !clientPackageId && item?.couponApplied && item?.coupon?.code
        ? String(item.coupon.code).trim()
        : null;
    if (couponCode) {
      entry.coupon_code = couponCode;
    }

    itemsPayload.push(entry);
  });

  const serviceCount = itemsPayload.filter((entry) => (entry.type || "service") === "service").length;
  const productCount = itemsPayload.filter((entry) => entry.type === "product").length;
  const packageCount = itemsPayload.filter((entry) => entry.type === "package").length;
  if ((serviceCount && productCount) || (packageCount && (serviceCount || productCount))) {
    const err = new Error("Services and retail products must be checked out separately. Please complete one checkout before starting another.");
    err.code = CartErrorCodes.MIXED_TYPES;
    throw err;
  }

  if (!itemsPayload.length) {
    throw new Error("Cart is empty.");
  }

  const normalizedCurrency = normalizeCurrency(currency);
  const effectivePolicyMode = productCount > 0 || packageCount > 0
    ? "pay"
    : normalizePolicyMode(policyMode);
  const payload = {
    items: itemsPayload,
    policy: { mode: effectivePolicyMode },
  };

  if (productCount > 0 && checkoutRequestKey) {
    payload.checkout_request_key = String(checkoutRequestKey).trim();
  }

  if (normalizedCurrency) {
    payload.currency = normalizedCurrency;
  }
  if (clientName) {
    payload.client_name = clientName;
  }
  if (clientEmail) {
    payload.client_email = clientEmail;
  }
  if (clientPhone) {
    payload.client_phone = clientPhone;
  }

  if (productCount > 0 && productDelivery && typeof productDelivery === "object") {
    const method = String(productDelivery.delivery_method || "pickup").toLowerCase();
    if (["pickup", "shipping", "local_delivery"].includes(method)) {
      payload.delivery_method = method;
    }
    if (productDelivery.pickup_instructions) {
      payload.pickup_instructions = String(productDelivery.pickup_instructions).trim();
    }
    if (productDelivery.shipping && typeof productDelivery.shipping === "object") {
      const shipping = {};
      const fields = [
        "name",
        "phone",
        "address1",
        "address2",
        "city",
        "region",
        "postal_code",
        "country",
        "instructions",
      ];
      fields.forEach((field) => {
        let value = productDelivery.shipping[field];
        if (field === "country") {
          value = normalizeCountryCode(value);
        }
        if (value != null && String(value).trim()) {
          shipping[field] = String(value).trim();
        }
      });
      if (Object.keys(shipping).length) {
        payload.shipping = shipping;
      }
    }
  }

  if (productCount > 0 && selectedShippingRateSnapshot && typeof selectedShippingRateSnapshot === "object") {
    const normalized = {
      rate_id: selectedShippingRateSnapshot.rate_id || selectedShippingRateSnapshot.id || null,
      carrier: selectedShippingRateSnapshot.carrier || null,
      service: selectedShippingRateSnapshot.service || null,
    };
    const amountCents = coerceNumber(
      selectedShippingRateSnapshot.amount_cents != null
        ? selectedShippingRateSnapshot.amount_cents
        : selectedShippingRateSnapshot.amount != null
          ? Number(selectedShippingRateSnapshot.amount) * 100
          : null
    );
    const currency = String(selectedShippingRateSnapshot.currency || "").trim().toUpperCase();
    if (amountCents && amountCents > 0) {
      payload.selected_shipping_rate_snapshot = {
        rate_id: normalized.rate_id || undefined,
        carrier: normalized.carrier || undefined,
        service: normalized.service || undefined,
        amount_cents: Math.round(amountCents),
        amount: Number((Math.round(amountCents) / 100).toFixed(2)),
        currency: currency || undefined,
        delivery_days:
          selectedShippingRateSnapshot.delivery_days != null
            ? Number(selectedShippingRateSnapshot.delivery_days)
            : undefined,
      };
    }
  }

  if (productCount > 0 && selectedRateId) {
    payload.selected_rate_id = String(selectedRateId).trim();
  }

  if (productCount > 0 && shippingRateQuoteToken) {
    payload.shipping_rate_quote_token = String(shippingRateQuoteToken).trim();
  }

  if (productCount > 0 && manualShippingEstimateToken) {
    payload.manual_shipping_estimate_token = String(manualShippingEstimateToken).trim();
  }

  if (productCount > 0 && shippingAddressVerificationToken) {
    payload.shipping_address_verification_token = String(shippingAddressVerificationToken).trim();
  }

  if (productCount > 0) {
    if (importChargesAcknowledged === true) {
      payload.import_charges_acknowledged = true;
    }
    if (importChargesNoticeVersion) {
      payload.import_charges_notice_version = String(importChargesNoticeVersion).trim();
    }
    if (importChargesAcknowledgementQuotePublicId) {
      payload.import_charges_acknowledgement_quote_public_id = String(importChargesAcknowledgementQuotePublicId).trim();
    }
    if (importChargesAcknowledgementDestinationCountry) {
      payload.import_charges_acknowledgement_destination_country = normalizeCountryCode(importChargesAcknowledgementDestinationCountry);
    }
    if (importChargesAcknowledgementCartFingerprint) {
      payload.import_charges_acknowledgement_cart_fingerprint = String(importChargesAcknowledgementCartFingerprint).trim();
    }
    if (importChargesAcknowledgementCustomsHash) {
      payload.import_charges_acknowledgement_customs_hash = String(importChargesAcknowledgementCustomsHash).trim();
    }
  }

  const cleanedMetadata = sanitizeMetadata(metadata);
  if (cleanedMetadata) {
    payload.metadata = cleanedMetadata;
  }

  if (
    normalizePolicyMode(policyMode) === "capture" &&
    cardOnFileConsent &&
    typeof cardOnFileConsent === "object" &&
    cardOnFileConsent.accepted === true
  ) {
    payload.card_on_file_consent = {
      accepted: true,
      policy_version: cardOnFileConsent.policy_version || undefined,
      policy_text_hash: cardOnFileConsent.policy_text_hash || undefined,
    };
  }

  return payload;
};

export const storeCheckoutContext = ({ sessionId, pendingCheckoutId, productOrderId, capacityCancelToken }) => {
  try {
    if (sessionId) {
      sessionStorage.setItem(CHECKOUT_SESSION_KEY, sessionId);
    }
    if (pendingCheckoutId) {
      sessionStorage.setItem(PENDING_CHECKOUT_KEY, String(pendingCheckoutId));
      if (capacityCancelToken) sessionStorage.setItem(CAPACITY_CANCEL_TOKEN_KEY, capacityCancelToken);
      else sessionStorage.removeItem(CAPACITY_CANCEL_TOKEN_KEY);
    }
    if (productOrderId) {
      sessionStorage.setItem(PRODUCT_ORDER_KEY, String(productOrderId));
    }
  } catch {
    /* ignore storage errors */
  }
};

export const clearCheckoutContext = () => {
  try {
    sessionStorage.removeItem(CHECKOUT_SESSION_KEY);
    sessionStorage.removeItem(PENDING_CHECKOUT_KEY);
    sessionStorage.removeItem(CAPACITY_CANCEL_TOKEN_KEY);
    sessionStorage.removeItem(PRODUCT_ORDER_KEY);
  } catch {
    /* ignore storage errors */
  }
};

const resolveTargetWindow = () => {
  try {
    const params = new URLSearchParams(window.location.search || "");
    const isEmbedded = params.get("embed") === "1" || window.self !== window.top;
    return isEmbedded ? window.top : window;
  } catch {
    return window;
  }
};

function isCrossOriginFrame(target) {
  try {
    return target.location.origin !== window.location.origin;
  } catch {
    return true;
  }
}

export const startHostedCheckout = async ({
  slug,
  payload,
  api = apiClient,
}) => {
  if (!slug) {
    throw new Error("Unable to determine company.");
  }
  if (!payload || typeof payload !== "object") {
    throw new Error("Checkout payload is invalid.");
  }

  const { data } = await api.post(`/public/${slug}/checkout/session`, payload, { noCompanyHeader: true });

  const sessionId =
    data?.id ||
    data?.stripe_session_id ||
    data?.session?.id ||
    data?.session_id ||
    null;
  const checkoutUrl = data?.url || data?.session?.url || data?.checkout_url;
  const pendingCheckoutId = data?.pending_checkout_id || data?.pending?.id;
  const productOrderId = data?.product_order_id || data?.order_id;

  if (!checkoutUrl || !sessionId) {
    throw new Error("Stripe Checkout URL unavailable. No charge was made.");
  }

  storeCheckoutContext({
    sessionId,
    pendingCheckoutId,
    productOrderId,
    capacityCancelToken: data?.capacity_cancel_token,
  });

  const target = resolveTargetWindow();
  if (target !== window && target === window.parent && isCrossOriginFrame(target)) {
    // Cross-origin frames cannot call Location.assign on their parent. Use
    // the same referrer-scoped channel as the cart, never a wildcard target.
    const message = { type: "schedulaa:hosted-checkout", tenantSlug: slug, href: checkoutUrl };
    if (!postCartMessage(message)) {
      throw new Error("Open checkout in a new tab to continue.");
    }
  } else {
    target.location.assign(checkoutUrl);
  }

  return {
    sessionId,
    pendingCheckoutId,
    productOrderId,
    url: checkoutUrl,
  };
};

export const getStoredPendingCheckoutId = () => {
  try {
    return sessionStorage.getItem(PENDING_CHECKOUT_KEY);
  } catch {
    return null;
  }
};

export const releasePendingCheckout = async ({ slug, reason = "user_cancelled", api = apiClient } = {}) => {
  let pendingCheckoutId = null;
  try {
    pendingCheckoutId = sessionStorage.getItem(PENDING_CHECKOUT_KEY);
  } catch {
    pendingCheckoutId = null;
  }
  if (!pendingCheckoutId) {
    return { released: false, status: "missing_id" };
  }
  if (!slug) {
    return { released: false, status: "missing_slug", pendingCheckoutId };
  }
  try {
    const capacityCancelToken = sessionStorage.getItem(CAPACITY_CANCEL_TOKEN_KEY);
    const payload = { pending_checkout_id: pendingCheckoutId, reason, ...(capacityCancelToken ? { capacity_cancel_token: capacityCancelToken } : {}) };
    const { data } = await api.post(`/public/${slug}/checkout/cancel`, payload, { noCompanyHeader: true });
    if (data?.released && (data?.package_credit_released || data?.payment_capacity_released)) {
      clearCheckoutRequestKey({ scope: slug });
    }
    if (data?.status !== "payment_capacity_active" && data?.status !== "checkout_reconciliation_required") clearCheckoutContext();
    return { ...data, pendingCheckoutId };
  } catch (error) {
    const data = error?.response?.data;
    return { released: false, status: "error", error, pendingCheckoutId,
      message: data?.status === "checkout_reconciliation_required" ? data.message : undefined };
  }
};
