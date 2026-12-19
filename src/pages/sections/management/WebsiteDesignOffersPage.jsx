import React, { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Card, CardActions, CardContent, Chip, Divider, Link, Stack, TextField, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import RemoveCircleOutlineRoundedIcon from "@mui/icons-material/RemoveCircleOutlineRounded";
import WebsiteDesignReviewDialog from "../../../components/website/WebsiteDesignReviewDialog";
import useWebsiteDesignOffer from "../../../components/website/useWebsiteDesignOffer";
import { isWebsiteDesignOfferActive, websiteDesignOfferWindowLabel, websiteDesignPromotionErrorMessage } from "../../../components/website/websiteDesignOfferState";
import { buildMarketingUrl } from "../../../config/origins";
import api from "../../../utils/api";

const MARKETING_GROWTH_SETUP_URL = buildMarketingUrl("/en/contact?topic=website-setup-growth");
const MARKETING_PREMIUM_SETUP_URL = buildMarketingUrl("/en/contact?topic=website-setup-premium");

const money = (amount, currency = "usd") => amount == null ? "—" : new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);

function remainingTime(value, now) {
  const milliseconds = new Date(value).getTime() - now;
  if (Number.isNaN(milliseconds) || milliseconds <= 0) return "Expired";
  const minutes = Math.floor(milliseconds / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return `${days}d ${hours}h remaining`;
}

function ScopeList({ items, included }) {
  const Icon = included ? CheckCircleOutlineRoundedIcon : RemoveCircleOutlineRoundedIcon;
  const color = included ? "success.main" : "text.secondary";
  return (
    <Stack component="ul" spacing={1.1} sx={{ listStyle: "none", m: 0, p: 0 }}>
      {items.map((item) => (
        <Stack component="li" direction="row" spacing={1.1} alignItems="flex-start" key={item}>
          <Icon sx={{ color, fontSize: 19, mt: 0.1, flexShrink: 0 }} />
          <Typography variant="body2" sx={{ lineHeight: 1.55 }}>{item}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

export default function WebsiteDesignOffersPage() {
  const { offer, package: websitePackage, loading, error, save, remove } = useWebsiteDesignOffer();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [catalogue, setCatalogue] = useState([]);
  const offerWindow = useMemo(() => websiteDesignOfferWindowLabel(offer), [offer]);
  useEffect(() => {
    if (!offerWindow?.value) return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, [offerWindow?.value]);
  useEffect(() => {
    let activeRequest = true;
    api.get("/api/manager/website-design/promotions")
      .then(({ data }) => activeRequest && setCatalogue(data?.promotions || []))
      .catch(() => activeRequest && setCatalogue([]));
    return () => { activeRequest = false; };
  }, []);
  const apply = async () => {
    setBusy(true); setMessage("");
    try { await save({ promotionCode: code.trim() }); setCode(""); }
    catch (requestError) { setMessage(websiteDesignPromotionErrorMessage(requestError?.response?.data?.error, "We could not save that promotion.")); }
    finally { setBusy(false); }
  };
  const selectCatalogueOffer = async (promotionCode) => {
    setBusy(true); setMessage("");
    try { await save({ promotionCode }); }
    catch (requestError) { setMessage(websiteDesignPromotionErrorMessage(requestError?.response?.data?.error, "This offer is no longer available.")); }
    finally { setBusy(false); }
  };
  const clear = async () => { setBusy(true); setMessage(""); try { await remove(); } finally { setBusy(false); } };
  const currency = offer?.currency || websitePackage?.currency || "usd";
  const originalAmount = offer?.original_amount ?? websitePackage?.original_amount ?? 49900;
  const active = isWebsiteDesignOfferActive(offer, now);
  const savedOfferElapsed = Boolean(offer?.status === "active" && !active);
  return <Box sx={{ maxWidth: 1060, mx: "auto", p: { xs: 2, sm: 3, md: 4 } }}>
    <Box sx={{ mb: { xs: 3, md: 4 }, p: { xs: 2.5, sm: 3 }, borderRadius: 3, border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.13)}`, background: (theme) => `linear-gradient(120deg, ${alpha(theme.palette.primary.main, 0.09)}, ${alpha(theme.palette.warning.main, 0.06)})` }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box sx={{ width: 44, height: 44, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: (theme) => alpha(theme.palette.warning.main, 0.15), color: "warning.dark" }}>
          <LocalOfferOutlinedIcon />
        </Box>
        <Box>
          <Typography variant="overline" sx={{ color: "text.secondary", fontWeight: 800, letterSpacing: 1.2, lineHeight: 1 }}>Website services</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.2 }}>Offers</Typography>
        </Box>
      </Stack>
      <Typography color="text.secondary" sx={{ mt: 1.75, maxWidth: 650, lineHeight: 1.65 }}>Save a professional Website Design offer for your business. There is no payment commitment until secure checkout.</Typography>
    </Box>
    <Card elevation={0} sx={{ overflow: "hidden", border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.2)}`, boxShadow: (theme) => `0 18px 40px ${alpha(theme.palette.primary.main, 0.09)}` }}>
      <Box sx={{ px: { xs: 2.25, sm: 3 }, py: 2, bgcolor: (theme) => alpha(theme.palette.primary.main, 0.055), borderBottom: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.13)}` }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
          <Box>
            <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 800, letterSpacing: 1.05, lineHeight: 1 }}>Professional setup</Typography>
            <Typography variant="h6" fontWeight={800} sx={{ mt: 0.45 }}>{websitePackage?.name || "Basic Website Setup"}</Typography>
          </Box>
          <Chip label={active ? "Offer available" : savedOfferElapsed ? "Saved period ended" : offer?.status === "redeemed" ? "Purchased" : offer?.status || "Available"} color={active ? "success" : "default"} variant={active ? "filled" : "outlined"} sx={{ fontWeight: 700, alignSelf: { xs: "flex-start", sm: "center" } }} />
        </Stack>
      </Box>
      <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}><Stack spacing={2.5}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: "flex-end" }}>
          <Box>
            <Typography variant="body2" color="text.secondary" fontWeight={700}>One-time professional setup</Typography>
            {active ? <Typography variant="body2" color="text.secondary" sx={{ textDecoration: "line-through", mt: 0.35 }}>{money(originalAmount, currency)}</Typography> : null}
            <Typography variant="h3" fontWeight={850} sx={{ letterSpacing: -1, lineHeight: 1.15, mt: active ? 0.15 : 0.55 }}>{money(active ? offer.final_amount : originalAmount, currency)}</Typography>
            {active ? <Typography variant="body2" color="success.dark" fontWeight={700} sx={{ mt: 0.4 }}>You save {money(offer.discount_amount, currency)}</Typography> : null}
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 290, lineHeight: 1.55 }}>Bring your branding and content; our team configures an existing Schedulaa template for you.</Typography>
        </Stack>
        {active ? <Alert severity="success" variant="outlined" sx={{ alignItems: "center" }}>Code <strong>{offer.promotion_code}</strong> is saved for this business. Your pre-tax setup price is <strong>{money(offer.final_amount, currency)}</strong>.</Alert> : null}
        {offer?.status === "expired" ? <Alert severity="warning">This saved promotion has expired. You can apply another code at any time.</Alert> : null}
        {savedOfferElapsed ? <Alert severity="warning">The 30-day saved-offer period ended. This does not mean Stripe has expired the code; apply it again to check current eligibility.</Alert> : null}
        {offer?.status === "unavailable" ? <Alert severity="warning">This saved promotion is no longer available. Review or replace it before checkout.</Alert> : null}
        {offer?.status === "redeemed" ? <Alert severity="success">This Website Design offer has been purchased. Your request is available in Support Tickets.</Alert> : null}
        {offerWindow ? <Typography variant="body2" color="text.secondary">{offerWindow.label}: {new Date(offerWindow.value).toLocaleString()}{offerWindow.isStripeExpiry ? ` · ${remainingTime(offerWindow.value, now)}` : ""}</Typography> : null}
        <Box sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, bgcolor: (theme) => alpha(theme.palette.primary.main, 0.035), border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.12)}` }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>Have a promo code?</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <TextField label="Promo code" value={code} onChange={(event) => setCode(event.target.value)} fullWidth disabled={busy} size="small" />
            <Button variant="outlined" onClick={apply} disabled={busy || !code.trim()} sx={{ minWidth: 108 }}>{busy ? "Applying…" : active ? "Change" : "Apply"}</Button>
          {offer?.promotion_code ? <Button color="inherit" onClick={clear} disabled={busy}>Remove</Button> : null}
          </Stack>
        </Box>
        {message || error ? <Alert severity="error">{message || error}</Alert> : null}
        <Divider />
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: { xs: 2.5, md: 4 } }}>
          <Box>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>Included</Typography>
            <ScopeList items={websitePackage?.includes || []} included />
          </Box>
          <Box>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>Not included</Typography>
            <ScopeList items={websitePackage?.excludes || []} />
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>Need more? <Link href={MARKETING_GROWTH_SETUP_URL}>Discuss Growth Setup</Link> or <Link href={MARKETING_PREMIUM_SETUP_URL}>Discuss Premium Setup</Link>.</Typography>
      </Stack></CardContent>
      <CardActions sx={{ px: { xs: 2.25, sm: 3 }, py: 2.25, bgcolor: (theme) => alpha(theme.palette.primary.main, 0.025), borderTop: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.1)}` }}><Button variant="contained" size="large" onClick={() => setReviewOpen(true)} disabled={loading || offer?.status === "redeemed"}>Review Website Design setup</Button></CardActions>
    </Card>
    <WebsiteDesignReviewDialog open={reviewOpen} onClose={() => setReviewOpen(false)} />
    {catalogue.length ? <Box sx={{ mt: 3 }}>
      <Typography variant="h6" fontWeight={800} sx={{ mb: 1.25 }}>Available offers</Typography>
      <Stack spacing={1.25}>{catalogue.map((promotion) => (
        <Card variant="outlined" key={promotion.id} sx={{ borderRadius: 2 }}><CardContent sx={{ pb: "16px !important" }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: "center" }}>
            <Box><Typography fontWeight={800}>{promotion.campaign_name}</Typography><Typography variant="body2" color="text.secondary">{promotion.promotion_code} · {money(promotion.original_amount, promotion.currency)} → <strong>{money(promotion.final_amount, promotion.currency)}</strong></Typography>{promotion.expires_at ? <Typography variant="caption" color="text.secondary">Expires {new Date(promotion.expires_at).toLocaleString()}</Typography> : null}</Box>
            <Button variant="outlined" onClick={() => selectCatalogueOffer(promotion.promotion_code)} disabled={busy}>Select offer</Button>
          </Stack>
        </CardContent></Card>
      ))}</Stack>
    </Box> : null}
  </Box>;
}
