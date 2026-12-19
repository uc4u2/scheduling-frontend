import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, Grid, InputLabel,
  MenuItem, Paper, Select, Stack, Step, StepLabel, Stepper, Table,
  TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import TimezoneSelect from "../../components/TimezoneSelect";
import { formatDateTimeInTz } from "../../utils/datetime";
import { getUserTimezone } from "../../utils/timezone";
import {
  archiveWebsiteDesignPromotion, createWebsiteDesignPromotionDraft,
  duplicateWebsiteDesignPromotion, getWebsiteDesignPromotionConfig,
  importWebsiteDesignPromotion, listWebsiteDesignPromotions,
  previewWebsiteDesignPromotionImport, publishWebsiteDesignPromotion,
  updateWebsiteDesignPromotionDraft,
} from "../../api/platformAdminWebsiteDesignPromotions";

const steps = ["Campaign details", "Package & visibility", "Preview & publish"];
const money = (amount, currency = "usd") => amount == null ? "—" : new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);
const emptyForm = (defaults = {}) => ({
  campaign_name: "",
  promotion_code: "",
  discount_type: "amount",
  amount_off: "",
  percent_off: "",
  expires_at: "",
  expiration_timezone: getUserTimezone() || "America/Toronto",
  max_redemptions: "",
  visibility: "promo_code_only",
  campaign_commitments: defaults.campaign_commitments || {
    website_design_products_limit: 20,
    website_design_domain_connection_assistance: true,
    website_design_revision_rounds: 1,
    website_design_delivery_business_days: 7,
  },
});

function CommitmentSummary({ commitments = {} }) {
  const items = [
    commitments.website_design_products_limit != null && `Up to ${commitments.website_design_products_limit} customer-provided products or services`,
    commitments.website_design_domain_connection_assistance && "Domain connection assistance",
    commitments.website_design_revision_rounds != null && `${commitments.website_design_revision_rounds} revision round${commitments.website_design_revision_rounds === 1 ? "" : "s"}`,
    commitments.website_design_delivery_business_days != null && `${commitments.website_design_delivery_business_days}-business-day delivery target after required materials`,
  ].filter(Boolean);
  return <Stack component="ul" spacing={0.55} sx={{ my: 0, pl: 2.5 }}>{items.map((item) => <Typography key={item} component="li" variant="body2">{item}</Typography>)}</Stack>;
}

function OfferPreview({ form, price }) {
  const original = price?.original_amount || 0;
  const discount = form.discount_type === "percent"
    ? Math.round(original * (Number(form.percent_off) || 0) / 100)
    : Number(form.amount_off) || 0;
  const final = Math.max(0, original - discount);
  return <Card variant="outlined" sx={{ borderRadius: 2.5, bgcolor: "background.paper" }}>
    <CardContent>
      <Stack spacing={1.25}>
        <Typography variant="overline" color="primary" fontWeight={800}>Customer preview</Typography>
        <Typography variant="h6" fontWeight={800}>{form.campaign_name || "Seasonal Website Setup"}</Typography>
        <Stack direction="row" spacing={1} alignItems="baseline"><Typography variant="body2" sx={{ textDecoration: "line-through" }}>{money(original, price?.currency)}</Typography><Typography variant="h5" fontWeight={850}>{money(final, price?.currency)}</Typography></Stack>
        <Typography variant="body2" color="success.dark" fontWeight={700}>Save {money(discount, price?.currency)} · Code {form.promotion_code || "PROMO"}</Typography>
        <CommitmentSummary commitments={form.campaign_commitments} />
        <Typography variant="caption" color="text.secondary">Template-based Basic Website Setup. Domain purchase/registration and monthly subscription fees are separate.</Typography>
      </Stack>
    </CardContent>
  </Card>;
}

