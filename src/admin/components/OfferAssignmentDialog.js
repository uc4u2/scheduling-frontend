import React, { useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControl, FormControlLabel, InputLabel, List, ListItem, ListItemButton,
  ListItemText, MenuItem, Select, Stack, Step, StepLabel, Stepper, Switch,
  TextField, Typography,
} from "@mui/material";
import platformAdminApi from "../../api/platformAdminApi";

const money = (amount, currency = "usd") => {
  if (amount == null) return "—";
  const value = amount / 100;
  const digits = Number.isInteger(value) ? 0 : 2;
  if (currency.toUpperCase() === "USD") return `US$${new Intl.NumberFormat(undefined, { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(value)}`;
  return new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase(), currencyDisplay: "code", minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(value);
};
const EMPTY_ARRAY = [];

export default function OfferAssignmentDialog({ open, onClose, promotions = EMPTY_ARRAY, initialPromotionId, initialCompanyIds = EMPTY_ARRAY, initialSelection = null, initialExcludedCompanyIds = EMPTY_ARRAY, onAssigned }) {
  const [step, setStep] = useState(0);
  const [promotionId, setPromotionId] = useState(initialPromotionId || "");
  const [companyIds, setCompanyIds] = useState(initialCompanyIds.map(Number));
  const [selection, setSelection] = useState(initialSelection);
  const [excludedCompanyIds, setExcludedCompanyIds] = useState(initialExcludedCompanyIds.map(Number));
  const [companies, setCompanies] = useState([]);
  const [query, setQuery] = useState("");
  const [popup, setPopup] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const activePromotions = useMemo(() => promotions.filter((promotion) => promotion.status === "active"), [promotions]);
  const selectedPromotion = activePromotions.find((promotion) => Number(promotion.id) === Number(promotionId));

  useEffect(() => {
    if (!open) return;
    setStep(0); setPromotionId(initialPromotionId || ""); setCompanyIds((initialCompanyIds || []).map(Number));
    setSelection(initialSelection); setExcludedCompanyIds((initialExcludedCompanyIds || []).map(Number));
    setPreview(null); setResult(null); setError(""); setPopup(false);
  }, [open, initialPromotionId, initialCompanyIds, initialSelection, initialExcludedCompanyIds]);

  useEffect(() => {
    if (!open || initialCompanyIds?.length || initialSelection?.all_matching) return undefined;
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const { data } = await platformAdminApi.get("/tenants", { params: { q: query || undefined, limit: 50 } });
        if (alive) setCompanies(data?.tenants || []);
      } catch { if (alive) setCompanies([]); }
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [open, query, initialCompanyIds, initialSelection?.all_matching]);

  const toggleCompany = (id) => setCompanyIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const buildPreview = async () => {
    const activeSelection = selection || { company_ids: companyIds };
    if (!selectedPromotion || (!activeSelection.all_matching && !companyIds.length)) { setError("Choose an active offer and at least one business."); return; }
    setBusy(true); setError("");
    try {
      const { data } = await platformAdminApi.post("/website-design/offer-assignments/preview", {
        promotion_id: selectedPromotion.id,
        selection: activeSelection,
        excluded_company_ids: excludedCompanyIds,
        show_dashboard_popup: popup,
        send_promotional_email: false,
      });
      setPreview(data.preview); setStep(2);
    } catch (requestError) { setError(requestError?.response?.data?.error || "Unable to review this assignment."); }
    finally { setBusy(false); }
  };
  const confirm = async () => {
    if (!preview) return;
    setBusy(true); setError("");
    try {
      const { data } = await platformAdminApi.post("/website-design/offer-assignments/confirm", { batch_id: preview.batch_id, selection_digest: preview.selection_digest });
      setResult(data?.result || null); onAssigned?.(data?.result);
    } catch (requestError) { setError(requestError?.response?.data?.error || "Unable to assign this offer."); }
    finally { setBusy(false); }
  };
  const selectedCount = selection?.matching_count != null
    ? Math.max(0, selection.matching_count - excludedCompanyIds.length)
    : companyIds.length;

  return <Dialog open={open} onClose={() => !busy && onClose?.()} fullWidth maxWidth="md" aria-labelledby="assign-offer-title">
    <DialogTitle id="assign-offer-title">Assign offer to businesses</DialogTitle>
    <DialogContent dividers><Stack spacing={2.25}>
      <Stepper activeStep={step}><Step><StepLabel>Offer & businesses</StepLabel></Step><Step><StepLabel>Notifications</StepLabel></Step><Step><StepLabel>Review</StepLabel></Step></Stepper>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {step === 0 ? <Stack spacing={2}>
        <FormControl fullWidth><InputLabel>Active offer</InputLabel><Select label="Active offer" value={promotionId} onChange={(event) => setPromotionId(event.target.value)}>{activePromotions.map((promotion) => <MenuItem key={promotion.id} value={promotion.id}>{promotion.campaign_name} ({promotion.promotion_code})</MenuItem>)}</Select></FormControl>
        {!activePromotions.length ? <Alert severity="info" action={<Stack direction="row" spacing={0.5}><Button size="small" onClick={() => window.location.assign("/admin/offers-promotions")}>Import existing offer</Button><Button size="small" onClick={() => window.location.assign("/admin/offers-promotions")}>Create offer</Button></Stack>}>No active offers available.</Alert> : null}
        {selectedPromotion ? <Alert severity="info"><strong>{selectedPromotion.campaign_name}</strong> · {money(selectedPromotion.original_amount, selectedPromotion.currency)} → {money(selectedPromotion.final_amount, selectedPromotion.currency)}{selectedPromotion.max_redemptions ? ` · ${selectedPromotion.redemption_count || 0}/${selectedPromotion.max_redemptions} redeemed` : " · unlimited redemptions"}. Assignments do not reserve a Stripe redemption.</Alert> : null}
        {(initialCompanyIds?.length || initialSelection?.all_matching) ? <Alert severity="success">{selectedCount} business{selectedCount === 1 ? " is" : "es are"} selected from Platform Command Center{excludedCompanyIds.length ? ` (${excludedCompanyIds.length} excluded)` : ""}.</Alert> : <><TextField label="Find businesses" value={query} onChange={(event) => setQuery(event.target.value)} fullWidth size="small"/><List dense disablePadding sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, maxHeight: 280, overflow: "auto" }}>{companies.map((company) => <ListItem key={company.id} disablePadding secondaryAction={<Checkbox edge="end" checked={companyIds.includes(company.id)} onChange={() => toggleCompany(company.id)} inputProps={{ "aria-label": `Select ${company.name}` }} />}><ListItemButton onClick={() => toggleCompany(company.id)}><ListItemText primary={company.name} secondary={`${company.slug} · ${company.email || "No email"}`} /></ListItemButton></ListItem>)}</List></>}
        <Typography variant="body2" color="text.secondary">{selectedCount} selected. The exact reviewed recipient list is snapshotted before assignment; changed searches cannot silently add businesses.</Typography>
      </Stack> : null}
      {step === 1 ? <Stack spacing={1.5}><Alert severity="info">This offer will appear in the selected businesses&apos; Offers page.</Alert><FormControlLabel control={<Switch checked={popup} onChange={(event) => setPopup(event.target.checked)} />} label="Show a dismissible dashboard popup"/></Stack> : null}
      {step === 2 && preview ? <Stack spacing={1.5}><Typography variant="h6">Review assignment</Typography>{result ? <Alert severity={result.assigned || result.reactivated ? "success" : "warning"}>Offer assigned to {(result.assigned || 0) + (result.reactivated || 0)} business{((result.assigned || 0) + (result.reactivated || 0)) === 1 ? "" : "es"}.{result.skipped && Object.values(result.skipped).some(Boolean) ? ` ${Object.values(result.skipped).reduce((total, value) => total + Number(value || 0), 0)} skipped.` : ""}{result.failed ? ` ${result.failed} failed.` : ""}</Alert> : <><Alert severity="info"><strong>{preview.counts?.eligible || 0}</strong> new eligible assignment{preview.counts?.eligible === 1 ? "" : "s"} will be created. This does not charge customers, consume a redemption, or replace an existing saved offer.</Alert><Box component="dl" sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 1, m: 0 }}>{[["Selected", preview.counts?.selected], ["Already assigned", preview.counts?.already_assigned], ["Already purchased", preview.counts?.purchased], ["Disabled or ineligible", preview.counts?.disabled], ["New dashboard offers", preview.counts?.eligible]].map(([label, value]) => <React.Fragment key={label}><Typography component="dt" color="text.secondary">{label}</Typography><Typography component="dd" sx={{ m: 0, fontWeight: 750 }}>{value ?? 0}</Typography></React.Fragment>)}</Box>{preview.promotion?.max_redemptions ? <Alert severity="warning">Stripe has a limited redemption capacity. An assignment does not reserve a redemption.</Alert> : null}</>}</Stack> : null}
    </Stack></DialogContent>
    <DialogActions><Button onClick={onClose} disabled={busy}>{result ? "Done" : "Cancel"}</Button>{!result && step > 0 ? <Button onClick={() => setStep((current) => current - 1)} disabled={busy}>Back</Button> : null}{step === 0 ? <Button variant="contained" onClick={() => setStep(1)} disabled={!selectedPromotion || !selectedCount}>Next</Button> : null}{step === 1 ? <Button variant="contained" onClick={buildPreview} disabled={busy}>{busy ? "Reviewing…" : "Review recipients"}</Button> : null}{step === 2 && !result ? <Button variant="contained" onClick={confirm} disabled={busy || !(preview?.counts?.eligible)}>{busy ? "Assigning…" : `Assign offer to ${preview?.counts?.eligible || 0} business${(preview?.counts?.eligible || 0) === 1 ? "" : "es"}`}</Button> : null}</DialogActions>
  </Dialog>;
}
