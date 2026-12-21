import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, Grid, InputLabel,
  IconButton, MenuItem, Paper, Select, Stack, Step, StepLabel, Stepper, Table,
  TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import TimezoneSelect from "../../components/TimezoneSelect";
import WebsiteDesignCommitments from "../../components/website/WebsiteDesignCommitments";
import { formatDateTimeInTz } from "../../utils/datetime";
import { getUserTimezone } from "../../utils/timezone";
import { websiteDesignPromotionsHelp } from "../content/websiteDesignPromotionsHelp";
import OfferAssignmentDialog from "../components/OfferAssignmentDialog";
import platformAdminApi from "../../api/platformAdminApi";
import { formatMinorUnitsForInput, parseCurrencyInputToMinor, parseMaximumRedemptions } from "../utils/websiteDesignPromotionMoney";
import {
  archiveWebsiteDesignPromotion, createWebsiteDesignPromotionDraft,
  duplicateWebsiteDesignPromotion, getWebsiteDesignPromotionConfig,
  importWebsiteDesignPromotion, listWebsiteDesignPromotions,
  previewWebsiteDesignPromotionImport, publishWebsiteDesignPromotion,
  updateWebsiteDesignPromotionDraft,
} from "../../api/platformAdminWebsiteDesignPromotions";

