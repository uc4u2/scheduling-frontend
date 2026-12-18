import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import WebsiteDesignReviewDialog from "../website/WebsiteDesignReviewDialog";

const REMIND_LATER_MS = 3 * 24 * 60 * 60 * 1000;

const money = (amount, currency = "usd") => amount == null
  ? "—"
  : new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);

function popupKey(companyId, managerId, identity) {
  return `schedulaa:website-design-popup:${companyId}:${managerId}:${identity}`;
}

function readPreference(key) {
  try {
    return JSON.parse(window.localStorage.getItem(key) || "{}") || {};
  } catch {
    return {};
  }
}

function writePreference(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Presentation preferences are optional. The authoritative offer remains server-side.
  }
}

function hasRealExpiry(offer) {
  return Boolean(offer?.stripe_expires_at && new Date(offer.stripe_expires_at).getTime() > Date.now());
}

function isEligibleActiveOffer(offer) {
  if (offer?.status !== "active") return false;
  const actualExpiry = offer.stripe_expires_at && new Date(offer.stripe_expires_at).getTime();
  const savedUntil = offer.saved_until && new Date(offer.saved_until).getTime();
  if (actualExpiry && actualExpiry <= Date.now()) return false;
  if (!actualExpiry && savedUntil && savedUntil <= Date.now()) return false;
  return true;
}

function expiryLabel(value) {
  const remaining = new Date(value).getTime() - Date.now();
  if (!Number.isFinite(remaining) || remaining <= 0) return "Expired";
  const hours = Math.floor(remaining / 3600000);
  const days = Math.floor(hours / 24);
  return days ? `${days}d ${hours % 24}h remaining` : `${Math.max(hours, 1)}h remaining`;
}

