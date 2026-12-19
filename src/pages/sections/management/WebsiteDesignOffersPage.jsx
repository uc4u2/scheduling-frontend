import React, { useEffect, useMemo, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Chip, IconButton, Link, Stack, TextField, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import WebsiteDesignReviewDialog from "../../../components/website/WebsiteDesignReviewDialog";
import WebsiteDesignCommitments from "../../../components/website/WebsiteDesignCommitments";
import useWebsiteDesignOffer from "../../../components/website/useWebsiteDesignOffer";
import { isWebsiteDesignOfferActive, websiteDesignOfferWindowLabel, websiteDesignPromotionErrorMessage } from "../../../components/website/websiteDesignOfferState";
import { buildMarketingUrl } from "../../../config/origins";
import api from "../../../utils/api";

const MARKETING_CUSTOM_SETUP_URL = buildMarketingUrl("/en/contact?topic=website-setup-premium");
const GENERAL_BENEFITS = [
  "Up to five website pages", "Personalized template-based setup", "Brand colours and styling",
  "Simple logo design assistance", "Mobile-friendly website presentation",
  "Supported booking, contact or quote form setup", "Publishing assistance",
];
const TEMPLATE_EXAMPLES = [
  { label: "Beauty & wellness", name: "Still Bloom", image: "/theme-previews/still-bloom-desktop.png" },
  { label: "Healthcare", name: "Clear Clinic", image: "/theme-previews/clear-clinic-desktop.png" },
  { label: "Professional services", name: "Black Letter", image: "/theme-previews/black-letter-desktop.png" },
  { label: "Technology", name: "Circuit North", image: "/theme-previews/circuit-north-desktop.png" },
  { label: "Pet services", name: "Paw & Pine", image: "/theme-previews/paw-and-pine-desktop.png" },
];

export function formatWebsiteDesignMoney(amount, currency = "usd") {
  if (amount == null) return "—";
  const value = amount / 100;
  const minimumFractionDigits = Number.isInteger(value) ? 0 : 2;
  const normalizedCurrency = currency.toUpperCase();
  const number = new Intl.NumberFormat(undefined, { minimumFractionDigits, maximumFractionDigits: 2 }).format(value);
  if (normalizedCurrency === "USD") return `US$${number}`;
  return new Intl.NumberFormat(undefined, { style: "currency", currency: normalizedCurrency, currencyDisplay: "code", minimumFractionDigits, maximumFractionDigits: 2 }).format(value);
}

function statusChipSx(status) {
  const tones = {
    active: { color: "#166534", bgcolor: "#dcfce7", borderColor: "#86efac" },
    redeemed: { color: "#1d4ed8", bgcolor: "#dbeafe", borderColor: "#93c5fd" },
    expired: { color: "#92400e", bgcolor: "#fef3c7", borderColor: "#fcd34d" },
    unavailable: { color: "#92400e", bgcolor: "#fef3c7", borderColor: "#fcd34d" },
    default: { color: "#334155", bgcolor: "#f1f5f9", borderColor: "#cbd5e1" },
  };
  const tone = tones[status] || tones.default;
  return { ...tone, border: "1px solid", fontWeight: 800, "& .MuiChip-label": { px: 1.1 } };
}

function Countdown({ expiresAt, now }) {
  const remaining = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(remaining) || remaining <= 0) return null;
  const minutes = Math.floor(remaining / 60000);
  const parts = { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
  return <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: (theme) => alpha(theme.palette.warning.main, 0.08), border: (theme) => `1px solid ${alpha(theme.palette.warning.main, 0.3)}` }}>
    <Typography variant="caption" fontWeight={800} sx={{ color: "warning.dark", letterSpacing: 0.6, textTransform: "uppercase" }}>Offer ends in</Typography>
    <Stack direction="row" spacing={1.75} sx={{ mt: 0.8 }}>{[[parts.days, "Days"], [parts.hours, "Hours"], [parts.minutes, "Minutes"]].map(([value, label]) => <Box key={label}><Typography variant="h6" fontWeight={850} lineHeight={1}>{String(value).padStart(2, "0")}</Typography><Typography variant="caption" color="text.secondary">{label}</Typography></Box>)}</Stack>
    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.9 }}>{new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" }).format(new Date(expiresAt))}</Typography>
  </Box>;
}

