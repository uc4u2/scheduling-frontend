import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../utils/api";
import useCompanyId from "../../hooks/useCompanyId";
import {
  isWebsiteDesignOfferActive,
  websiteDesignOfferWindowLabel,
  websiteDesignPromotionErrorMessage,
} from "./websiteDesignOfferState";

export {
  isWebsiteDesignOfferActive,
  websiteDesignOfferWindowLabel,
  websiteDesignPromotionErrorMessage,
};

const OFFER_CHANGED_EVENT = "schedulaa:website-design-offer-changed";
// The dashboard shell, Offers page, and review dialog can mount together.
// Coalesce their tenant-scoped reads so a transition cannot create a burst of
// identical authenticated requests (or let an older response win a newer one).
const inFlightOfferReads = new Map();
const inFlightCatalogues = new Map();
const catalogueCache = new Map();
const CATALOGUE_CACHE_MS = 30000;

export function clearWebsiteDesignCatalogueCache(companyId) {
  if (companyId == null) catalogueCache.clear();
  else catalogueCache.delete(String(companyId));
}

function readCatalogue(companyId) {
  const key = String(companyId);
  const cached = catalogueCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.services);
  if (cached) catalogueCache.delete(key);
  if (!inFlightCatalogues.has(key)) {
    const request = api.get("/api/manager/website-design/services", { headers: { "X-Company-Id": String(companyId) } })
      .then((response) => {
        const services = response.data?.services || [];
        catalogueCache.set(key, { services, expiresAt: Date.now() + CATALOGUE_CACHE_MS });
        return services;
      })
      .finally(() => inFlightCatalogues.delete(key));
    inFlightCatalogues.set(key, request);
  }
  return inFlightCatalogues.get(key);
}

function readOffer(companyId, serviceKey) {
  const key = `${companyId}:${serviceKey}`;
  if (!inFlightOfferReads.has(key)) {
    const request = api.get("/api/manager/website-design/offer", { headers: { "X-Company-Id": String(companyId) }, params: { service_key: serviceKey } })
      .then((response) => response.data)
      .finally(() => inFlightOfferReads.delete(key));
    inFlightOfferReads.set(key, request);
  }
  return inFlightOfferReads.get(key);
}

function announceOfferChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OFFER_CHANGED_EVENT));
}

export default function useWebsiteDesignOffer({ enabled = true, serviceKey = "website_design_basic" } = {}) {
  const companyId = useCompanyId();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled && companyId));
  const [error, setError] = useState("");
  const [resolved, setResolved] = useState(false);
  const requestVersion = useRef(0);
  const contextKey = `${companyId || ""}:${serviceKey}:${enabled}`;
  const [dataContext, setDataContext] = useState("");
  const [notificationData, setNotificationData] = useState(null);
  const [notificationContext, setNotificationContext] = useState("");

  const refresh = useCallback(async (options = {}) => {
    if (!enabled || !companyId) return null;
    if (options.forceCatalogue) clearWebsiteDesignCatalogueCache(companyId);
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    let receivedNotifications = false;
    try {
      const [payload, services] = await Promise.all([readOffer(companyId, serviceKey), readCatalogue(companyId)]);
      if (requestVersion.current === version) {
        receivedNotifications = true;
        setNotificationData({ assignments: payload.assigned_offers || [], savedOffers: payload.saved_offers || (payload.offer ? [payload.offer] : []), services });
        setNotificationContext(contextKey);
      }
      const service = services.find((item) => item.service_key === serviceKey);
      if (!service?.available || service.original_amount == null) {
        clearWebsiteDesignCatalogueCache(companyId);
        throw new Error("Website Design price unavailable");
      }
      if (isWebsiteDesignOfferActive(payload.offer) && (payload.offer.original_amount !== service.original_amount || String(payload.offer.currency || "").toLowerCase() !== String(service.currency || "").toLowerCase())) {
        throw new Error("Saved Website Design price needs review");
      }
      const verifiedPayload = { ...payload, package: { ...payload.package, ...service } };
      if (requestVersion.current === version) {
        setData(verifiedPayload);
        setDataContext(contextKey);
        setResolved(true);
      }
      return verifiedPayload;
    } catch (requestError) {
      if (requestVersion.current === version) {
        if (!receivedNotifications) setNotificationData(null);
        setData(null);
        setDataContext(contextKey);
        setResolved(false);
        setError(websiteDesignPromotionErrorMessage(requestError?.response?.data?.error, "Unable to load your Website Design offer."));
      }
      return null;
    } finally {
      if (requestVersion.current === version) setLoading(false);
    }
  }, [companyId, enabled, serviceKey, contextKey]);

  useEffect(() => {
    // Never render a prior active company's price while the authenticated
    // company context is changing and the next tenant-scoped read is pending.
    requestVersion.current += 1;
    setData(null);
    setNotificationData(null);
    setError("");
    setResolved(false);
    if (!enabled || !companyId) {
      setLoading(false);
      return undefined;
    }
    refresh();
    if (typeof window === "undefined") return undefined;
    window.addEventListener(OFFER_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(OFFER_CHANGED_EVENT, refresh);
  }, [companyId, enabled, refresh]);

  const save = useCallback(async ({ promotionCode, designInterest, confirmReplace = false } = {}) => {
    if (!companyId) throw new Error("Website Design company is unavailable");
    const response = await api.post("/api/manager/website-design/offer", {
      ...(promotionCode !== undefined ? { promotion_code: promotionCode } : {}),
      ...(designInterest ? { design_interest: true } : {}),
      ...(confirmReplace ? { confirm_replace: true } : {}),
    }, { headers: { "X-Company-Id": String(companyId) } });
    setResolved(false);
    announceOfferChange();
    await refresh();
    return response.data;
  }, [companyId, refresh]);

  const remove = useCallback(async () => {
    if (!companyId) throw new Error("Website Design company is unavailable");
    const response = await api.delete("/api/manager/website-design/offer", { headers: { "X-Company-Id": String(companyId) }, params: { service_key: serviceKey } });
    setResolved(false);
    announceOfferChange();
    await refresh();
    return response.data;
  }, [companyId, serviceKey, refresh]);

  const claimAssignedOffer = useCallback(async (assignmentId, { confirmReplace = false } = {}) => {
    if (!companyId) throw new Error("Website Design company is unavailable");
    const response = await api.post(`/api/manager/website-design/assigned-offers/${assignmentId}/claim`, {
      confirm_replace: confirmReplace,
    }, { headers: { "X-Company-Id": String(companyId) } });
    setResolved(false);
    announceOfferChange();
    await refresh();
    return response.data;
  }, [companyId, refresh]);

  const currentData = dataContext === contextKey && resolved && !loading ? data : null;

  return {
    data: currentData,
    offer: currentData?.offer || null,
    assignedOffers: currentData?.assigned_offers || [],
    notificationAssignments: notificationContext === contextKey ? notificationData?.assignments || [] : [],
    savedOffers: notificationContext === contextKey ? notificationData?.savedOffers || [] : [],
    notificationServices: notificationContext === contextKey ? notificationData?.services || [] : [],
    package: currentData?.package || null,
    loading: loading || Boolean(enabled && companyId && dataContext !== contextKey),
    error,
    resolved: resolved && dataContext === contextKey,
    refresh,
    save,
    remove,
    claimAssignedOffer,
  };
}
