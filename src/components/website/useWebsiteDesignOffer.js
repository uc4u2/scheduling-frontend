import { useCallback, useEffect, useState } from "react";
import api from "../../utils/api";

export default function useWebsiteDesignOffer({ enabled = true } = {}) {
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
      setError(requestError?.response?.data?.error || "Unable to load your Website Design offer.");
      return null;
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => { refresh(); }, [refresh]);

  const save = useCallback(async ({ promotionCode, designInterest } = {}) => {
    const response = await api.post("/api/manager/website-design/offer", {
      ...(promotionCode !== undefined ? { promotion_code: promotionCode } : {}),
      ...(designInterest ? { design_interest: true } : {}),
    });
    setData(response.data);
    return response.data;
  }, []);

  const remove = useCallback(async () => {
    const response = await api.delete("/api/manager/website-design/offer");
    setData(response.data);
    return response.data;
  }, []);

  return { data, offer: data?.offer || null, package: data?.package || null, loading, error, refresh, save, remove };
}