function GeneralBenefits() {
  return <Stack component="ul" spacing={0.85} sx={{ listStyle: "none", m: 0, p: 0 }}>{GENERAL_BENEFITS.map((benefit) => <Stack component="li" direction="row" spacing={1} alignItems="flex-start" key={benefit}><CheckCircleOutlineRoundedIcon sx={{ color: "success.dark", fontSize: 19, mt: 0.1, flexShrink: 0 }} /><Typography variant="body2" sx={{ lineHeight: 1.5 }}>{benefit}</Typography></Stack>)}</Stack>;
}

function TemplateShowcase() {
  const [index, setIndex] = useState(0);
  const example = TEMPLATE_EXAMPLES[index];
  const choose = (next) => setIndex((next + TEMPLATE_EXAMPLES.length) % TEMPLATE_EXAMPLES.length);
  return <Box sx={{ position: "relative", minHeight: { xs: 255, md: 455 }, overflow: "hidden", bgcolor: "#172033", order: { xs: 2, md: 2 } }}>
    <Box component="img" src={example.image} alt={`${example.name} illustrative Schedulaa website design`} loading={index === 0 ? "eager" : "lazy"} sx={{ width: "100%", height: "100%", minHeight: { xs: 255, md: 455 }, display: "block", objectFit: "cover", objectPosition: "top center" }} />
    <Box sx={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(15,23,42,0.02) 35%, rgba(15,23,42,0.82) 100%)" }} />
    <Box sx={{ position: "absolute", left: { xs: 18, md: 24 }, right: { xs: 18, md: 24 }, bottom: { xs: 16, md: 22 }, color: "#fff" }}>
      <Typography variant="overline" sx={{ color: "rgba(255,255,255,0.84)", letterSpacing: 0.9, fontWeight: 800 }}>See what we can build for you</Typography>
      <Typography variant="h6" fontWeight={850}>{example.name}</Typography>
      <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.84)", mt: 0.2 }}>{example.label} · illustrative template example</Typography>
      <Stack direction="row" alignItems="center" spacing={0.35} sx={{ mt: 1 }}>
        <IconButton aria-label="Previous website example" onClick={() => choose(index - 1)} size="small" sx={{ color: "#fff", border: "1px solid rgba(255,255,255,0.46)" }}><ChevronLeftRoundedIcon fontSize="small" /></IconButton>
        {TEMPLATE_EXAMPLES.map((item, itemIndex) => <Box key={item.name} component="button" type="button" aria-label={`Show ${item.name} example`} aria-current={itemIndex === index ? "true" : undefined} onClick={() => setIndex(itemIndex)} sx={{ width: itemIndex === index ? 18 : 7, height: 7, p: 0, border: 0, borderRadius: 999, bgcolor: itemIndex === index ? "#fff" : "rgba(255,255,255,0.48)", transition: "width 160ms ease", cursor: "pointer" }} />)}
        <IconButton aria-label="Next website example" onClick={() => choose(index + 1)} size="small" sx={{ color: "#fff", border: "1px solid rgba(255,255,255,0.46)" }}><ChevronRightRoundedIcon fontSize="small" /></IconButton>
      </Stack>
    </Box>
  </Box>;
}

