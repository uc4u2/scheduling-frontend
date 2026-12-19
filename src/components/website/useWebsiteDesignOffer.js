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

function readOffer(companyId, serviceKey) {
  const key = `${companyId}:${serviceKey}`;
  if (!inFlightOfferReads.has(key)) {
    const request = api.get("/api/manager/website-design/offer", { params: { service_key: serviceKey } })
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

  const refresh = useCallback(async () => {
    if (!enabled || !companyId) return null;
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    try {
      const payload = await readOffer(companyId, serviceKey);
      if (requestVersion.current === version) {
        setData(payload);
        setResolved(true);
      }
      return payload;
    } catch (requestError) {
      if (requestVersion.current === version) {
        setData(null);
        setResolved(false);
        setError(websiteDesignPromotionErrorMessage(requestError?.response?.data?.error, "Unable to load your Website Design offer."));
      }
      return null;
    } finally {
      if (requestVersion.current === version) setLoading(false);
    }
  }, [companyId, enabled, serviceKey]);

  useEffect(() => {
    // Never render a prior active company's price while the authenticated
    // company context is changing and the next tenant-scoped read is pending.
    requestVersion.current += 1;
    setData(null);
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
    const response = await api.post("/api/manager/website-design/offer", {
      ...(promotionCode !== undefined ? { promotion_code: promotionCode } : {}),
      ...(designInterest ? { design_interest: true } : {}),
      ...(confirmReplace ? { confirm_replace: true } : {}),
    });
    if (response.data?.offer?.service_key === serviceKey) {
      setData(response.data);
      setResolved(true);
    }
    announceOfferChange();
    return response.data;
  }, [serviceKey]);

  const remove = useCallback(async () => {
    const response = await api.delete("/api/manager/website-design/offer", { params: { service_key: serviceKey } });
    setData(response.data);
    setResolved(true);
    announceOfferChange();
    return response.data;
  }, [serviceKey]);

  const claimAssignedOffer = useCallback(async (assignmentId, { confirmReplace = false } = {}) => {
    const response = await api.post(`/api/manager/website-design/assigned-offers/${assignmentId}/claim`, {
      confirm_replace: confirmReplace,
    });
    if (response.data?.offer?.service_key === serviceKey) {
      setData(response.data);
      setResolved(true);
    }
    announceOfferChange();
    return response.data;
  }, [serviceKey]);

  return {
    data,
    offer: data?.offer || null,
    assignedOffers: data?.assigned_offers || [],
    package: data?.package || null,
    loading,
    error,
    resolved,
    refresh,
    save,
    remove,
    claimAssignedOffer,
  };
}
