import React, { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
import useWebsiteDesignOffer from "./useWebsiteDesignOffer";
import WebsiteDesignReviewDialog from "./WebsiteDesignReviewDialog";
import WebsiteDesignCommitments from "./WebsiteDesignCommitments";
import WebsiteDesignPromoEntry from "./WebsiteDesignPromoEntry";
import { formatWebsiteDesignMoney, isWebsiteDesignOfferActive } from "./websiteDesignOfferState";

export default function WebsiteDesignTierCard({ service, requestedCode, onOtherService }) {
  const { offer, assignedOffers, loading, error, resolved, refresh, claimAssignedOffer } = useWebsiteDesignOffer({ serviceKey: service.service_key });
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (requestedCode) setDetailsOpen(true); }, [requestedCode]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60000); return () => window.clearInterval(timer); }, []);
  const active = isWebsiteDesignOfferActive(offer, now) ? offer : null;
  const assignment = assignedOffers.find((item) => item.status === "available" && item.promotion?.service_key === service.service_key && (!item.promotion.expires_at || new Date(item.promotion.expires_at).getTime() > now));
  const display = active || assignment?.promotion;
  const expiresAt = display?.stripe_expires_at || (!active ? display?.expires_at : null);
  const minutesRemaining = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 60000)) : null;
  const purchased = Boolean(offer?.paid_at || offer?.status === "redeemed");
  const ready = resolved && !loading && !error && service.available && !purchased;
  const price = display?.final_amount ?? service.original_amount;
  const currency = display?.currency || service.currency;
  const claim = async (replace = false) => {
    try {
      await claimAssignedOffer(assignment.id, { confirmReplace: replace });
      setConfirmReplace(false);
      setMessage("");
    } catch (failure) {
      if (failure?.response?.data?.error === "existing_saved_offer_requires_confirmation") setConfirmReplace(true);
      else setMessage("This offer could not be claimed. Please try again.");
    }
  };
  return <>
    <Card variant="outlined" sx={{ borderRadius: 2.5, height: "100%" }}><CardContent><Stack spacing={1.25} alignItems="flex-start">
      <Typography variant="h6" fontWeight={800}>{service.name}</Typography>
      {assignment ? <Chip size="small" label="Special offer" sx={{ color: "#9a3412", bgcolor: "#ffedd5", border: "1px solid #fdba74" }} /> : service.service_key === "website_design_growth" ? <Chip size="small" label="Recommended" /> : null}
      {minutesRemaining != null && Number.isFinite(minutesRemaining) ? <Typography variant="caption" color="text.secondary">Offer ends in {Math.floor(minutesRemaining / 1440)}d {Math.floor((minutesRemaining % 1440) / 60)}h {minutesRemaining % 60}m</Typography> : null}
      {!resolved || loading ? <Typography>Loading offer…</Typography> : error ? <Button onClick={refresh}>Retry</Button> : !service.available ? <Typography color="text.secondary">Pricing unavailable</Typography> : purchased ? <Typography>Purchased</Typography> : <Typography fontWeight={800}>{service.starting_price ? "From " : ""}{formatWebsiteDesignMoney(price, currency)}</Typography>}
      <Button variant="outlined" onClick={() => setDetailsOpen(true)}>View details</Button>
    </Stack></CardContent></Card>
    <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} fullWidth maxWidth="sm"><DialogTitle>{service.name}</DialogTitle><DialogContent dividers><Stack spacing={2}>
      {message ? <Alert severity="error">{message}</Alert> : null}
      {!ready ? <Typography>{purchased ? "This service has been purchased." : "Pricing or offer details are unavailable. Please try again."}</Typography> : <><Typography variant="h5" fontWeight={800}>{service.starting_price ? "From " : ""}{formatWebsiteDesignMoney(price, currency)}</Typography>{display ? <Typography color="text.secondary">Regular {formatWebsiteDesignMoney(display.original_amount, currency)} · Save {formatWebsiteDesignMoney(display.discount_amount, currency)}</Typography> : null}{active ? <Typography>{active.promotion_code} applied</Typography> : assignment ? <Typography>No payment required to claim.</Typography> : null}<Box component="ul">{(service.includes || []).map((item) => <li key={item}>{item}</li>)}</Box><WebsiteDesignCommitments commitments={display?.campaign_commitments || {}} /><Typography variant="body2" color="text.secondary">One-time setup. Subscription and domain registration costs are separate. Additional custom requirements may be quoted separately.</Typography></>}
      {ready ? <WebsiteDesignPromoEntry key={requestedCode || service.service_key} initialCode={requestedCode || ""} expectedServiceKey={service.service_key} onOtherService={(key, code) => { setDetailsOpen(false); onOtherService?.(key, code); }} /> : null}
    </Stack></DialogContent><DialogActions><Button onClick={() => setDetailsOpen(false)}>Close</Button>{ready ? <Button variant="contained" onClick={() => assignment && !active ? claim() : setReviewOpen(true)}>{assignment && !active ? "Claim offer" : "Review setup"}</Button> : null}</DialogActions></Dialog>
    <Dialog open={confirmReplace} onClose={() => setConfirmReplace(false)}><DialogTitle>Replace your saved offer?</DialogTitle><DialogActions><Button onClick={() => setConfirmReplace(false)}>Cancel</Button><Button onClick={() => claim(true)}>Replace offer</Button></DialogActions></Dialog>
    <WebsiteDesignReviewDialog open={reviewOpen} onClose={() => setReviewOpen(false)} serviceKey={service.service_key} regularPrice={service} />
  </>;
}
