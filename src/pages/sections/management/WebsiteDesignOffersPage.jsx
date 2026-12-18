import React, { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Card, CardActions, CardContent, Chip, Divider, Link, Stack, TextField, Typography } from "@mui/material";
import WebsiteDesignReviewDialog from "../../../components/website/WebsiteDesignReviewDialog";
import useWebsiteDesignOffer from "../../../components/website/useWebsiteDesignOffer";
import { isWebsiteDesignOfferActive, websiteDesignOfferWindowLabel } from "../../../components/website/websiteDesignOfferState";

const money = (amount, currency = "usd") => amount == null ? "—" : new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);

function remainingTime(value, now) {
  const milliseconds = new Date(value).getTime() - now;
  if (Number.isNaN(milliseconds) || milliseconds <= 0) return "Expired";
  const minutes = Math.floor(milliseconds / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return `${days}d ${hours}h remaining`;
}

export default function WebsiteDesignOffersPage() {
  const { offer, package: websitePackage, loading, error, save, remove } = useWebsiteDesignOffer();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const offerWindow = useMemo(() => websiteDesignOfferWindowLabel(offer), [offer]);
  useEffect(() => {
    if (!offerWindow?.value) return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, [offerWindow?.value]);
  const apply = async () => {
    setBusy(true); setMessage("");
    try { await save({ promotionCode: code.trim() }); setCode(""); }
    catch (requestError) { setMessage(requestError?.response?.data?.error || "We could not save that promotion."); }
    finally { setBusy(false); }
  };
  const clear = async () => { setBusy(true); setMessage(""); try { await remove(); } finally { setBusy(false); } };
  const currency = offer?.currency || websitePackage?.currency || "usd";
  const active = isWebsiteDesignOfferActive(offer, now);
  const savedOfferElapsed = Boolean(offer?.status === "active" && !active);
  return <Box sx={{ maxWidth: 900, mx: "auto", p: { xs: 2, md: 3 } }}>
    <Typography variant="h4" fontWeight={800}>Offers</Typography>
    <Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>Save a professional Website Design offer for your business. There is no payment commitment until secure checkout.</Typography>
    <Card variant="outlined">
      <CardContent><Stack spacing={2}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between">
          <Typography variant="h6" fontWeight={800}>{websitePackage?.name || "Basic Website Setup"}</Typography>
          <Chip label={active ? "active" : savedOfferElapsed ? "saved period ended" : offer?.status || "Available"} color={active ? "success" : "default"} />
        </Stack>
        <Typography variant="h5" fontWeight={800}>{money(offer?.original_amount ?? websitePackage?.original_amount ?? 49900, currency)}</Typography>
        {active ? <Alert severity="success">Code <strong>{offer.promotion_code}</strong> saves {money(offer.discount_amount, currency)}. Your pre-tax setup price is <strong>{money(offer.final_amount, currency)}</strong>.</Alert> : null}
        {offer?.status === "expired" ? <Alert severity="warning">This saved promotion has expired. You can apply another code at any time.</Alert> : null}
        {savedOfferElapsed ? <Alert severity="warning">The 30-day saved-offer period ended. This does not mean Stripe has expired the code; apply it again to check current eligibility.</Alert> : null}
        {offer?.status === "unavailable" ? <Alert severity="warning">This saved promotion is no longer available. Review or replace it before checkout.</Alert> : null}
        {offer?.status === "redeemed" ? <Alert severity="success">This Website Design offer has been purchased. Your request is available in Support Tickets.</Alert> : null}
        {offerWindow ? <Typography variant="body2" color="text.secondary">{offerWindow.label}: {new Date(offerWindow.value).toLocaleString()}{offerWindow.isStripeExpiry ? ` · ${remainingTime(offerWindow.value, now)}` : ""}</Typography> : null}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <TextField label="Promo code" value={code} onChange={(event) => setCode(event.target.value)} fullWidth disabled={busy} />
          <Button variant="outlined" onClick={apply} disabled={busy || !code.trim()}>{busy ? "Applying…" : active ? "Change" : "Apply"}</Button>
          {offer?.promotion_code ? <Button color="inherit" onClick={clear} disabled={busy}>Remove</Button> : null}
        </Stack>
        {message || error ? <Alert severity="error">{message || error}</Alert> : null}
        <Divider />
        <Typography variant="subtitle2">Included</Typography>
        <Box component="ul" sx={{ my: 0, pl: 2.5 }}>{(websitePackage?.includes || []).map((item) => <li key={item}><Typography variant="body2">{item}</Typography></li>)}</Box>
        <Typography variant="subtitle2">Not included</Typography>
        <Box component="ul" sx={{ my: 0, pl: 2.5 }}>{(websitePackage?.excludes || []).map((item) => <li key={item}><Typography variant="body2">{item}</Typography></li>)}</Box>
        <Typography variant="body2" color="text.secondary">Need more? <Link href="/contact?topic=website-setup-growth">Discuss Growth Setup</Link> or <Link href="/contact?topic=website-setup-premium">Discuss Premium Setup</Link>.</Typography>
      </Stack></CardContent>
      <CardActions sx={{ px: 2, pb: 2 }}><Button variant="contained" onClick={() => setReviewOpen(true)} disabled={loading || offer?.status === "redeemed"}>Review Website Design setup</Button></CardActions>
    </Card>
    <WebsiteDesignReviewDialog open={reviewOpen} onClose={() => setReviewOpen(false)} />
  </Box>;
}
