import React, { useEffect, useState } from "react";
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Link, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";
import useCompanyId from "../../hooks/useCompanyId";
import { WEBSITE_SETUP_SERVICES } from "../../landing/data/pricingCatalog";
import { buildMarketingUrl } from "../../config/origins";
import useWebsiteDesignOffer from "./useWebsiteDesignOffer";
import WebsiteDesignCommitments from "./WebsiteDesignCommitments";
import { isWebsiteDesignOfferActive, websiteDesignOfferWindowLabel, websiteDesignPromotionErrorMessage } from "./websiteDesignOfferState";

const basicWebsiteSetup = WEBSITE_SETUP_SERVICES.items.find(({ key }) => key === "basic");
const MARKETING_CUSTOM_SETUP_URL = buildMarketingUrl("/en/contact?topic=website-setup-premium");

export default function WebsiteDesignReviewDialog({ open, onClose, onCheckoutStarted }) {
  const navigate = useNavigate();
  const companyId = useCompanyId();
  const [companyName, setCompanyName] = useState("");
  const [loadingCompany, setLoadingCompany] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { offer, package: websitePackage, loading: loadingOffer, refresh, remove } = useWebsiteDesignOffer({ enabled: open });
  const activeOffer = isWebsiteDesignOfferActive(offer) ? offer : null;
  const commitments = activeOffer?.campaign_commitments || {};
  const offerWindow = websiteDesignOfferWindowLabel(offer);
  const savedOfferNeedsReview = Boolean(offer?.status === "active" && !activeOffer);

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
      const response = requestError?.response?.data;
      if (response?.error === "saved_offer_unavailable") await refresh();
      setError(response?.message || requestError?.displayMessage || websiteDesignPromotionErrorMessage(response?.error, "Unable to start secure checkout. Please try again."));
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
            <Typography variant="h6" fontWeight={800}>{websitePackage?.name || basicWebsiteSetup.name}</Typography>
            <Typography variant="h5" fontWeight={800}>{activeOffer?.original_amount != null ? new Intl.NumberFormat(undefined, { style: "currency", currency: (activeOffer.currency || "usd").toUpperCase() }).format(activeOffer.original_amount / 100) : basicWebsiteSetup.price}</Typography>
            <Typography variant="body2" color="text.secondary">One-time professional setup</Typography>
          </Stack>
          {activeOffer ? <Alert severity="success" variant="outlined">Promotion <strong>{activeOffer.promotion_code}</strong> applied. You save {new Intl.NumberFormat(undefined, { style: "currency", currency: (activeOffer.currency || "usd").toUpperCase(), currencyDisplay: "code", maximumFractionDigits: 2 }).format((activeOffer.discount_amount || 0) / 100)}. Your website setup price is <strong>{new Intl.NumberFormat(undefined, { style: "currency", currency: (activeOffer.currency || "usd").toUpperCase(), currencyDisplay: "code", maximumFractionDigits: 2 }).format((activeOffer.final_amount || 0) / 100)}</strong>. {offerWindow ? `${offerWindow.label} ${new Date(offerWindow.value).toLocaleString()}.` : ""} <Link component="button" type="button" onClick={() => navigate("/manager/offers")}>Change code</Link>{" · "}<Link component="button" type="button" onClick={() => remove()}>Remove code</Link></Alert> : null}
          {savedOfferNeedsReview || offer?.status === "expired" || offer?.status === "unavailable" ? <Alert severity="warning" variant="outlined">Your saved promotion is no longer available for this review. Visit Offers to apply another code or explicitly continue at the regular price.</Alert> : null}
          <WebsiteDesignCommitments commitments={commitments} />
          <Stack component="ul" spacing={0.75} sx={{ pl: 2.5, my: 0 }}>{(websitePackage?.includes || basicWebsiteSetup.includes).map((item) => <Typography component="li" variant="body2" key={item}>{item}</Typography>)}</Stack>
          {(websitePackage?.excludes || []).length ? <><Typography variant="subtitle2">Not included</Typography><Stack component="ul" spacing={0.75} sx={{ pl: 2.5, my: 0 }}>{websitePackage.excludes.map((item) => <Typography component="li" variant="body2" key={item}>{item}</Typography>)}</Stack></> : null}
          <Alert severity="info" variant="outlined">Your Schedulaa subscription and domain registration costs are separate. {activeOffer ? "Stripe will revalidate your saved promotion before Checkout." : "Have a promo code? Enter it at checkout, or save it from Offers first."}</Alert>
          <Typography variant="body2" color="text.secondary">Need something more customized? <Link href={MARKETING_CUSTOM_SETUP_URL} target="_blank" rel="noopener">Talk to our team</Link>.</Typography>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button variant="contained" onClick={beginCheckout} disabled={submitting || loadingCompany || loadingOffer || offer?.status === "redeemed" || savedOfferNeedsReview}>{submitting ? "Opening secure checkout…" : "Continue to secure checkout"}</Button>
      </DialogActions>
    </Dialog>
  );
}
