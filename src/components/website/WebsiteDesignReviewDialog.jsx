import React, { useEffect, useState } from "react";
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Link, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";
import useCompanyId from "../../hooks/useCompanyId";
import { WEBSITE_SETUP_SERVICES } from "../../landing/data/pricingCatalog";

const basicWebsiteSetup = WEBSITE_SETUP_SERVICES.items.find(({ key }) => key === "basic");

export default function WebsiteDesignReviewDialog({ open, onClose, onCheckoutStarted }) {
  const navigate = useNavigate();
  const companyId = useCompanyId();
  const [companyName, setCompanyName] = useState("");
  const [loadingCompany, setLoadingCompany] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !companyId) return undefined;
    let active = true;
    setLoadingCompany(true);
    api.get("/admin/company-profile", { params: { company_id: companyId } })
      .then(({ data }) => active && setCompanyName(String(data?.name || data?.company?.name || "").trim()))
      .catch(() => active && setCompanyName(""))
      .finally(() => active && setLoadingCompany(false));
    return () => { active = false; };
  }, [companyId, open]);

  const beginCheckout = async () => {
    setError("");
    setSubmitting(true);
    try {
      const { data } = await api.post("/api/manager/website-design/checkout");
      if (!data?.checkout_url) throw new Error("Checkout URL missing.");
      onCheckoutStarted?.();
      window.location.assign(data.checkout_url);
    } catch (requestError) {
      setError(requestError?.displayMessage || requestError?.response?.data?.message || requestError?.response?.data?.error || requestError?.message || "Unable to start secure checkout. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Let us build your website</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">This request will be created for</Typography>
          <Typography variant="subtitle1" fontWeight={800}>{loadingCompany ? <CircularProgress size={18} /> : companyName || "your active business"}</Typography>
          <Divider />
          <Stack spacing={0.5}>
            <Typography variant="h6" fontWeight={800}>{basicWebsiteSetup.name}</Typography>
            <Typography variant="h5" fontWeight={800}>{basicWebsiteSetup.price}</Typography>
            <Typography variant="body2" color="text.secondary">One-time professional setup</Typography>
          </Stack>
          <Stack component="ul" spacing={0.75} sx={{ pl: 2.5, my: 0 }}>{basicWebsiteSetup.includes.map((item) => <Typography component="li" variant="body2" key={item}>{item}</Typography>)}</Stack>
          <Alert severity="info" variant="outlined">Your Schedulaa subscription is separate. Have a promo code? Enter it at checkout.</Alert>
          <Typography variant="body2" color="text.secondary">Need a larger website? <Link component="button" type="button" onClick={() => navigate("/contact?topic=website-setup-growth")}>Talk to us about Growth or Premium setup</Link>.</Typography>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button variant="contained" onClick={beginCheckout} disabled={submitting || loadingCompany}>{submitting ? "Opening secure checkout…" : "Continue to secure checkout"}</Button>
      </DialogActions>
    </Dialog>
  );
}
