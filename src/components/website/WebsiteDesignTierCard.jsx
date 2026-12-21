import React, { useEffect, useRef, useState } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import WorkspacePremiumRoundedIcon from "@mui/icons-material/WorkspacePremiumRounded";
import useWebsiteDesignOffer from "./useWebsiteDesignOffer";
import WebsiteDesignReviewDialog from "./WebsiteDesignReviewDialog";
import WebsiteDesignRemovePromotionDialog from "./WebsiteDesignRemovePromotionDialog";
import WebsiteDesignCommitments from "./WebsiteDesignCommitments";
import WebsiteDesignPromoEntry from "./WebsiteDesignPromoEntry";
import { formatWebsiteDesignMoney, isWebsiteDesignOfferActive, websiteDesignPrimaryButtonSx, websiteDesignServiceBenefits } from "./websiteDesignOfferState";
import useCompanyId from "../../hooks/useCompanyId";
import { hubCardContentSx, hubCardSx, hubDescriptionSx, hubTitleSx } from "./websiteDesignHubStyles";

export default function WebsiteDesignTierCard({ service, requestedCode, requested = false, onOtherService, publicPromotions = [], catalogueReady = true, retryCatalogue }) {
  const companyId = useCompanyId();
  const previousCompany = useRef(companyId);
  const { offer, assignedOffers, package: verifiedPackage, loading, error, resolved, refresh, remove, claimAssignedOffer } = useWebsiteDesignOffer({ serviceKey: service.service_key });
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState(null);
  const [message, setMessage] = useState("");
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [selectedPublicCode, setSelectedPublicCode] = useState("");
  const [changingCode, setChangingCode] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (previousCompany.current !== companyId) { setDetailsOpen(false); setReviewOpen(false); setRemoveOpen(false); setReplaceTarget(null); setMessage(""); setSelectedPublicCode(""); setChangingCode(false); previousCompany.current = companyId; } }, [companyId]);
  useEffect(() => { if (requested || requestedCode) setDetailsOpen(true); if (requestedCode) setChangingCode(true); }, [requested, requestedCode]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60000); return () => window.clearInterval(timer); }, []);
  const active = isWebsiteDesignOfferActive(offer, now) ? offer : null;
  const currentPromotions = [
    ...assignedOffers.filter((item) => item.status === "available").map((item) => item.promotion),
    ...publicPromotions,
  ].filter((promotion) => promotion?.service_key === service.service_key &&
    (!promotion.expires_at || new Date(promotion.expires_at).getTime() > now) &&
    (promotion.max_redemptions == null || (promotion.stripe_times_redeemed ?? promotion.redemption_count ?? 0) < promotion.max_redemptions));
  const pricingMismatch = Boolean(verifiedPackage?.available && currentPromotions.some((promotion) =>
    promotion.original_amount !== verifiedPackage.original_amount || String(promotion.currency || "").toLowerCase() !== String(verifiedPackage.currency || "").toLowerCase()));
  const seen = new Set();
  const availableAssignments = assignedOffers.filter((item) => {
    const promotion = item.promotion;
    if (item.status !== "available" || promotion?.service_key !== service.service_key) return false;
    if (!verifiedPackage?.available || promotion.original_amount !== verifiedPackage.original_amount || String(promotion.currency || "").toLowerCase() !== String(verifiedPackage.currency || "").toLowerCase()) return false;
    if (promotion.expires_at && new Date(promotion.expires_at).getTime() <= now) return false;
    if (promotion.max_redemptions != null && (promotion.stripe_times_redeemed || 0) >= promotion.max_redemptions) return false;
    const identity = promotion.promotion_identity || promotion.id || item.id;
    if (seen.has(identity) || (active?.promotion_identity && active.promotion_identity === promotion.promotion_identity)) return false;
    seen.add(identity);
    return true;
  });
  const assignment = active ? null : availableAssignments[0];
  const otherAssignments = active ? availableAssignments : availableAssignments.slice(1);
  const publicOffers = publicPromotions.filter((promotion) => {
    if (promotion.service_key !== service.service_key) return false;
    if (!verifiedPackage?.available || promotion.original_amount !== verifiedPackage.original_amount || String(promotion.currency || "").toLowerCase() !== String(verifiedPackage.currency || "").toLowerCase()) return false;
    if (promotion.expires_at && new Date(promotion.expires_at).getTime() <= now) return false;
    if (promotion.max_redemptions != null && (promotion.redemption_count || 0) >= promotion.max_redemptions) return false;
    return !availableAssignments.some((item) => item.promotion?.id === promotion.id) && promotion.promotion_code !== active?.promotion_code;
  });
  const publicOffer = !active && !assignment ? (publicOffers.find((item) => item.promotion_code === selectedPublicCode) || publicOffers[0]) : null;
  const display = active || assignment?.promotion || publicOffer;
  const expiresAt = display?.stripe_expires_at || (!active ? display?.expires_at : null);
  const minutesRemaining = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 60000)) : null;
  const purchased = Boolean(offer?.paid_at || offer?.status === "redeemed");
  const ready = resolved && catalogueReady && !loading && !error && !pricingMismatch && verifiedPackage?.available && !purchased;
  const price = display?.final_amount ?? verifiedPackage?.original_amount;
  const currency = display?.currency || verifiedPackage?.currency;
  const commitments = display?.campaign_commitments || {};
  const benefits = websiteDesignServiceBenefits(verifiedPackage?.includes || service.includes || [], commitments);
  const claim = async (target, replace = false) => {
    try {
      await claimAssignedOffer(target.id, { confirmReplace: replace });
      setReplaceTarget(null);
      setMessage("");
    } catch (failure) {
      if (failure?.response?.data?.error === "existing_saved_offer_requires_confirmation") setReplaceTarget(target);
      else setMessage("This offer could not be claimed. Please try again.");
    }
  };
  const removeOffer = async () => {
    setRemoving(true);
    setMessage("");
    try { await remove(); setRemoveOpen(false); }
    catch { setRemoveOpen(false); setMessage("This promotion could not be removed. Please try again."); }
    finally { setRemoving(false); }
  };
  return <>
    <Card variant="outlined" sx={hubCardSx}><CardContent sx={hubCardContentSx}>
      {service.service_key === "website_design_growth" ? <TrendingUpRoundedIcon color="primary" aria-hidden="true" /> : <WorkspacePremiumRoundedIcon color="primary" aria-hidden="true" />}
      <Typography variant="h6" fontWeight={800} sx={hubTitleSx}>{service.name}</Typography>
      <Typography variant="body2" color="text.secondary" sx={hubDescriptionSx}>{service.service_key === "website_design_growth" ? "A branded website with more room for your services and products." : "A personalized website with additional pages and content support."}</Typography>
      <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ minHeight: { xs: 0, md: 24 } }}>{service.service_key === "website_design_growth" ? <Chip size="small" label="Recommended" sx={{ color: "#334155", bgcolor: "#f1f5f9", border: "1px solid #cbd5e1" }} /> : null}{!purchased && availableAssignments.length ? <Chip size="small" label={`${availableAssignments.length} offer${availableAssignments.length === 1 ? "" : "s"}`} sx={{ color: "#9a3412", bgcolor: "#ffedd5", border: "1px solid #fdba74" }} /> : null}</Stack>
      {minutesRemaining != null && Number.isFinite(minutesRemaining) ? <Typography variant="caption" color="text.secondary">Offer ends in {Math.floor(minutesRemaining / 1440)}d {Math.floor((minutesRemaining % 1440) / 60)}h {minutesRemaining % 60}m</Typography> : null}
      {loading ? <Typography>Loading offer…</Typography> : error || !resolved || pricingMismatch || !catalogueReady ? <Button onClick={retryCatalogue || refresh}>Retry</Button> : !verifiedPackage?.available ? <Typography color="text.secondary">Pricing unavailable</Typography> : purchased ? <Typography>Purchased</Typography> : <Box><Typography variant="caption" color="text.secondary">One-time setup</Typography>{display?.discount_amount > 0 ? <Typography variant="body2" color="text.secondary" sx={{ textDecoration: "line-through" }}>{formatWebsiteDesignMoney(display.original_amount, currency)}</Typography> : null}<Typography fontWeight={800}>{service.starting_price ? "From " : ""}{formatWebsiteDesignMoney(price, currency)}</Typography>{display?.discount_amount > 0 ? <Typography variant="body2" color="success.dark">Save {formatWebsiteDesignMoney(display.discount_amount, currency)}</Typography> : null}</Box>}
      <Box sx={{ flexGrow: 1 }} />
      <Button variant="outlined" onClick={() => setDetailsOpen(true)}>View details</Button>
    </CardContent></Card>
    <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} fullWidth maxWidth="sm"><DialogTitle>{service.name}</DialogTitle><DialogContent dividers><Stack spacing={2}>
      {message ? <Alert severity="error">{message}</Alert> : null}
      {ready && display?.campaign_name ? <Typography fontWeight={700}>{display.campaign_name}</Typography> : null}
      {ready && minutesRemaining != null && Number.isFinite(minutesRemaining) ? <Typography variant="body2" color="text.secondary">Offer ends in {Math.floor(minutesRemaining / 1440)} days, {Math.floor((minutesRemaining % 1440) / 60)} hours and {minutesRemaining % 60} minutes.</Typography> : null}
      {!ready ? <Typography>{purchased ? "This service has been purchased." : "Pricing or offer details are unavailable. Please try again."}</Typography> : <><Typography variant="h5" fontWeight={800}>{service.starting_price ? "From " : ""}{formatWebsiteDesignMoney(price, currency)}</Typography>{display ? <Typography color="text.secondary">Regular {formatWebsiteDesignMoney(display.original_amount, currency)} · Save {formatWebsiteDesignMoney(display.discount_amount, currency)}</Typography> : null}{active ? <Stack direction="row" spacing={1} alignItems="center"><Typography>{active.promotion_code} applied</Typography><Button size="small" onClick={() => setChangingCode(true)}>Change</Button><Button size="small" onClick={() => setRemoveOpen(true)} disabled={removing}>Remove</Button></Stack> : assignment ? <Typography>No payment required to claim.</Typography> : publicOffer ? <Typography>Apply the code below to use this offer. No payment is required to apply it.</Typography> : null}<Accordion disableGutters><AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}><Typography fontWeight={700}>What’s included</Typography></AccordionSummary><AccordionDetails><Box component="ul">{benefits.map((item) => <li key={item}>{item}</li>)}</Box><WebsiteDesignCommitments commitments={commitments} title="" /></AccordionDetails></Accordion><Accordion disableGutters><AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}><Typography fontWeight={700}>Additional services & costs</Typography></AccordionSummary><AccordionDetails><Typography variant="body2">Advanced custom development, extensive copywriting, professional photography, and additional work outside the selected scope may cost extra.</Typography></AccordionDetails></Accordion><Typography variant="body2" color="text.secondary">One-time setup. Subscription and domain registration costs are separate. Additional custom requirements may be quoted separately.</Typography></>}
      {ready && (!active || changingCode) ? <WebsiteDesignPromoEntry key={requestedCode || selectedPublicCode || publicOffer?.promotion_code || service.service_key} initialCode={requestedCode || selectedPublicCode || publicOffer?.promotion_code || ""} expectedServiceKey={service.service_key} onApplied={() => setChangingCode(false)} onOtherService={(key, code) => { setDetailsOpen(false); onOtherService?.(key, code); }} /> : null}
      {ready && publicOffers.length > (publicOffer ? 1 : 0) ? <Stack spacing={1}><Typography fontWeight={700}>Other available offers</Typography>{publicOffers.filter((item) => item.id !== publicOffer?.id).map((item) => <Box key={item.id}><Typography>{item.campaign_name} · {formatWebsiteDesignMoney(item.final_amount, item.currency)}</Typography><Button onClick={() => { setSelectedPublicCode(item.promotion_code); setChangingCode(true); }}>Use this code</Button></Box>)}</Stack> : null}
      {ready && otherAssignments.length ? <Stack spacing={1}><Typography fontWeight={700}>Other available offers</Typography>{otherAssignments.map((item) => <Box key={item.id} sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}><Typography fontWeight={700}>{item.promotion.campaign_name || "Website setup offer"}</Typography><Typography variant="body2">{formatWebsiteDesignMoney(item.promotion.final_amount, item.promotion.currency)}</Typography><Button onClick={() => claim(item)}>Claim this offer</Button></Box>)}</Stack> : null}
    </Stack></DialogContent><DialogActions><Button onClick={() => setDetailsOpen(false)}>Close</Button>{ready ? <Button variant="contained" sx={websiteDesignPrimaryButtonSx} onClick={() => assignment && !active ? claim(assignment) : setReviewOpen(true)}>{assignment && !active ? "Claim offer" : publicOffer ? `Review without promotion — ${formatWebsiteDesignMoney(verifiedPackage.original_amount, verifiedPackage.currency)}` : `Get my website set up — ${formatWebsiteDesignMoney(price, currency)}`}</Button> : null}</DialogActions></Dialog>
    <Dialog open={Boolean(replaceTarget)} onClose={() => setReplaceTarget(null)}><DialogTitle>Replace your saved offer?</DialogTitle><DialogActions><Button onClick={() => setReplaceTarget(null)}>Cancel</Button><Button onClick={() => claim(replaceTarget, true)}>Replace offer</Button></DialogActions></Dialog>
    <WebsiteDesignRemovePromotionDialog open={removeOpen} busy={removing} onClose={() => setRemoveOpen(false)} onConfirm={removeOffer} />
    <WebsiteDesignReviewDialog onApplyPromotion={() => setChangingCode(true)} open={reviewOpen} onClose={() => setReviewOpen(false)} serviceKey={service.service_key} regularPrice={service} />
  </>;
}