export default function OffersPromotionsPage() {
  const viewerTimezone = useMemo(() => getUserTimezone(), []);
  const [config, setConfig] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [form, setForm] = useState(emptyForm());
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importCode, setImportCode] = useState("");
  const [importPreview, setImportPreview] = useState(null);
  const [preview, setPreview] = useState(null);

  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    try {
      const [configData, listData] = await Promise.all([
        getWebsiteDesignPromotionConfig(),
        listWebsiteDesignPromotions({ q: query || undefined, status: status || undefined, refresh: refresh ? 1 : undefined }),
      ]);
      setConfig(configData);
      setPromotions(listData?.promotions || []);
      setError("");
    } catch (requestError) {
      setError(requestError?.response?.data?.error || "Unable to load offers and promotions.");
    } finally { setLoading(false); }
  }, [query, status]);

  useEffect(() => { load(); }, [load]);
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const updateCommitment = (field, value) => setForm((current) => ({ ...current, campaign_commitments: { ...current.campaign_commitments, [field]: value } }));
  const openNew = () => { setEditing(null); setForm(emptyForm(config?.defaults)); setActiveStep(0); setWizardOpen(true); };
  const openEdit = (promotion, duplicate = false) => {
    setEditing(duplicate ? { ...promotion, duplicate: true } : promotion);
    setForm({
      ...emptyForm(config?.defaults), ...promotion,
      amount_off: promotion.amount_off ?? "", percent_off: promotion.percent_off ?? "",
      expires_at: promotion.expires_at ? promotion.expires_at.slice(0, 16) : "",
      campaign_commitments: promotion.campaign_commitments || emptyForm(config?.defaults).campaign_commitments,
      promotion_code: duplicate ? "" : promotion.promotion_code,
      campaign_name: duplicate ? `${promotion.campaign_name} copy` : promotion.campaign_name,
    });
    setActiveStep(0); setWizardOpen(true);
  };
  const closeWizard = () => { if (!saving) setWizardOpen(false); };
  const persist = async (publish = false) => {
    setSaving(true); setError("");
    try {
      let saved;
      if (editing?.duplicate) saved = await duplicateWebsiteDesignPromotion(editing.id, form);
      else if (editing) saved = await updateWebsiteDesignPromotionDraft(editing.id, form);
      else saved = await createWebsiteDesignPromotionDraft(form);
      if (publish) await publishWebsiteDesignPromotion(saved.promotion.id);
      setWizardOpen(false);
      await load();
    } catch (requestError) {
      setError(requestError?.response?.data?.error || "We could not save this promotion. Review the details and try again.");
    } finally { setSaving(false); }
  };
  const doArchive = async (promotion) => {
    if (!window.confirm(`Archive ${promotion.promotion_code}? This disables its Stripe Promotion Code but preserves purchases.`)) return;
    try { await archiveWebsiteDesignPromotion(promotion.id); await load(); }
    catch (requestError) { setError(requestError?.response?.data?.error || "Unable to archive this promotion."); }
  };
  const copy = async (value) => { try { await navigator.clipboard.writeText(value); } catch { setError("Copy the code manually."); } };
  const checkImport = async () => {
    try { const data = await previewWebsiteDesignPromotionImport(importCode); setImportPreview(data.offer); setError(""); }
    catch (requestError) { setImportPreview(null); setError(requestError?.response?.data?.error || "This code could not be imported."); }
  };
  const importOffer = async () => {
    try { await importWebsiteDesignPromotion({ promotion_code: importCode, visibility: "promo_code_only" }); setImportOpen(false); setImportPreview(null); await load(); }
    catch (requestError) { setError(requestError?.response?.data?.error || "Unable to import this promotion."); }
  };
  const price = config?.price;

  return <Box sx={{ maxWidth: 1400, mx: "auto" }}>
    <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
      <Box><Stack direction="row" alignItems="center" spacing={1}><LocalOfferOutlinedIcon color="primary"/><Typography variant="h4" fontWeight={800}>Offers & Promotions</Typography></Stack><Typography color="text.secondary" sx={{ mt: 0.75 }}>Create, publish, import, and safely retire professional Website Design promotions.</Typography></Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}><Button variant="outlined" onClick={() => setImportOpen(true)}>Import existing offer</Button><Button variant="contained" startIcon={<AddRoundedIcon />} onClick={openNew}>Create offer</Button></Stack>
    </Stack>
    {error ? <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert> : null}
    <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2.5 }}><Stack direction={{ xs: "column", md: "row" }} spacing={1.5}><TextField label="Search campaign or promo code" value={query} onChange={(e) => setQuery(e.target.value)} fullWidth size="small"/><FormControl size="small" sx={{ minWidth: 180 }}><InputLabel>Status</InputLabel><Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><MenuItem value="">All statuses</MenuItem>{["draft", "active", "expired", "archived", "unavailable", "publishing_failed"].map((item) => <MenuItem value={item} key={item}>{item.replaceAll("_", " ")}</MenuItem>)}</Select></FormControl><Button variant="outlined" onClick={() => load(true)}>Refresh Stripe status</Button></Stack></Paper>
    <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: "auto" }}>
      <Table size="small" sx={{ minWidth: 1050 }}><TableHead><TableRow><TableCell>Campaign</TableCell><TableCell>Promo code</TableCell><TableCell>Price</TableCell><TableCell>Discount</TableCell><TableCell>Redemptions</TableCell><TableCell>Expires</TableCell><TableCell>Visibility</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead><TableBody>
        {!loading && promotions.length === 0 ? <TableRow><TableCell colSpan={9}><Typography color="text.secondary" sx={{ py: 2 }}>No Website Design promotions match this view.</Typography></TableCell></TableRow> : null}
        {promotions.map((promotion) => <TableRow key={promotion.id} hover><TableCell><Typography fontWeight={700}>{promotion.campaign_name}</Typography><Typography variant="caption" color="text.secondary">Basic Website Setup</Typography></TableCell><TableCell><Button size="small" endIcon={<ContentCopyRoundedIcon fontSize="small" />} onClick={() => copy(promotion.promotion_code)}>{promotion.promotion_code}</Button></TableCell><TableCell><Typography>{money(promotion.final_amount, promotion.currency)}</Typography><Typography variant="caption" color="text.secondary">{money(promotion.original_amount, promotion.currency)} regular</Typography></TableCell><TableCell>{promotion.discount_type === "percent" ? `${promotion.percent_off}% off` : money(promotion.discount_amount, promotion.currency)}</TableCell><TableCell>{promotion.redemption_count}{promotion.max_redemptions ? ` / ${promotion.max_redemptions}` : ""}</TableCell><TableCell>{promotion.expires_at ? <>{formatDateTimeInTz(promotion.expires_at, viewerTimezone)}<Typography variant="caption" display="block" color="text.secondary">Campaign timezone: {promotion.expiration_timezone}</Typography></> : "No Stripe expiry"}</TableCell><TableCell>{promotion.visibility === "all_eligible" ? "All eligible businesses" : "Promo code only"}</TableCell><TableCell><Chip size="small" label={promotion.status.replaceAll("_", " ")} color={promotion.status === "active" ? "success" : promotion.status === "draft" ? "default" : "warning"} /></TableCell><TableCell align="right"><Stack direction="row" justifyContent="flex-end" spacing={0.5}><Button size="small" onClick={() => setPreview(promotion)}>Preview</Button>{promotion.stripe_dashboard_url ? <Button size="small" component="a" href={promotion.stripe_dashboard_url} target="_blank" rel="noreferrer" endIcon={<OpenInNewRoundedIcon fontSize="small" />}>Stripe</Button> : null}{promotion.status === "draft" || promotion.status === "publishing_failed" ? <Button size="small" onClick={() => openEdit(promotion)}>Edit</Button> : null}<Button size="small" onClick={() => openEdit(promotion, true)}>Duplicate</Button>{promotion.status !== "archived" ? <Button size="small" color="warning" onClick={() => doArchive(promotion)}>Archive</Button> : null}</Stack></TableCell></TableRow>)}
      </TableBody></Table>
    </Paper>
    <Dialog open={wizardOpen} onClose={closeWizard} fullWidth maxWidth="md"><DialogTitle>{editing?.duplicate ? "Duplicate offer" : editing ? "Edit draft" : "Create Website Design offer"}</DialogTitle><DialogContent dividers><Stepper activeStep={activeStep} sx={{ mb: 3 }}>{steps.map((label) => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}</Stepper>{activeStep === 0 ? <Stack spacing={2}><TextField label="Campaign name" value={form.campaign_name} onChange={(e) => update("campaign_name", e.target.value)} required fullWidth/><TextField label="Promotion code" value={form.promotion_code} onChange={(e) => update("promotion_code", e.target.value.toUpperCase())} required helperText="Letters, numbers, dashes, and underscores only." fullWidth/><Alert severity="info">Basic Website Setup uses the configured Stripe price: <strong>{money(price?.original_amount, price?.currency)}</strong>.</Alert><Stack direction={{ xs: "column", sm: "row" }} spacing={2}><FormControl fullWidth><InputLabel>Discount</InputLabel><Select label="Discount" value={form.discount_type} onChange={(e) => update("discount_type", e.target.value)}><MenuItem value="amount">Fixed amount</MenuItem><MenuItem value="percent">Percentage</MenuItem></Select></FormControl>{form.discount_type === "amount" ? <TextField label={`Discount amount (${(price?.currency || "usd").toUpperCase()} cents)`} type="number" value={form.amount_off} onChange={(e) => update("amount_off", e.target.value)} fullWidth/> : <TextField label="Percentage off" type="number" value={form.percent_off} onChange={(e) => update("percent_off", e.target.value)} fullWidth/>}</Stack><Stack direction={{ xs: "column", sm: "row" }} spacing={2}><TextField label="Expires" type="datetime-local" value={form.expires_at} onChange={(e) => update("expires_at", e.target.value)} InputLabelProps={{ shrink: true }} fullWidth/><TimezoneSelect inputId="promotion-expiry-timezone" label="Expiration timezone" value={form.expiration_timezone} onChange={(value) => update("expiration_timezone", value)} showQuickAction /></Stack><TextField label="Maximum redemptions (optional)" type="number" value={form.max_redemptions} onChange={(e) => update("max_redemptions", e.target.value)} fullWidth/></Stack> : null}{activeStep === 1 ? <Stack spacing={2}><Alert severity="info">Basic Website Setup remains template-based and limited to up to five pages. Domain purchase/registration and monthly subscriptions are separate.</Alert><Grid container spacing={2}><Grid item xs={12} sm={6}><TextField fullWidth label="Products/services limit" type="number" value={form.campaign_commitments.website_design_products_limit} onChange={(e) => updateCommitment("website_design_products_limit", e.target.value)} /></Grid><Grid item xs={12} sm={6}><TextField fullWidth label="Revision rounds" type="number" value={form.campaign_commitments.website_design_revision_rounds} onChange={(e) => updateCommitment("website_design_revision_rounds", e.target.value)} /></Grid><Grid item xs={12} sm={6}><TextField fullWidth label="Delivery business days" type="number" value={form.campaign_commitments.website_design_delivery_business_days} onChange={(e) => updateCommitment("website_design_delivery_business_days", e.target.value)} /></Grid><Grid item xs={12} sm={6}><FormControl fullWidth><InputLabel>Domain connection assistance</InputLabel><Select label="Domain connection assistance" value={String(form.campaign_commitments.website_design_domain_connection_assistance)} onChange={(e) => updateCommitment("website_design_domain_connection_assistance", e.target.value === "true")}><MenuItem value="true">Included</MenuItem><MenuItem value="false">Not included</MenuItem></Select></FormControl></Grid></Grid><FormControl fullWidth><InputLabel>Visibility</InputLabel><Select label="Visibility" value={form.visibility} onChange={(e) => update("visibility", e.target.value)}><MenuItem value="promo_code_only">Promo code only</MenuItem><MenuItem value="all_eligible">All eligible businesses</MenuItem></Select></FormControl><Typography variant="body2" color="text.secondary">All eligible businesses can review and explicitly save this offer; their existing saved promotion is never replaced automatically.</Typography></Stack> : null}{activeStep === 2 ? <OfferPreview form={form} price={price} /> : null}</DialogContent><DialogActions><Button onClick={closeWizard} disabled={saving}>Cancel</Button>{activeStep > 0 ? <Button onClick={() => setActiveStep((value) => value - 1)} disabled={saving}>Back</Button> : null}{activeStep < 2 ? <Button variant="contained" onClick={() => setActiveStep((value) => value + 1)}>Next</Button> : <><Button onClick={() => persist(false)} disabled={saving}>{saving ? "Saving…" : "Save draft"}</Button><Button variant="contained" onClick={() => persist(true)} disabled={saving}>{saving ? "Publishing…" : "Publish offer"}</Button></>}</DialogActions></Dialog>
    <Dialog open={importOpen} onClose={() => setImportOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Import existing Stripe offer</DialogTitle><DialogContent dividers><Stack spacing={2}><Typography variant="body2" color="text.secondary">Import reads an existing eligible Website Design Promotion Code. It never recreates or modifies Stripe objects.</Typography><Stack direction={{ xs: "column", sm: "row" }} spacing={1}><TextField label="Promotion code" value={importCode} onChange={(e) => setImportCode(e.target.value.toUpperCase())} fullWidth/><Button variant="outlined" onClick={checkImport} disabled={!importCode}>Preview</Button></Stack>{importPreview ? <Alert severity="success">{importPreview.promotion_code}: {money(importPreview.original_amount, importPreview.currency)} → {money(importPreview.final_amount, importPreview.currency)}. It will default to Promo code only visibility.</Alert> : null}</Stack></DialogContent><DialogActions><Button onClick={() => setImportOpen(false)}>Cancel</Button><Button variant="contained" onClick={importOffer} disabled={!importPreview}>Import offer</Button></DialogActions></Dialog>
    <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} fullWidth maxWidth="sm"><DialogTitle>Customer offer preview</DialogTitle><DialogContent dividers>{preview ? <OfferPreview form={{ ...preview, campaign_commitments: preview.campaign_commitments }} price={{ original_amount: preview.original_amount, currency: preview.currency }} /> : null}</DialogContent><DialogActions><Button onClick={() => setPreview(null)}>Close</Button></DialogActions></Dialog>
  </Box>;
}
