import { useCallback, useEffect, useState } from "react";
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

function announceOfferChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(OFFER_CHANGED_EVENT));
}

export default function useWebsiteDesignOffer({ enabled = true } = {}) {
  const companyId = useCompanyId();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!enabled) return null;
    setLoading(true);
    try {
      const response = await api.get("/api/manager/website-design/offer");
      setData(response.data);
      setError("");
      return response.data;
    } catch (requestError) {
      setError(websiteDesignPromotionErrorMessage(requestError?.response?.data?.error, "Unable to load your Website Design offer."));
      return null;
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    // Never render a prior active company's price while the authenticated
    // company context is changing and the next tenant-scoped read is pending.
    setData(null);
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    refresh();
    if (typeof window === "undefined") return undefined;
    window.addEventListener(OFFER_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(OFFER_CHANGED_EVENT, refresh);
  }, [companyId, enabled, refresh]);

  const save = useCallback(async ({ promotionCode, designInterest } = {}) => {
    const response = await api.post("/api/manager/website-design/offer", {
      ...(promotionCode !== undefined ? { promotion_code: promotionCode } : {}),
      ...(designInterest ? { design_interest: true } : {}),
    });
    setData(response.data);
    announceOfferChange();
    return response.data;
  }, []);

  const remove = useCallback(async () => {
    const response = await api.delete("/api/manager/website-design/offer");
    setData(response.data);
    announceOfferChange();
    return response.data;
  }, []);

  const claimAssignedOffer = useCallback(async (assignmentId, { confirmReplace = false } = {}) => {
    const response = await api.post(`/api/manager/website-design/assigned-offers/${assignmentId}/claim`, {
      confirm_replace: confirmReplace,
    });
    setData(response.data);
    announceOfferChange();
    return response.data;
  }, []);

  return {
    data,
    offer: data?.offer || null,
    assignedOffers: data?.assigned_offers || [],
    package: data?.package || null,
    loading,
    error,
    refresh,
    save,
    remove,
    claimAssignedOffer,
  };
}