export default function WebsiteDesignOffersPage() {
  const { offer, package: websitePackage, loading, error, save, remove } = useWebsiteDesignOffer();
  const [code, setCode] = useState("");
  const [promoEditing, setPromoEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [catalogue, setCatalogue] = useState([]);
  const offerWindow = useMemo(() => websiteDesignOfferWindowLabel(offer), [offer]);
  const active = isWebsiteDesignOfferActive(offer, now);
  const savedOfferElapsed = Boolean(offer?.status === "active" && !active);
  const activeOffer = active ? offer : null;
  const currency = offer?.currency || websitePackage?.currency || "usd";
  const originalAmount = offer?.original_amount ?? websitePackage?.original_amount ?? 49900;
  const currentAmount = activeOffer?.final_amount ?? originalAmount;
  const savingsPercent = activeOffer?.original_amount > 0 ? Math.round((activeOffer.discount_amount / activeOffer.original_amount) * 100) : null;

  useEffect(() => {
    if (!offerWindow?.value || !offerWindow.isStripeExpiry) return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, [offerWindow?.isStripeExpiry, offerWindow?.value]);
  useEffect(() => {
    let activeRequest = true;
    api.get("/api/manager/website-design/promotions").then(({ data }) => activeRequest && setCatalogue(data?.promotions || [])).catch(() => activeRequest && setCatalogue([]));
    return () => { activeRequest = false; };
  }, []);

  const apply = async () => { setBusy(true); setMessage(""); try { await save({ promotionCode: code.trim() }); setCode(""); setPromoEditing(false); } catch (requestError) { setMessage(websiteDesignPromotionErrorMessage(requestError?.response?.data?.error, "We could not save that promotion.")); } finally { setBusy(false); } };
  const selectCatalogueOffer = async (promotionCode) => { setBusy(true); setMessage(""); try { await save({ promotionCode }); } catch (requestError) { setMessage(websiteDesignPromotionErrorMessage(requestError?.response?.data?.error, "This offer is no longer available.")); } finally { setBusy(false); } };
  const clear = async () => { setBusy(true); setMessage(""); try { await remove(); setPromoEditing(false); } finally { setBusy(false); } };

  const status = active ? "active" : offer?.status || "available";
  const statusLabel = active ? "Special offer" : savedOfferElapsed ? "Saved offer ended" : status === "redeemed" ? "Purchased" : status.replaceAll("_", " ");
  return <Box sx={{ maxWidth: 1180, mx: "auto", p: { xs: 2, sm: 3, md: 4 } }}>
    <Box sx={{ mb: { xs: 2.5, md: 3.5 } }}><Typography variant="h4" fontWeight={850} sx={{ letterSpacing: -0.8 }}>Offers</Typography><Typography color="text.secondary" sx={{ mt: 0.7 }}>Exclusive offers to help you grow your business.</Typography></Box>
    <Card elevation={0} sx={{ overflow: "hidden", borderRadius: 3, border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.2)}`, boxShadow: (theme) => `0 24px 54px ${alpha(theme.palette.primary.main, 0.11)}` }}>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.14fr) minmax(290px, 0.86fr)" } }}>
        <CardContent sx={{ p: { xs: 2.25, sm: 3.25, md: 4 }, order: { xs: 1, md: 1 } }}><Stack spacing={2.25}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ sm: "center" }} justifyContent="space-between"><Box><Typography variant="overline" sx={{ color: "primary.main", fontWeight: 850, letterSpacing: 1.1, lineHeight: 1 }}>Professional Website Setup</Typography><Typography variant="h4" fontWeight={850} sx={{ mt: 0.35, letterSpacing: -0.8 }}>Let us build your website.</Typography></Box><Chip label={statusLabel} size="small" sx={{ ...statusChipSx(status), alignSelf: { xs: "flex-start", sm: "center" } }} /></Stack>
          <Typography color="text.secondary" sx={{ maxWidth: 610, lineHeight: 1.65 }}>Focus on your business while our team gets your website ready to launch.</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2.25} alignItems={{ sm: "flex-end" }} justifyContent="space-between"><Box><Typography variant="caption" color="text.secondary" fontWeight={800} sx={{ textTransform: "uppercase", letterSpacing: 0.7 }}>One-time setup</Typography>{active ? <Typography sx={{ mt: 0.4, color: "text.secondary", textDecoration: "line-through" }}>{formatWebsiteDesignMoney(originalAmount, currency)}</Typography> : null}<Typography variant="h3" fontWeight={900} sx={{ letterSpacing: -1.5, lineHeight: 1.05, mt: active ? 0.15 : 0.55 }}>{formatWebsiteDesignMoney(currentAmount, currency)}</Typography>{active ? <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 0.8 }}><Typography variant="body2" fontWeight={800} sx={{ color: "success.dark" }}>Save {formatWebsiteDesignMoney(activeOffer.discount_amount, currency)}</Typography>{savingsPercent != null ? <Typography variant="body2" color="text.secondary">({savingsPercent}% off)</Typography> : null}</Stack> : null}</Box>{active && offerWindow?.isStripeExpiry ? <Countdown expiresAt={offerWindow.value} now={now} /> : null}{active && offerWindow && !offerWindow.isStripeExpiry ? <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 220 }}>Saved until {new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" }).format(new Date(offerWindow.value))}. This is not a Stripe promotion expiry.</Typography> : null}</Stack>
          {active ? <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "#f0fdf4", border: "1px solid #86efac" }}><Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between"><Typography variant="body2" sx={{ color: "#166534", fontWeight: 800 }}>{activeOffer.promotion_code} applied</Typography><Stack direction="row" spacing={0.5}><Button size="small" onClick={() => setPromoEditing(true)} disabled={busy}>Change</Button><Button size="small" color="inherit" onClick={clear} disabled={busy}>Remove</Button></Stack></Stack></Box> : null}
          {!active || promoEditing ? <Box sx={{ p: 1.75, borderRadius: 2.25, bgcolor: (theme) => alpha(theme.palette.primary.main, 0.045), border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.16)}` }}><Typography variant="subtitle2" fontWeight={800}>Have a promo code?</Typography><Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>Enter your code to unlock your special offer.</Typography><Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.25 }}><TextField label="Promo code" value={code} onChange={(event) => setCode(event.target.value)} fullWidth disabled={busy} size="small" autoFocus={promoEditing} /><Button variant="outlined" onClick={apply} disabled={busy || !code.trim()} sx={{ minWidth: 108 }}>{busy ? "Applying…" : "Apply"}</Button>{active ? <Button color="inherit" onClick={() => { setPromoEditing(false); setCode(""); }} disabled={busy}>Cancel</Button> : null}</Stack></Box> : null}
          {message || error ? <Alert severity="error">{message || error}</Alert> : null}{offer?.status === "expired" ? <Alert severity="warning">This saved promotion has expired. You can apply another code at any time.</Alert> : null}{savedOfferElapsed ? <Alert severity="warning">Your saved-offer period ended. Apply the code again to check its current Stripe eligibility.</Alert> : null}{offer?.status === "unavailable" ? <Alert severity="warning">This saved promotion is no longer available. Apply another code or continue at the regular price.</Alert> : null}{offer?.status === "redeemed" ? <Alert severity="success">Your Website Design request has been purchased and is available in Support Tickets.</Alert> : null}
          <Stack spacing={0.85} alignItems="flex-start"><Button variant="contained" size="large" onClick={() => setReviewOpen(true)} disabled={loading || offer?.status === "redeemed"} sx={{ px: 2.5, py: 1.25, bgcolor: "#f97316", "&:hover": { bgcolor: "#ea580c" } }}>Get my website set up — {formatWebsiteDesignMoney(currentAmount, currency)}</Button><Typography variant="caption" color="text.secondary">One-time website setup. Subscription and domain registration costs are separate.</Typography></Stack>
          <Accordion disableGutters elevation={0} sx={{ border: (theme) => `1px solid ${alpha(theme.palette.divider, 0.9)}`, borderRadius: "10px !important", "&:before": { display: "none" } }}><AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}><Typography fontWeight={750}>What’s included in your website setup</Typography></AccordionSummary><AccordionDetails sx={{ pt: 0 }}><Stack spacing={1.5}><GeneralBenefits />{activeOffer ? <WebsiteDesignCommitments commitments={activeOffer.campaign_commitments} title="" /> : null}<Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>We can help you purchase and connect a domain where needed. Domain registration and renewal fees are separate.</Typography></Stack></AccordionDetails></Accordion>
          <Accordion disableGutters elevation={0} sx={{ border: (theme) => `1px solid ${alpha(theme.palette.divider, 0.9)}`, borderRadius: "10px !important", "&:before": { display: "none" } }}><AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}><Typography fontWeight={750}>Additional services & costs</Typography></AccordionSummary><AccordionDetails sx={{ pt: 0 }}><Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>Advanced custom development, extensive copywriting, professional photography, additional pages, additional revision rounds, and domain registration or renewal costs are separate. Your subscription requirements and final payment details remain visible before checkout.</Typography></AccordionDetails></Accordion>
          <Box><Typography variant="body2" fontWeight={750}>Need something more customized?</Typography><Link href={MARKETING_CUSTOM_SETUP_URL} target="_blank" rel="noopener" variant="body2">Talk to our team</Link></Box>
        </Stack></CardContent>
        <TemplateShowcase />
      </Box>
    </Card>
    {catalogue.length ? <Box sx={{ mt: 3.5 }}><Typography variant="h6" fontWeight={850} sx={{ mb: 1.25 }}>More available offers</Typography><Stack spacing={1.25}>{catalogue.map((promotion) => <Card variant="outlined" key={promotion.id} sx={{ borderRadius: 2.5 }}><CardContent sx={{ pb: "16px !important" }}><Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: "center" }}><Box><Typography fontWeight={800}>{promotion.campaign_name}</Typography><Typography variant="body2" color="text.secondary">{formatWebsiteDesignMoney(promotion.original_amount, promotion.currency)} → <strong>{formatWebsiteDesignMoney(promotion.final_amount, promotion.currency)}</strong></Typography>{promotion.expires_at ? <Typography variant="caption" color="text.secondary">Expires {new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(promotion.expires_at))}</Typography> : null}</Box><Button variant="outlined" onClick={() => selectCatalogueOffer(promotion.promotion_code)} disabled={busy}>Select offer</Button></Stack></CardContent></Card>)}</Stack></Box> : null}
    <WebsiteDesignReviewDialog open={reviewOpen} onClose={() => setReviewOpen(false)} />
  </Box>;
}
