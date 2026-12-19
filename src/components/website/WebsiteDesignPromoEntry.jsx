import React, { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material";
import api from "../../utils/api";
import useWebsiteDesignOffer from "./useWebsiteDesignOffer";

export default function WebsiteDesignPromoEntry() {
  const { save } = useWebsiteDesignOffer();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [replace, setReplace] = useState(false);
  const apply = async (confirmReplace = false) => {
    setBusy(true);
    setMessage("");
    try {
      const { data } = await api.post("/api/manager/website-design/promo/validate", { code: code.trim() });
      await save({ promotionCode: code.trim(), confirmReplace });
      setReplace(false);
      setMessage(`${data.service_name} offer applied. Open that service for details.`);
      setCode("");
    } catch (failure) {
      if (failure?.response?.data?.error === "existing_saved_offer_requires_confirmation") setReplace(true);
      else setMessage("This code could not be applied. Please check it and try again.");
    } finally { setBusy(false); }
  };
  return <Stack spacing={1} sx={{ mb: 2 }}><Stack direction={{ xs: "column", sm: "row" }} spacing={1}><TextField size="small" label="Have a promo code?" value={code} onChange={(event) => setCode(event.target.value)} /><Button variant="outlined" disabled={busy || !code.trim()} onClick={() => apply()}>Apply</Button></Stack>{message ? <Alert severity="info">{message}</Alert> : null}<Dialog open={replace} onClose={() => setReplace(false)}><DialogTitle>Replace your saved offer?</DialogTitle><DialogContent>Your current promotion for this service will be replaced.</DialogContent><DialogActions><Button onClick={() => setReplace(false)}>Cancel</Button><Button disabled={busy} onClick={() => apply(true)}>Replace offer</Button></DialogActions></Dialog></Stack>;
}
