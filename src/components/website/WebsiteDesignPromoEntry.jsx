import React, { useEffect, useRef, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material";
import api from "../../utils/api";
import useWebsiteDesignOffer from "./useWebsiteDesignOffer";
import useCompanyId from "../../hooks/useCompanyId";

export default function WebsiteDesignPromoEntry({ initialCode = "", expectedServiceKey, onOtherService, onApplied }) {
  const { save } = useWebsiteDesignOffer();
  const companyId = useCompanyId();
  const companyRef = useRef(companyId);
  const previousCompany = useRef(companyId);
  companyRef.current = companyId;
  const [code, setCode] = useState(initialCode);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [replace, setReplace] = useState(false);
  const [otherService, setOtherService] = useState(null);
  useEffect(() => {
    if (previousCompany.current !== companyId) {
      setOtherService(null); setReplace(false); setMessage(""); setCode("");
      previousCompany.current = companyId;
    }
  }, [companyId]);
  const apply = async (confirmReplace = false) => {
    if (!companyId) return;
    const initiatingCompany = companyId;
    setBusy(true);
    setMessage("");
    try {
      const { data } = await api.post("/api/manager/website-design/promo/validate", { code: code.trim() }, { headers: { "X-Company-Id": String(initiatingCompany) } });
      if (companyRef.current !== initiatingCompany) return;
      if (expectedServiceKey && data.service_key !== expectedServiceKey) {
        setOtherService(data);
        return;
      }
      await save({ promotionCode: code.trim(), confirmReplace });
      if (companyRef.current !== initiatingCompany) return;
      setReplace(false);
      setMessage(`${data.service_name} offer applied. Open that service for details.`);
      setCode("");
      onApplied?.(data.service_key);
    } catch (failure) {
      if (companyRef.current !== initiatingCompany) return;
      if (failure?.response?.data?.error === "existing_saved_offer_requires_confirmation") setReplace(true);
      else setMessage("This code could not be applied. Please check it and try again.");
    } finally { setBusy(false); }
  };
  return <Stack spacing={1} sx={{ mb: 3 }}><Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}><TextField size="small" label="Have a promo code?" placeholder="Enter promo code" InputLabelProps={{ shrink: true }} value={code} onChange={(event) => setCode(event.target.value)} /><Button variant="outlined" disabled={busy || !code.trim()} onClick={() => apply()}>Apply</Button></Stack>{message ? <Alert severity="info">{message}</Alert> : null}<Dialog open={Boolean(otherService)} onClose={() => setOtherService(null)}><DialogTitle>View the matching offer?</DialogTitle><DialogContent>This promo code is valid for {otherService?.service_name}. Would you like to view that offer?</DialogContent><DialogActions><Button onClick={() => setOtherService(null)}>Cancel</Button><Button onClick={() => { onOtherService?.(otherService.service_key, code.trim()); setOtherService(null); }}>View offer</Button></DialogActions></Dialog><Dialog open={replace} onClose={() => setReplace(false)}><DialogTitle>Replace your saved offer?</DialogTitle><DialogContent>Your current promotion for this service will be replaced.</DialogContent><DialogActions><Button onClick={() => setReplace(false)}>Cancel</Button><Button disabled={busy} onClick={() => apply(true)}>Replace offer</Button></DialogActions></Dialog></Stack>;
}