export default function WebsiteDesignOfferPopup({
  currentUserInfo,
  offer,
  websitePackage,
  enabled,
  onBuildItYourself,
  onOpenOffers,
}) {
  const [open, setOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const companyId = currentUserInfo?.company?.id;
  const managerId = currentUserInfo?.id;
  const activeOffer = isEligibleActiveOffer(offer) ? offer : null;
  const welcomeEligible = Boolean(
    currentUserInfo?.is_primary && currentUserInfo?.website_setup_welcome_eligible_at
  );
  const purchased = offer?.status === "redeemed" || Boolean(offer?.paid_at);
  const kind = purchased ? null : activeOffer ? "offer" : welcomeEligible ? "welcome" : null;
  const identity = useMemo(() => {
    if (!kind) return null;
    return kind === "offer"
      ? `offer:${activeOffer.identity || activeOffer.promotion_code || "active"}`
      : `welcome:${currentUserInfo.website_setup_welcome_eligible_at}`;
  }, [activeOffer, currentUserInfo?.website_setup_welcome_eligible_at, kind]);

  useEffect(() => {
    if (!enabled || !kind || !companyId || !managerId || !identity || typeof window === "undefined") {
      setOpen(false);
      return undefined;
    }
    const key = popupKey(companyId, managerId, identity);
    let cancelled = false;
    let retries = 0;
    const decide = () => {
      if (cancelled) return;
      // Do not stack this sales prompt on top of an onboarding or mandatory dialog.
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        if (retries++ < 5) window.setTimeout(decide, 750);
        return;
      }
      const preference = readPreference(key);
      const now = Date.now();
      if (preference.dismissed) return;
      if (preference.remindAt && now < preference.remindAt) return;
      if (preference.reminderShown) return;
      if (preference.remindAt && now >= preference.remindAt) {
        writePreference(key, { ...preference, reminderShown: true, shown: true });
      } else {
        writePreference(key, { ...preference, shown: true });
      }
      setOpen(true);
    };
    const timer = window.setTimeout(decide, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [companyId, enabled, identity, kind, managerId]);

  if (!kind || !companyId || !managerId || !identity) return null;
  const key = popupKey(companyId, managerId, identity);
  const dismiss = () => {
    writePreference(key, { ...readPreference(key), dismissed: true });
    setOpen(false);
  };
  const remindLater = () => {
    writePreference(key, { ...readPreference(key), remindAt: Date.now() + REMIND_LATER_MS });
    setOpen(false);
  };
  const openReview = () => {
    dismiss();
    setReviewOpen(true);
  };
  const currency = activeOffer?.currency || websitePackage?.currency || "usd";
  const commitments = activeOffer?.campaign_commitments || {};

  return <>
    <Dialog open={open} onClose={dismiss} fullWidth maxWidth="sm" aria-labelledby="website-design-popup-title">
      <DialogTitle id="website-design-popup-title" sx={{ pr: 7, pb: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <LocalOfferOutlinedIcon sx={{ color: "#f97316" }} />
          <Typography component="span" variant="h6" fontWeight={800}>
            {kind === "offer" ? "Your special offer is waiting!" : "Welcome to Schedulaa!"}
          </Typography>
        </Stack>
        <IconButton aria-label="Close website setup options" onClick={dismiss} sx={{ position: "absolute", right: 12, top: 12 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {kind === "offer" ? <Stack spacing={2}>
          <Typography>Let our team help you launch your website. We professionally customize an existing Schedulaa template for your business, with up to five pages.</Typography>
          <Box sx={{ p: 2, borderRadius: 2, bgcolor: "rgba(249, 115, 22, 0.08)" }}>
            <Typography variant="body2" color="text.secondary">Applied code</Typography>
            <Typography fontWeight={800}>{activeOffer.promotion_code}</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.5, sm: 2 }} sx={{ mt: 1 }}>
              <Typography sx={{ textDecoration: "line-through", color: "text.secondary" }}>{money(activeOffer.original_amount, currency)}</Typography>
              <Typography fontWeight={800} color="success.main">{money(activeOffer.final_amount, currency)} before tax</Typography>
              <Typography color="text.secondary">Save {money(activeOffer.discount_amount, currency)}</Typography>
            </Stack>
            {hasRealExpiry(activeOffer) ? <Typography variant="caption" color="text.secondary">Offer expires {new Date(activeOffer.stripe_expires_at).toLocaleString()} · {expiryLabel(activeOffer.stripe_expires_at)}</Typography> : null}
          </Box>
          {Object.keys(commitments).length > 0 ? <Alert severity="info">{commitments.website_design_products_limit != null ? `Up to ${commitments.website_design_products_limit} customer-provided products or services. ` : ""}{commitments.website_design_domain_connection_assistance ? "Domain connection assistance. " : ""}{commitments.website_design_revision_rounds != null ? `${commitments.website_design_revision_rounds} revision round${commitments.website_design_revision_rounds === 1 ? "" : "s"}. ` : ""}{commitments.website_design_delivery_business_days != null ? `${commitments.website_design_delivery_business_days}-business-day delivery target after we receive required materials.` : ""}</Alert> : null}
          <Typography variant="body2" color="text.secondary">One-time setup fee. Monthly subscription and domain registration are separate.</Typography>
        </Stack> : <Stack spacing={2}>
          <Typography>How would you like to build your website?</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <Box sx={{ flex: 1, p: 2, border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Typography fontWeight={800}>Build it yourself</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Use your free starter website and customize it at your own pace.</Typography>
              <Button sx={{ mt: 1.5 }} variant="outlined" onClick={() => { dismiss(); onBuildItYourself?.(); }}>Build my website</Button>
            </Box>
            <Box sx={{ flex: 1, p: 2, border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Typography fontWeight={800}>Let us build it for you</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Professional template-based setup with up to five website pages.</Typography>
              <Typography fontWeight={800} sx={{ mt: 1 }}>{websitePackage?.original_amount != null ? money(websitePackage.original_amount, websitePackage.currency) : "US$499"}</Typography>
              <Button sx={{ mt: 1 }} variant="contained" onClick={openReview}>Explore setup services</Button>
            </Box>
          </Stack>
          <Divider />
          <Typography variant="body2">Have a promotional code? <Link component="button" type="button" onClick={() => { dismiss(); onOpenOffers?.(); }}>Enter it here</Link>.</Typography>
          <Typography variant="body2" color="text.secondary">The free starter website does not include paid subscription features. Professional setup is not bespoke software development.</Typography>
        </Stack>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        {kind === "offer" ? <>
          <Button onClick={dismiss}>I’ll build it myself</Button>
          <Button onClick={remindLater}>Remind me later</Button>
          <Button variant="contained" onClick={openReview}>Claim my offer</Button>
        </> : <Button onClick={dismiss}>Skip for now</Button>}
      </DialogActions>
    </Dialog>
    <WebsiteDesignReviewDialog open={reviewOpen} onClose={() => setReviewOpen(false)} />
  </>;
}
