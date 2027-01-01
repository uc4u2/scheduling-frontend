import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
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
import WebsiteDesignCommitments from "../website/WebsiteDesignCommitments";
import { formatWebsiteDesignMoney, isWebsiteDesignOfferActive } from "../website/websiteDesignOfferState";

const REMIND_LATER_MS = 3 * 24 * 60 * 60 * 1000;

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
  const value = offer?.stripe_expires_at || offer?.expires_at;
  return Boolean(value && new Date(value).getTime() > Date.now());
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
  savedOffers = [],
  assignedOffers = [],
  availableServices = null,
  websitePackage,
  enabled,
  onBuildItYourself,
  onCustomizeWithAI,
  onOpenOffers,
  suppress = false,
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const companyId = currentUserInfo?.company?.id;
  const managerId = currentUserInfo?.id;
  const activeOffer = isWebsiteDesignOfferActive(offer) && websitePackage?.original_amount === offer.original_amount ? offer : null;
  const assignedOffer = assignedOffers.find((assignment) => (
    assignment.status === "available" && assignment.show_dashboard_popup && assignment.promotion
    && (!assignment.promotion.expires_at || new Date(assignment.promotion.expires_at).getTime() > Date.now())
    && (assignment.promotion.max_redemptions == null || (assignment.promotion.stripe_times_redeemed || 0) < assignment.promotion.max_redemptions)
    && (!availableServices || availableServices.some((service) => service.service_key === assignment.promotion.service_key && service.available && service.original_amount === assignment.promotion.original_amount && String(service.currency || "").toLowerCase() === String(assignment.promotion.currency || "").toLowerCase()))
    && ![...savedOffers, offer].some((saved) => saved && saved.service_key === assignment.promotion.service_key && (
      saved.paid_at || saved.status === "purchased" || saved.status === "redeemed" ||
      (isWebsiteDesignOfferActive(saved) && saved.promotion_identity && saved.promotion_identity === assignment.promotion.promotion_identity)
    ))
  )) || null;
  const welcomeEligible = Boolean(
    currentUserInfo?.is_primary && currentUserInfo?.website_setup_welcome_eligible_at
  );
  const purchased = offer?.status === "redeemed" || Boolean(offer?.paid_at);
  const kind = assignedOffer ? "assigned" : !purchased && activeOffer ? "offer" : !purchased && offer?.status !== "active" && welcomeEligible ? "welcome" : null;
  const identity = useMemo(() => {
    if (!kind) return null;
    return kind === "offer"
      ? `offer:${activeOffer.identity || activeOffer.promotion_code || "active"}`
      : kind === "assigned"
        ? `assigned:${assignedOffer.id}:${assignedOffer.promotion?.id || "offer"}`
      : `welcome:${currentUserInfo.website_setup_welcome_eligible_at}`;
  }, [activeOffer, assignedOffer, currentUserInfo?.website_setup_welcome_eligible_at, kind]);

  useEffect(() => {
    if (suppress || !enabled || !kind || !companyId || !managerId || !identity || typeof window === "undefined") {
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
  }, [companyId, enabled, identity, kind, managerId, suppress]);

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
  const visibleOffer = kind === "assigned" ? assignedOffer?.promotion : activeOffer;
  const currency = visibleOffer?.currency || websitePackage?.currency || "usd";
  const commitments = visibleOffer?.campaign_commitments || {};
  const padding = onCustomizeWithAI ? { xs: 1, sm: 2 } : 2;

  return <>
    <Dialog open={open} onClose={dismiss} fullWidth maxWidth={onCustomizeWithAI ? "md" : "sm"} aria-labelledby="website-design-popup-title">
      <DialogTitle id="website-design-popup-title" sx={{ pr: 7, pb: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <LocalOfferOutlinedIcon sx={{ color: "#f97316" }} />
          <Typography component="span" variant="h6" fontWeight={800}>
            {kind === "offer" || kind === "assigned" ? "Your special offer is waiting!" : "Welcome to Schedulaa!"}
          </Typography>
        </Stack>
        <IconButton aria-label="Close website setup options" onClick={dismiss} sx={{ position: "absolute", right: 12, top: 12 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {kind === "offer" || kind === "assigned" ? <Stack spacing={2}>
          <Typography>Let our team help you launch your website with professional setup tailored to your business.</Typography>
          <Box sx={{ p: 2, borderRadius: 2, bgcolor: "rgba(249, 115, 22, 0.08)" }}>
            <Typography variant="body2" color="text.secondary">{kind === "assigned" ? "Your offer code" : "Applied code"}</Typography>
            <Typography fontWeight={800}>{visibleOffer.promotion_code}</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.5, sm: 2 }} sx={{ mt: 1 }}>
              <Typography sx={{ textDecoration: "line-through", color: "text.secondary" }}>{formatWebsiteDesignMoney(visibleOffer.original_amount, currency)}</Typography>
              <Typography fontWeight={800} color="success.main">Your website setup price: {formatWebsiteDesignMoney(visibleOffer.final_amount, currency)}</Typography>
              <Typography color="text.secondary">Save {formatWebsiteDesignMoney(visibleOffer.discount_amount, currency)}</Typography>
            </Stack>
            {hasRealExpiry(visibleOffer) ? <Typography variant="caption" color="text.secondary">Offer expires {new Date(visibleOffer.stripe_expires_at || visibleOffer.expires_at).toLocaleString()} · {expiryLabel(visibleOffer.stripe_expires_at || visibleOffer.expires_at)}</Typography> : null}
          </Box>
          <WebsiteDesignCommitments commitments={commitments} compact />
          <Typography variant="body2" color="text.secondary">One-time setup fee. Monthly subscription and domain registration are separate.</Typography>
        </Stack> : <Stack spacing={onCustomizeWithAI ? 1 : 2}>
          <Typography>How would you like to build your website?</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={onCustomizeWithAI ? 1 : 1.5}>
            <Box sx={{ flex: 1, p: padding, border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Typography fontWeight={800}>Build it yourself</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Use your free website and customize it at your own pace.</Typography>
              <Button sx={{ mt: 1.5 }} variant="outlined" onClick={() => { dismiss(); onBuildItYourself?.(); }}>Build my website</Button>
            </Box>
            <Box sx={{ flex: 1, p: padding, border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Typography fontWeight={800}>Let us build it for you</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Professional template-based setup with up to five website pages.</Typography>
              {websitePackage?.original_amount != null ? <Typography fontWeight={800} sx={{ mt: 1 }}>{formatWebsiteDesignMoney(websitePackage.original_amount, websitePackage.currency)}</Typography> : null}
              <Button sx={{ mt: 1 }} variant="contained" onClick={openReview}>Explore setup services</Button>
            </Box>
            {onCustomizeWithAI && <Box sx={{ flex: 1, p: padding, border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Typography fontWeight={800}>{t("settings.aiAssistants.discovery.aiTitle", "Work with AI")}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {t("settings.aiAssistants.discovery.example", "Ask your assistant to draft a page for a spring promotion. Preview it privately before publishing.")}
              </Typography>
              <Button sx={{ mt: 1.5 }} variant="outlined" onClick={() => { dismiss(); onCustomizeWithAI(); }}>
                {t("settings.aiAssistants.discovery.customize", "Customize with AI")}
              </Button>
            </Box>}
          </Stack>
          <Divider />
          <Typography variant="body2">Have a promotional code? <Link component="button" type="button" onClick={() => { dismiss(); onOpenOffers?.(); }}>Enter it here</Link>.</Typography>
          <Typography variant="body2" color="text.secondary">The free website does not include paid subscription features. Professional setup is not bespoke software development.</Typography>
        </Stack>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        {kind === "offer" || kind === "assigned" ? <>
          <Button onClick={dismiss}>I’ll build it myself</Button>
          <Button onClick={remindLater}>Remind me later</Button>
          <Button variant="contained" onClick={kind === "assigned" ? () => { dismiss(); onOpenOffers?.(visibleOffer?.service_key, visibleOffer?.promotion_code); } : openReview}>{kind === "assigned" ? "View offer" : "Claim my offer"}</Button>
        </> : <Button onClick={dismiss}>Skip for now</Button>}
      </DialogActions>
    </Dialog>
    <WebsiteDesignReviewDialog open={reviewOpen} onClose={() => setReviewOpen(false)} />
  </>;
}