const steps = ["Campaign details", "Package & visibility", "Preview & publish"];
const promotionStatusSx = (status) => {
  const tones = {
    active: { color: "#166534", bgcolor: "#dcfce7", borderColor: "#86efac" },
    draft: { color: "#334155", bgcolor: "#f1f5f9", borderColor: "#cbd5e1" },
    archived: { color: "#334155", bgcolor: "#f1f5f9", borderColor: "#cbd5e1" },
  };
  return { ...(tones[status] || { color: "#9a3412", bgcolor: "#ffedd5", borderColor: "#fdba74" }), border: "1px solid", fontWeight: 700 };
};
const money = (amount, currency = "usd") => {
  if (amount == null) return "—";
  const value = amount / 100;
  const digits = Number.isInteger(value) ? 0 : 2;
  const code = currency.toUpperCase();
  if (code === "USD") return `US$${new Intl.NumberFormat(undefined, { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(value)}`;
  return new Intl.NumberFormat(undefined, { style: "currency", currency: code, currencyDisplay: "code", minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(value);
};
const emptyForm = (defaults = {}) => ({
  campaign_name: "",
  promotion_code: "",
  service_key: "website_design_basic",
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

function OfferPreview({ form, price }) {
  const original = price?.original_amount || 0;
  const amountResult = parseCurrencyInputToMinor(form.amount_off);
  const discount = form.discount_type === "percent"
    ? Math.round(original * (Number(form.percent_off) || 0) / 100)
    : amountResult.value || 0;
  const final = Math.max(0, original - discount);
  return <Card variant="outlined" sx={{ borderRadius: 2.5, bgcolor: "background.paper" }}>
    <CardContent>
      <Stack spacing={1.25}>
        <Typography variant="overline" color="primary" fontWeight={800}>Customer preview</Typography>
        <Typography variant="h6" fontWeight={800}>{form.campaign_name || "Seasonal Website Setup"}</Typography>
        <Stack direction="row" spacing={1} alignItems="baseline"><Typography variant="body2" sx={{ textDecoration: "line-through" }}>{money(original, price?.currency)}</Typography><Typography variant="h5" fontWeight={850}>{money(final, price?.currency)}</Typography></Stack>
        <Typography variant="body2" color="success.dark" fontWeight={700}>Save {money(discount, price?.currency)} · Code {form.promotion_code || "PROMO"}</Typography>
        <WebsiteDesignCommitments commitments={form.campaign_commitments} compact />
        <Typography variant="caption" color="text.secondary">{price?.name || "Website Setup"}. Domain purchase/registration and monthly subscription fees are separate.</Typography>
      </Stack>
    </CardContent>
  </Card>;
}

function PricingSummary({ form, price }) {
  const original = price?.original_amount || 0;
  const amountResult = parseCurrencyInputToMinor(form.amount_off);
  const rawDiscount = form.discount_type === "percent"
    ? Math.round(original * (Number(form.percent_off) || 0) / 100)
    : amountResult.value || 0;
  const discount = Math.min(Math.max(rawDiscount, 0), original);
  const final = Math.max(0, original - discount);
  const savingsPercent = original > 0 && discount > 0 ? Math.round((discount / original) * 100) : null;
  return <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "rgba(249,115,22,0.035)" }}>
    <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>Customer price summary</Typography>
    <Stack spacing={0.65}>{[["Regular price", money(original, price?.currency)], ["Discount", discount ? `-${money(discount, price?.currency)}` : "—"], ["Customer pays", money(final, price?.currency)], ["Savings", savingsPercent != null ? `${savingsPercent}%` : "—"]].map(([label, value]) => <Stack key={label} direction="row" justifyContent="space-between" spacing={2}><Typography variant="body2" color="text.secondary">{label}</Typography><Typography variant="body2" fontWeight={label === "Customer pays" ? 850 : 700}>{value}</Typography></Stack>)}</Stack>
  </Paper>;
}

function PromotionsHelpDialog({ open, onClose }) {
  const [query, setQuery] = useState("");
  const visibleSections = websiteDesignPromotionsHelp.filter((section) => `${section.title} ${section.content}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" aria-labelledby="promotions-help-title">
    <DialogTitle id="promotions-help-title">How Offers & Promotions works</DialogTitle>
    <DialogContent dividers><Stack spacing={1.5}><Typography variant="body2" color="text.secondary">This guide explains the protected Website Design promotion workflow. Opening it never changes your current campaign draft.</Typography><TextField label="Search this guide" value={query} onChange={(event) => setQuery(event.target.value)} fullWidth size="small" />{visibleSections.map((section) => <Accordion key={section.title} disableGutters elevation={0} sx={{ border: "1px solid", borderColor: "divider", borderRadius: "8px !important", "&:before": { display: "none" } }}><AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}><Typography fontWeight={750}>{section.title}</Typography></AccordionSummary><AccordionDetails sx={{ pt: 0 }}><Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>{section.content}</Typography></AccordionDetails></Accordion>)}{visibleSections.length === 0 ? <Typography color="text.secondary">No help topic matches that search.</Typography> : null}</Stack></DialogContent>
    <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
  </Dialog>;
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
  const [helpOpen, setHelpOpen] = useState(false);
  const [assignmentPromotion, setAssignmentPromotion] = useState(null);
  const [assignmentReport, setAssignmentReport] = useState(null);
  const [assignmentRows, setAssignmentRows] = useState([]);
  const [assignmentQuery, setAssignmentQuery] = useState("");
  const [assignmentStatus, setAssignmentStatus] = useState("");
  const [campaignContactsOpen, setCampaignContactsOpen] = useState(false);
  const [campaignContactsSummary, setCampaignContactsSummary] = useState(null);
  const [campaignContactsReviewToken, setCampaignContactsReviewToken] = useState("");
  const [campaignContactsError, setCampaignContactsError] = useState("");
  const [campaignContactsLabel, setCampaignContactsLabel] = useState("");
  const [campaignContactsBusy, setCampaignContactsBusy] = useState(false);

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
      amount_off: formatMinorUnitsForInput(promotion.amount_off), percent_off: promotion.percent_off ?? "",
      expires_at: promotion.expires_at ? promotion.expires_at.slice(0, 16) : "",
      campaign_commitments: promotion.campaign_commitments || emptyForm(config?.defaults).campaign_commitments,
      promotion_code: duplicate ? "" : promotion.promotion_code,
      campaign_name: duplicate ? `${promotion.campaign_name} copy` : promotion.campaign_name,
    });
    setActiveStep(0); setWizardOpen(true);
  };
  const closeWizard = () => { if (!saving) setWizardOpen(false); };
  const persist = async (publish = false) => {
    const amountResult = form.discount_type === "amount" ? parseCurrencyInputToMinor(form.amount_off) : { value: null, error: "" };
    const redemptionsResult = parseMaximumRedemptions(form.max_redemptions);
    const percent = Number(form.percent_off);
    const selectedPrice = (config?.services || []).find((item) => item.service_key === form.service_key);
    const originalAmount = selectedPrice?.original_amount || (form.service_key === "website_design_basic" ? config?.price?.original_amount : 0) || 0;
    if (!originalAmount) {
      setError("The selected service price is unavailable. Refresh and verify its configuration.");
      setActiveStep(0);
      return;
    }
    const hasEnteredAmount = Boolean(String(form.amount_off || "").trim());
    const invalidDraftAmount = form.discount_type === "amount" && hasEnteredAmount && Boolean(amountResult.error);
    const invalidPublishedDiscount = publish && (form.discount_type === "amount"
      ? Boolean(amountResult.error) || amountResult.value >= originalAmount
      : !Number.isFinite(percent) || percent <= 0 || percent >= 100);
    if (invalidDraftAmount || invalidPublishedDiscount || redemptionsResult.error) {
      setError(redemptionsResult.error || (amountResult.error || "Enter a discount that leaves a positive customer price."));
      setActiveStep(0);
      return;
    }
    const payload = {
      ...form,
      amount_off: form.discount_type === "amount" ? amountResult.value : null,
      percent_off: form.discount_type === "percent" ? percent : null,
      max_redemptions: redemptionsResult.value,
    };
    setSaving(true); setError("");
    try {
      let saved;
      if (editing?.duplicate) saved = await duplicateWebsiteDesignPromotion(editing.id, payload);
      else if (editing) saved = await updateWebsiteDesignPromotionDraft(editing.id, payload);
      else saved = await createWebsiteDesignPromotionDraft(payload);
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
  const viewAssignments = async (promotion) => {
    try {
      const { data } = await platformAdminApi.get(`/website-design/promotions/${promotion.id}/assignments`);
      setAssignmentRows(data?.assignments || []); setAssignmentQuery(""); setAssignmentStatus(""); setAssignmentReport(promotion);
    } catch (requestError) { setError(requestError?.response?.data?.error || "Unable to load assignments."); }
  };
  const revokeAssignment = async (assignment) => {
    if (!window.confirm(`Revoke this assigned offer for ${assignment.company?.name || "this business"}? It will not change a public promo code or a paid purchase.`)) return;
    try {
      await platformAdminApi.post(`/website-design/offer-assignments/${assignment.id}/revoke`);
      await viewAssignments(assignmentReport);
    } catch (requestError) { setError(requestError?.response?.data?.error || "Unable to revoke this assignment."); }
  };
  const openCampaignContacts = async (promotion) => {
    const selection = { all_matching: true, promotion_id: promotion.id, assignment_statuses: assignmentStatus ? [assignmentStatus] : ["available", "claimed"], q: assignmentQuery || undefined };
    setCampaignContactsOpen(true); setCampaignContactsBusy(true); setCampaignContactsSummary(null); setCampaignContactsReviewToken(""); setCampaignContactsError(""); setCampaignContactsLabel(promotion.campaign_name || "Schedulaa");
    try {
      const { data } = await platformAdminApi.post("/tenant-audience/google-contacts-preview", { selection });
      setCampaignContactsSummary(data?.summary || null);
      setCampaignContactsReviewToken(data?.review_token || "");
    } catch { setCampaignContactsError("Unable to review campaign contacts."); }
    finally { setCampaignContactsBusy(false); }
  };
  const exportCampaignContacts = async () => {
    if (!assignmentReport || !campaignContactsReviewToken) return;
    setCampaignContactsBusy(true);
    try {
      const response = await platformAdminApi.post(`/website-design/promotions/${assignmentReport.id}/google-contacts.csv`, {
        review_token: campaignContactsReviewToken, label: campaignContactsLabel,
      }, { responseType: "blob" });
      const url = URL.createObjectURL(response.data); const link = document.createElement("a");
      link.href = url;
      const match = String(response.headers?.["content-disposition"] || "").match(/filename="?([^";]+)"?/i);
      link.download = match?.[1] || "schedulaa-contacts.csv";
      document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
      setCampaignContactsOpen(false);
    } catch { setCampaignContactsReviewToken(""); setCampaignContactsError("Unable to export this reviewed audience. Close this dialog and review contacts again."); }
    finally { setCampaignContactsBusy(false); }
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
  const price = (config?.services || []).find((item) => item.service_key === form.service_key) || (form.service_key === "website_design_basic" ? config?.price : null);
  const visibleAssignmentRows = assignmentRows.filter((assignment) => {
    const search = assignmentQuery.trim().toLowerCase();
    const matchSearch = !search || `${assignment.company?.name || ""} ${assignment.company?.slug || ""}`.toLowerCase().includes(search);
    return matchSearch && (!assignmentStatus || assignment.status === assignmentStatus);
  });

  return <Box sx={{ maxWidth: 1400, mx: "auto" }}>
    <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
      <Box><Stack direction="row" alignItems="center" spacing={1}><LocalOfferOutlinedIcon color="primary"/><Typography variant="h4" fontWeight={800}>Offers & Promotions</Typography></Stack><Typography color="text.secondary" sx={{ mt: 0.75 }}>Create, publish, import, and safely retire professional Website Design promotions.</Typography></Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}><Button variant="text" startIcon={<HelpOutlineRoundedIcon />} onClick={() => setHelpOpen(true)}>How it works</Button><Button variant="outlined" onClick={() => setImportOpen(true)}>Import existing offer</Button><Button variant="contained" startIcon={<AddRoundedIcon />} onClick={openNew} disabled={loading || !config}>Create offer</Button></Stack>
    </Stack>
    {error ? <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert> : null}
    <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2.5 }}><Stack direction={{ xs: "column", md: "row" }} spacing={1.5}><TextField label="Search campaign or promo code" value={query} onChange={(e) => setQuery(e.target.value)} fullWidth size="small"/><FormControl size="small" sx={{ minWidth: 180 }}><InputLabel>Status</InputLabel><Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><MenuItem value="">All statuses</MenuItem>{["draft", "active", "expired", "archived", "unavailable", "publishing_failed"].map((item) => <MenuItem value={item} key={item}>{item.replaceAll("_", " ")}</MenuItem>)}</Select></FormControl><Button variant="outlined" onClick={() => load(true)}>Refresh Stripe status</Button></Stack></Paper>
    <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: "auto" }}>
      <Table size="small" sx={{ minWidth: 1050 }}><TableHead><TableRow><TableCell>Campaign</TableCell><TableCell>Promo code</TableCell><TableCell>Price</TableCell><TableCell>Discount</TableCell><TableCell>Redemptions</TableCell><TableCell>Expires</TableCell><TableCell>Visibility</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead><TableBody>
        {!loading && promotions.length === 0 ? <TableRow><TableCell colSpan={9}><Typography color="text.secondary" sx={{ py: 2 }}>No Website Design promotions match this view.</Typography></TableCell></TableRow> : null}
        {promotions.map((promotion) => <TableRow key={promotion.id} hover><TableCell><Typography fontWeight={700}>{promotion.campaign_name}</Typography><Typography variant="caption" color="text.secondary">{({ website_design_basic: "Basic Website Setup", website_design_growth: "Growth Website Setup", website_design_premium: "Premium Website Setup" })[promotion.service_key] || "Website Design"}</Typography></TableCell><TableCell><Button size="small" endIcon={<ContentCopyRoundedIcon fontSize="small" />} onClick={() => copy(promotion.promotion_code)}>{promotion.promotion_code}</Button></TableCell><TableCell><Typography>{money(promotion.final_amount, promotion.currency)}</Typography><Typography variant="caption" color="text.secondary">{money(promotion.original_amount, promotion.currency)} regular</Typography></TableCell><TableCell>{promotion.discount_type === "percent" ? `${promotion.percent_off}% off` : money(promotion.discount_amount, promotion.currency)}</TableCell><TableCell>{promotion.redemption_count}{promotion.max_redemptions ? ` / ${promotion.max_redemptions}` : ""}</TableCell><TableCell>{promotion.expires_at ? <>{formatDateTimeInTz(promotion.expires_at, viewerTimezone)}<Typography variant="caption" display="block" color="text.secondary">Campaign timezone: {promotion.expiration_timezone}</Typography></> : "No Stripe expiry"}</TableCell><TableCell>{promotion.visibility === "all_eligible" ? "All eligible businesses" : "Promo code only"}</TableCell><TableCell><Chip size="small" label={promotion.status.replaceAll("_", " ")} sx={promotionStatusSx(promotion.status)} /></TableCell><TableCell align="right"><Stack direction="row" justifyContent="flex-end" spacing={0.5}><Button size="small" onClick={() => setPreview(promotion)}>Preview</Button>{promotion.status === "active" ? <Button size="small" onClick={() => setAssignmentPromotion(promotion)}>Assign</Button> : null}<Button size="small" onClick={() => viewAssignments(promotion)}>Assignments</Button>{promotion.stripe_dashboard_url ? <Button size="small" component="a" href={promotion.stripe_dashboard_url} target="_blank" rel="noreferrer" endIcon={<OpenInNewRoundedIcon fontSize="small" />}>Stripe</Button> : null}{promotion.status === "draft" || promotion.status === "publishing_failed" ? <Button size="small" onClick={() => openEdit(promotion)}>Edit</Button> : null}<Button size="small" onClick={() => openEdit(promotion, true)}>Duplicate</Button>{promotion.status !== "archived" ? <Button size="small" color="warning" onClick={() => doArchive(promotion)}>Archive</Button> : null}</Stack></TableCell></TableRow>)}
      </TableBody></Table>
    </Paper>
    <Dialog open={wizardOpen} onClose={closeWizard} fullWidth maxWidth="md"><DialogTitle><Stack direction="row" alignItems="center" justifyContent="space-between">{editing?.duplicate ? "Duplicate offer" : editing ? "Edit draft" : "Create Website Design offer"}<IconButton aria-label="Open Offers & Promotions help" onClick={() => setHelpOpen(true)}><HelpOutlineRoundedIcon /></IconButton></Stack></DialogTitle><DialogContent dividers><Stepper activeStep={activeStep} sx={{ mb: 3 }}>{steps.map((label) => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}</Stepper>{activeStep === 0 ? <Stack spacing={2}><FormControl fullWidth><InputLabel id="website-design-service-label">Website Design service</InputLabel><Select labelId="website-design-service-label" label="Website Design service" value={form.service_key} onChange={(event) => setForm((current) => ({ ...current, service_key: event.target.value, campaign_commitments: { website_design_products_limit: "", website_design_domain_connection_assistance: "", website_design_revision_rounds: "", website_design_delivery_business_days: "" } }))}>{(config?.services || []).map((service) => <MenuItem key={service.service_key} value={service.service_key} disabled={!service.available}>{service.name}{service.available ? "" : " — unavailable"}</MenuItem>)}</Select></FormControl><TextField label="Campaign name" value={form.campaign_name} onChange={(e) => update("campaign_name", e.target.value)} required fullWidth/><TextField label="Promotion code" value={form.promotion_code} onChange={(e) => update("promotion_code", e.target.value.toUpperCase())} required helperText="Letters, numbers, dashes, and underscores only." fullWidth/><Alert severity="info">{price?.name || "Selected service"} uses the configured Stripe price: <strong>{money(price?.original_amount, price?.currency)}</strong>.</Alert><Stack direction={{ xs: "column", sm: "row" }} spacing={2}><FormControl fullWidth><InputLabel>Discount</InputLabel><Select label="Discount" value={form.discount_type} onChange={(e) => update("discount_type", e.target.value)}><MenuItem value="amount">Fixed amount</MenuItem><MenuItem value="percent">Percentage</MenuItem></Select></FormControl>{form.discount_type === "amount" ? <TextField label={`Discount amount (${(price?.currency || "usd").toUpperCase()})`} value={form.amount_off} onChange={(e) => update("amount_off", e.target.value)} inputProps={{ inputMode: "decimal" }} helperText="For example, 200.00 means US$200." fullWidth/> : <TextField label="Percentage off" type="number" value={form.percent_off} onChange={(e) => update("percent_off", e.target.value)} inputProps={{ min: 0, max: 100, step: 1 }} fullWidth/>}</Stack><PricingSummary form={form} price={price}/><Stack direction={{ xs: "column", sm: "row" }} spacing={2}><TextField label="Expires" type="datetime-local" value={form.expires_at} onChange={(e) => update("expires_at", e.target.value)} InputLabelProps={{ shrink: true }} fullWidth/><TimezoneSelect inputId="promotion-expiry-timezone" label="Expiration timezone" value={form.expiration_timezone} onChange={(value) => update("expiration_timezone", value)} showQuickAction /></Stack><TextField label="Maximum redemptions" placeholder="Unlimited" value={form.max_redemptions} onChange={(e) => update("max_redemptions", e.target.value)} inputProps={{ inputMode: "numeric" }} helperText="Leave blank for unlimited redemptions." fullWidth/></Stack> : null}{activeStep === 1 ? <Stack spacing={2}><Alert severity="info">Website setup scope depends on the selected service. Domain purchase/registration and monthly subscriptions are separate.</Alert><Grid container spacing={2}><Grid item xs={12} sm={6}><TextField fullWidth label="Products/services limit" type="number" value={form.campaign_commitments.website_design_products_limit} onChange={(e) => updateCommitment("website_design_products_limit", e.target.value)} /></Grid><Grid item xs={12} sm={6}><TextField fullWidth label="Revision rounds" type="number" value={form.campaign_commitments.website_design_revision_rounds} onChange={(e) => updateCommitment("website_design_revision_rounds", e.target.value)} /></Grid><Grid item xs={12} sm={6}><TextField fullWidth label="Delivery business days" type="number" value={form.campaign_commitments.website_design_delivery_business_days} onChange={(e) => updateCommitment("website_design_delivery_business_days", e.target.value)} /></Grid><Grid item xs={12} sm={6}><FormControl fullWidth><InputLabel>Domain connection assistance</InputLabel><Select label="Domain connection assistance" value={String(form.campaign_commitments.website_design_domain_connection_assistance)} onChange={(e) => updateCommitment("website_design_domain_connection_assistance", e.target.value === "true")}><MenuItem value="true">Included</MenuItem><MenuItem value="false">Not included</MenuItem></Select></FormControl></Grid></Grid><FormControl fullWidth><InputLabel>Visibility</InputLabel><Select label="Visibility" value={form.visibility} onChange={(e) => update("visibility", e.target.value)}><MenuItem value="promo_code_only">Promo code only</MenuItem><MenuItem value="all_eligible">All eligible businesses</MenuItem></Select></FormControl><Typography variant="body2" color="text.secondary">All eligible businesses can review and explicitly save this offer; their existing saved promotion is never replaced automatically.</Typography></Stack> : null}{activeStep === 2 ? <OfferPreview form={form} price={price} /> : null}</DialogContent><DialogActions><Button onClick={closeWizard} disabled={saving}>Cancel</Button>{activeStep > 0 ? <Button onClick={() => setActiveStep((value) => value - 1)} disabled={saving}>Back</Button> : null}{activeStep < 2 ? <Button variant="contained" onClick={() => setActiveStep((value) => value + 1)}>Next</Button> : <><Button onClick={() => persist(false)} disabled={saving}>{saving ? "Saving…" : "Save draft"}</Button><Button variant="contained" onClick={() => persist(true)} disabled={saving}>{saving ? "Publishing…" : "Publish offer"}</Button></>}</DialogActions></Dialog>
    <Dialog open={importOpen} onClose={() => setImportOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Import existing Stripe offer</DialogTitle><DialogContent dividers><Stack spacing={2}><Typography variant="body2" color="text.secondary">Import reads an existing eligible Website Design Promotion Code. It never recreates or modifies Stripe objects.</Typography><Stack direction={{ xs: "column", sm: "row" }} spacing={1}><TextField label="Promotion code" value={importCode} onChange={(e) => setImportCode(e.target.value.toUpperCase())} fullWidth/><Button variant="outlined" onClick={checkImport} disabled={!importCode}>Preview</Button></Stack>{importPreview ? <Alert severity="success">{importPreview.promotion_code}: {money(importPreview.original_amount, importPreview.currency)} → {money(importPreview.final_amount, importPreview.currency)}. It will default to Promo code only visibility.</Alert> : null}</Stack></DialogContent><DialogActions><Button onClick={() => setImportOpen(false)}>Cancel</Button><Button variant="contained" onClick={importOffer} disabled={!importPreview}>Import offer</Button></DialogActions></Dialog>
    <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} fullWidth maxWidth="sm"><DialogTitle>Customer offer preview</DialogTitle><DialogContent dividers>{preview ? <OfferPreview form={{ ...preview, campaign_commitments: preview.campaign_commitments }} price={{ original_amount: preview.original_amount, currency: preview.currency }} /> : null}</DialogContent><DialogActions><Button onClick={() => setPreview(null)}>Close</Button></DialogActions></Dialog>
    <PromotionsHelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    <OfferAssignmentDialog open={Boolean(assignmentPromotion)} onClose={() => setAssignmentPromotion(null)} promotions={promotions} initialPromotionId={assignmentPromotion?.id} onAssigned={() => { setAssignmentPromotion(null); load(); }} />
    <Dialog open={Boolean(assignmentReport)} onClose={() => setAssignmentReport(null)} fullWidth maxWidth="md"><DialogTitle>Assigned businesses — {assignmentReport?.campaign_name}</DialogTitle><DialogContent dividers>{assignmentRows.length ? <Stack spacing={1.5}><Stack direction={{ xs: "column", sm: "row" }} spacing={1}><TextField label="Search businesses" size="small" value={assignmentQuery} onChange={(event) => setAssignmentQuery(event.target.value)} fullWidth/><FormControl size="small" sx={{ minWidth: 160 }}><InputLabel>Status</InputLabel><Select label="Status" value={assignmentStatus} onChange={(event) => setAssignmentStatus(event.target.value)}><MenuItem value="">All statuses</MenuItem>{["available", "claimed", "redeemed", "revoked", "expired", "unavailable"].map((value) => <MenuItem value={value} key={value}>{value}</MenuItem>)}</Select></FormControl></Stack><Table size="small"><TableHead><TableRow><TableCell>Business</TableCell><TableCell>Assigned</TableCell><TableCell>Status</TableCell><TableCell /></TableRow></TableHead><TableBody>{visibleAssignmentRows.map((assignment) => <TableRow key={assignment.id}><TableCell>{assignment.company?.name || "—"}<Typography variant="caption" display="block" color="text.secondary">{assignment.company?.slug || ""}</Typography></TableCell><TableCell>{assignment.assigned_at ? formatDateTimeInTz(assignment.assigned_at, viewerTimezone) : "—"}</TableCell><TableCell><Chip size="small" label={assignment.status || "available"} /></TableCell><TableCell>{assignment.status !== "redeemed" && assignment.status !== "revoked" ? <Button size="small" color="warning" onClick={() => revokeAssignment(assignment)}>Revoke</Button> : null}</TableCell></TableRow>)}</TableBody></Table></Stack> : <Typography color="text.secondary">No businesses have been assigned this offer.</Typography>}</DialogContent><DialogActions><Button onClick={() => openCampaignContacts(assignmentReport)} disabled={!assignmentRows.length}>Export eligible contacts</Button><Button onClick={() => setAssignmentReport(null)}>Close</Button></DialogActions></Dialog>
    <Dialog open={campaignContactsOpen} onClose={() => !campaignContactsBusy && setCampaignContactsOpen(false)} fullWidth maxWidth="xs"><DialogTitle>Export campaign contacts</DialogTitle><DialogContent dividers><Stack spacing={1.5}><Alert severity="info">Only current marketing-eligible primary owners in the reviewed audience are included. Exporting does not send any emails.</Alert>{campaignContactsError && <Alert severity="error">{campaignContactsError}</Alert>}<TextField label="Google Contacts label" value={campaignContactsLabel} onChange={(event) => setCampaignContactsLabel(event.target.value)} fullWidth />{campaignContactsBusy ? <Typography color="text.secondary">Reviewing recipients…</Typography> : campaignContactsSummary ? <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 1, m: 0 }}>{[["Businesses selected", campaignContactsSummary.businesses_selected], ["Eligible unique recipients", campaignContactsSummary.eligible_unique_recipients], ["Missing marketing consent", campaignContactsSummary.missing_marketing_consent], ["Unsubscribed or suppressed", campaignContactsSummary.unsubscribed_or_suppressed], ["Invalid or missing email", campaignContactsSummary.invalid_or_missing_email], ["Duplicate addresses removed", campaignContactsSummary.duplicate_email_addresses_removed]].map(([label, value]) => <React.Fragment key={label}><Typography component="dt" color="text.secondary">{label}</Typography><Typography component="dd" sx={{ m: 0, fontWeight: 700 }}>{value ?? 0}</Typography></React.Fragment>)}</Box> : null}</Stack></DialogContent><DialogActions><Button onClick={() => setCampaignContactsOpen(false)} disabled={campaignContactsBusy}>Cancel</Button><Button variant="contained" onClick={exportCampaignContacts} disabled={campaignContactsBusy || !campaignContactsReviewToken || !campaignContactsSummary?.eligible_unique_recipients}>Download Google Contacts CSV</Button></DialogActions></Dialog>
  </Box>;
}
