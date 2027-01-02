import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import axios from "axios";
import { API_BASE_URL } from "../../utils/api";
import platformAdminApi from "../../api/platformAdminApi";
import { APP_ORIGIN } from "../../config/origins";
import { formatDateTimeInTz } from "../../utils/datetime";
import { getUserTimezone } from "../../utils/timezone";
import OfferAssignmentDialog from "../components/OfferAssignmentDialog";
import { PackagePaymentAttentionPanel } from "../../components/manager/PackagePaymentAttention";

const TELEMETRY_OK_KEY = "staff_telemetry_ping_ok_count";
const TELEMETRY_FAIL_KEY = "staff_telemetry_ping_fail_count";

export default function Tenant360Page() {
  const { companyId } = useParams();
  const [tenant, setTenant] = useState(null);
  const [users, setUsers] = useState([]);
  const [billing, setBilling] = useState(null);
  const [events, setEvents] = useState([]);
  const [riskEvents, setRiskEvents] = useState([]);
  const [notes, setNotes] = useState([]);
  const [noteDraft, setNoteDraft] = useState("");
  const [domainDiag, setDomainDiag] = useState(null);
  const [domainDiagLoading, setDomainDiagLoading] = useState(false);
  const [domainDiagError, setDomainDiagError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [packageAttentionError, setPackageAttentionError] = useState(false);
  const [tenantActionBusy, setTenantActionBusy] = useState(false);
  const [disableDialogOpen, setDisableDialogOpen] = useState(false);
  const [disableDialogBusy, setDisableDialogBusy] = useState(false);
  const [disableReason, setDisableReason] = useState("");
  const [disableDialogError, setDisableDialogError] = useState("");
  const [disableTarget, setDisableTarget] = useState(null);
  const [telemetryHealth, setTelemetryHealth] = useState({ okCount: 0, failCount: 0 });
  const [riskResetBusy, setRiskResetBusy] = useState(false);
  const [riskResetEmail, setRiskResetEmail] = useState("");
  const [riskResetMessage, setRiskResetMessage] = useState("");
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [assignmentPromotions, setAssignmentPromotions] = useState([]);
  const [promotionOwner, setPromotionOwner] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [offerActionMessage, setOfferActionMessage] = useState("");
  const viewerTimezone = useMemo(() => getUserTimezone(), []);

  const load = useCallback(async () => {
    const [tenantRes, usersRes, billingRes, eventsRes, notesRes] = await Promise.all([
      platformAdminApi.get(`/tenants/${companyId}`),
      platformAdminApi.get(`/tenants/${companyId}/users`),
      platformAdminApi.get(`/tenants/${companyId}/billing/subscription`),
      platformAdminApi.get(`/tenants/${companyId}/billing/events`),
      platformAdminApi.get(`/tenants/${companyId}/notes`),
    ]);
    setTenant(tenantRes.data || null);
    setUsers(usersRes.data?.users || []);
    setBilling(billingRes.data || null);
    setEvents(eventsRes.data?.events || []);
    setRiskEvents(eventsRes.data?.risk_events || []);
    setNotes(notesRes.data?.notes || []);
  }, [companyId]);

  useEffect(() => {
    const latestEmail = tenant?.risk_telemetry?.latest_billing_attempt?.email || "";
    setRiskResetEmail(latestEmail);
  }, [tenant]);

  useEffect(() => {
    load();
  }, [load]);

  const refreshPackageAttention = useCallback(async () => {
    try {
      const { data } = await platformAdminApi.get(`/tenants/${companyId}/package-payment-attention`);
      setTenant(current => Number(current?.id) === Number(companyId)
        ? { ...current, payments_diag: { ...current.payments_diag, package_payment_attention: data } }
        : current);
      setPackageAttentionError(false);
    } catch {
      setPackageAttentionError(true);
    }
  }, [companyId]);

  useEffect(() => {
    setPackageAttentionError(false);
    const timer = setInterval(() => { if (!document.hidden) refreshPackageAttention(); }, 60000);
    window.addEventListener("focus", refreshPackageAttention);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refreshPackageAttention);
    };
  }, [refreshPackageAttention]);

  useEffect(() => {
    let active = true;
    platformAdminApi.get("/auth/me").then(({ data }) => {
      if (active) setPromotionOwner(data?.role === "platform_owner");
    }).catch(() => { if (active) setPromotionOwner(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const readHealth = () => ({
      okCount: Number(sessionStorage.getItem(TELEMETRY_OK_KEY) || 0),
      failCount: Number(sessionStorage.getItem(TELEMETRY_FAIL_KEY) || 0),
    });
    setTelemetryHealth(readHealth());
    const onPingStatus = (event) => {
      const detail = event?.detail || {};
      const okCount = Number(detail.okCount);
      const failCount = Number(detail.failCount);
      if (Number.isFinite(okCount) && Number.isFinite(failCount)) {
        setTelemetryHealth({ okCount, failCount });
      } else {
        setTelemetryHealth(readHealth());
      }
    };
    window.addEventListener("telemetry:ping-status", onPingStatus);
    return () => {
      window.removeEventListener("telemetry:ping-status", onPingStatus);
    };
  }, []);

  const openDisableDialog = (target) => {
    setDisableTarget(target);
    setDisableReason("");
    setDisableDialogError("");
    setDisableDialogOpen(true);
  };

  const closeDisableDialog = () => {
    if (disableDialogBusy) return;
    setDisableDialogOpen(false);
    setDisableTarget(null);
    setDisableReason("");
    setDisableDialogError("");
  };

  const disableUser = (id, fullName) => {
    openDisableDialog({
      type: "user",
      id,
      label: fullName || `User #${id}`,
    });
  };

  const enableUser = async (id) => {
    await platformAdminApi.post(`/tenants/${companyId}/users/${id}/enable`);
    await load();
  };

  const disableTenant = () => {
    openDisableDialog({
      type: "tenant",
      label: tenant?.name || `Tenant #${companyId}`,
    });
  };

  const confirmDisable = async () => {
    const reason = disableReason.trim();
    if (!reason) {
      setDisableDialogError("Disable reason is required.");
      return;
    }
    setDisableDialogBusy(true);
    try {
      if (disableTarget?.type === "user" && disableTarget?.id) {
        await platformAdminApi.post(`/tenants/${companyId}/users/${disableTarget.id}/disable`, { reason });
      } else {
        await platformAdminApi.post(`/tenants/${companyId}/disable`, { reason });
      }
      await load();
      setDisableDialogOpen(false);
      setDisableTarget(null);
      setDisableReason("");
      setDisableDialogError("");
    } catch (err) {
      if (err?.response?.data?.error === "reason_required") {
        setDisableDialogError("Disable reason is required.");
        return;
      }
      throw err;
    } finally {
      setDisableDialogBusy(false);
    }
  };

  const enableTenant = async () => {
    setTenantActionBusy(true);
    try {
      await platformAdminApi.post(`/tenants/${companyId}/enable`);
      await load();
    } finally {
      setTenantActionBusy(false);
    }
  };

  const republish = async () => {
    await platformAdminApi.post(`/tenants/${companyId}/website/republish`);
  };

  const publishWebsite = async () => {
    await platformAdminApi.post(`/tenants/${companyId}/website/publish`);
    await load();
  };

  const unpublishWebsite = async () => {
    await platformAdminApi.post(`/tenants/${companyId}/website/unpublish`);
    await load();
  };

  const clearCache = async () => {
    await platformAdminApi.post(`/tenants/${companyId}/website/clear-cache`);
  };

  const openAssignment = async () => {
    try {
      const { data } = await platformAdminApi.get("/website-design/promotions", { params: { status: "active" } });
      setAssignmentPromotions(data?.promotions || []);
      setAssignmentOpen(true);
    } catch {
      // Keep the existing operational view available when promotion access is unavailable.
    }
  };

  const revokeOfferAssignment = async () => {
    if (!revokeTarget || revokeBusy) return;
    setRevokeBusy(true);
    setOfferActionMessage("");
    try {
      await platformAdminApi.post(`/website-design/offer-assignments/${revokeTarget.id}/revoke`);
      setRevokeTarget(null);
      setOfferActionMessage("Offer assignment revoked.");
      try { await load(); }
      catch { setOfferActionMessage("Offer assignment revoked. Refresh this page to see the latest status."); }
    } catch {
      setOfferActionMessage("Unable to revoke this assignment. Please try again.");
    } finally {
      setRevokeBusy(false);
    }
  };

  const addNote = async () => {
    if (!noteDraft.trim()) return;
    await platformAdminApi.post(`/tenants/${companyId}/notes`, { note: noteDraft });
    setNoteDraft("");
    load();
  };

  const resetBillingAttemptWindow = async ({ email = "", clearCompanyWindow = false } = {}) => {
    setRiskResetBusy(true);
    setRiskResetMessage("");
    try {
      const payload = clearCompanyWindow
        ? { clear_company_window: true, minutes: 30 }
        : { email: (email || "").trim().toLowerCase(), minutes: 30, global_scope: true };
      const { data } = await platformAdminApi.post(
        `/tenants/${companyId}/billing/risk/attempts/reset`,
        payload
      );
      setRiskResetMessage(`Reset complete. Deleted ${data?.deleted_count ?? 0} recent attempt row(s).`);
      await load();
    } catch (err) {
      setRiskResetMessage(
        err?.response?.data?.error === "email_or_ip_required"
          ? "Enter an email or choose the tenant window reset."
          : "Reset failed."
      );
    } finally {
      setRiskResetBusy(false);
    }
  };

  const adminToken = useMemo(() => {
    if (typeof localStorage === "undefined") return "";
    return localStorage.getItem("platformAdminToken") || "";
  }, []);

  const diagnoseDomain = useCallback(async () => {
    if (!companyId || !adminToken) return;
    setDomainDiagLoading(true);
    setDomainDiagError("");
    try {
      const res = await axios.post(
        `${API_BASE_URL.replace(/\/$/, "")}/api/domains/diagnose`,
        { company_id: Number(companyId) },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      setDomainDiag(res.data || null);
    } catch (err) {
      setDomainDiagError("Failed to run diagnostics.");
    } finally {
      setDomainDiagLoading(false);
    }
  }, [adminToken, companyId]);

  const retrySsl = useCallback(async () => {
    if (!companyId || !adminToken) return;
    setDomainDiagLoading(true);
    setDomainDiagError("");
    try {
      const res = await axios.post(
        `${API_BASE_URL.replace(/\/$/, "")}/api/domains/ssl/retry`,
        { company_id: Number(companyId) },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      setDomainDiag(res.data || null);
    } catch (err) {
      setDomainDiagError("Failed to retry SSL.");
    } finally {
      setDomainDiagLoading(false);
    }
  }, [adminToken, companyId]);

  if (!tenant) return null;

  const ent = tenant.entitlements || {};
  const stats = tenant.stats || {};
  const website = tenant.website || {};
  const paymentsDiag = tenant.payments_diag || {};
  const packageAttention = Number(tenant.id) === Number(companyId) ? paymentsDiag.package_payment_attention : null;
  const riskTelemetry = tenant.risk_telemetry || {};
  const paymentsCurrency =
    paymentsDiag.display_currency ||
    tenant.display_currency ||
    tenant.currency ||
    "USD";
  const fmtCurrency = (value) => {
    const numeric = Number(value ?? 0);
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: paymentsCurrency,
        maximumFractionDigits: 2,
      }).format(numeric);
    } catch (err) {
      return `${numeric.toFixed(2)} ${paymentsCurrency}`;
    }
  };
  const domain =
    website.custom_domain &&
    (website.domain_status === "verified" || website.domain_verified_at)
      ? `https://${website.custom_domain.replace(/^https?:\/\//, "")}`
      : null;
  const publicSite = website.is_live === true
    ? domain || (tenant.slug ? `${APP_ORIGIN}/${tenant.slug}` : null)
    : null;

  const badgeSx = {
    fontWeight: 600,
    textTransform: "none",
  };

  const planLabel = ent.plan_key ? ent.plan_key.toUpperCase() : "STARTER";
  const planStatus = ent.status || "inactive";
  const domainStatus = website.domain_status || "none";
  const sslStatus = website.ssl_status || "unknown";
  const publishStatus = website.is_live ? "live" : "draft";
  const marketingConsent = tenant.platform_marketing_consent || {};
  const primaryOwnerActivation = tenant.primary_owner_activation || {};
  const websiteDesignOffer = tenant.website_design_offer || {};
  const websiteDesignOffers = tenant.website_design_offers || (tenant.website_design_offer ? [tenant.website_design_offer] : []);
  const websiteDesignAssignments = tenant.website_design_assignments || [];
  const marketingConsentStatus = marketingConsent.status || "no_consent";
  const marketingConsentLabel = {
    subscribed: "Subscribed",
    unsubscribed: "Unsubscribed",
    no_consent: "No consent recorded",
  }[marketingConsentStatus] || "No consent recorded";
  const accountStatus = String(tenant.account_status || "active").toLowerCase();
  const riskStatus = String(tenant.risk_status || "normal").toLowerCase();
  const dnsTxtOk = domainDiag?.dns?.txt?.ok;
  const dnsCnameOk = domainDiag?.dns?.cname?.ok;
  const diagCheckedAt = domainDiag?.checked_at || domainDiag?.last_checked;
  const canRetrySsl =
    domainDiag?.cdn_provider === "cloudflare" &&
    (domainDiag?.domain_status === "verified" || domainDiag?.verified_at) &&
    domainDiag?.ssl_status === "error";
  const ageDays = (value) => {
    if (!value || value === "—") return null;
    const ts = new Date(value).getTime();
    if (!Number.isFinite(ts)) return null;
    return Math.max(0, Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000)));
  };
  const formatAge = (value) => {
    if (!value || value === "—") return "—";
    const ts = new Date(value).getTime();
    if (!Number.isFinite(ts)) return "—";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  };
  const formatViewerDateTime = (value) => {
    if (!value || value === "—") return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return value;
    return formatDateTimeInTz(value, viewerTimezone) || value;
  };
  const offerMoney = (amount, currency = "usd") => {
    if (amount == null) return "—";
    const value = Number(amount) / 100;
    const digits = Number.isInteger(value) ? 0 : 2;
    return String(currency).toUpperCase() === "USD"
      ? `US$${new Intl.NumberFormat(undefined, { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(value)}`
      : new Intl.NumberFormat(undefined, { style: "currency", currency: String(currency).toUpperCase(), currencyDisplay: "code", minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(value);
  };

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 2 }}>Tenant 360</Typography>
      <Tabs
        value={activeTab}
        onChange={(_, next) => setActiveTab(next)}
        sx={{ mb: 2 }}
      >
        <Tab label="Overview" value="overview" />
        <Tab label="Stripe & Payments" value="payments" />
      </Tabs>
      {activeTab !== "payments" && <PackagePaymentAttentionPanel data={packageAttention} compact onReview={() => setActiveTab("payments")} error={packageAttentionError} onRefresh={refreshPackageAttention} />}
      {activeTab === "overview" ? (
        <>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack spacing={0.5}>
          <Typography variant="subtitle1">{tenant.name}</Typography>
          <Typography variant="body2">
            {tenant.slug} • {tenant.email || "—"} {tenant.phone ? `• ${tenant.phone}` : ""}
          </Typography>
          <Typography variant="body2">
            Company ID: {tenant.id} • Business timezone: {tenant.timezone || "—"} • Displayed times: {viewerTimezone}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: "wrap" }}>
          <Chip
            label={`Plan: ${planLabel}`}
            color={planStatus === "active" ? "success" : "default"}
            variant={planStatus === "active" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Status: ${planStatus}`}
            color={planStatus === "active" ? "success" : "warning"}
            variant={planStatus === "active" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Account: ${accountStatus}`}
            color={accountStatus === "active" ? "success" : "error"}
            variant={accountStatus === "active" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Risk: ${riskStatus}`}
            color={riskStatus === "normal" ? "success" : "warning"}
            variant={riskStatus === "normal" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Domain: ${domainStatus}`}
            color={domainStatus === "verified" ? "success" : "default"}
            variant={domainStatus === "verified" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`SSL: ${sslStatus}`}
            color={sslStatus === "active" ? "success" : "default"}
            variant={sslStatus === "active" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Publish: ${publishStatus}`}
            color={publishStatus === "live" ? "success" : "default"}
            variant={publishStatus === "live" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Marketing: ${marketingConsentLabel}`}
            color={marketingConsentStatus === "subscribed" ? "success" : marketingConsentStatus === "unsubscribed" ? "warning" : "default"}
            variant={marketingConsentStatus === "subscribed" ? "filled" : "outlined"}
            sx={badgeSx}
          />
        </Stack>
        <Stack direction="row" spacing={2} sx={{ mt: 2, flexWrap: "wrap" }}>
          {publicSite && (
            <Button variant="outlined" onClick={() => window.open(publicSite, "_blank", "noopener,noreferrer")}>
              Open website
            </Button>
          )}
          <Button variant="outlined" onClick={() => window.open(`/manager/dashboard?company_id=${tenant.id}`, "_blank")}>
            Open manager dashboard
          </Button>
          {promotionOwner ? <Button variant="outlined" onClick={openAssignment}>Assign offer</Button> : null}
          {publishStatus === "live" ? (
            <Button color="warning" variant="outlined" onClick={unpublishWebsite}>
              Unpublish website
            </Button>
          ) : (
            <Button color="success" variant="outlined" onClick={publishWebsite}>
              Publish website
            </Button>
          )}
          <Button variant="outlined" onClick={republish}>Republish website</Button>
          <Button variant="outlined" onClick={clearCache}>Clear cache</Button>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2 }}>
          {accountStatus === "disabled" ? (
            <Button variant="contained" onClick={enableTenant} disabled={tenantActionBusy}>
              Enable tenant
            </Button>
          ) : (
            <Button
              color="error"
              variant="contained"
              onClick={disableTenant}
              disabled={tenantActionBusy}
            >
              Disable tenant
            </Button>
          )}
        </Stack>
      </Paper>

      <Paper id="offers" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between" alignItems={{ sm: "center" }} sx={{ mb: 1 }}>
          <Box><Typography variant="subtitle1" fontWeight={800}>Offers & Promotions</Typography><Typography variant="body2" color="text.secondary">Targeted assignments, saved Website Design promotions, and completed purchases.</Typography></Box>
          {promotionOwner ? <Button variant="outlined" onClick={openAssignment}>Assign another offer</Button> : null}
        </Stack>
        {offerActionMessage ? <Alert severity={offerActionMessage.startsWith("Unable") ? "error" : "success"} sx={{ mb: 1.25 }}>{offerActionMessage}</Alert> : null}
        {websiteDesignOffers.length ? <Stack spacing={1} sx={{ mb: 1.25 }}>{websiteDesignOffers.map((saved) => <Box key={saved.service_key}><Typography fontWeight={700}>{({ website_design_basic: "Basic", website_design_growth: "Growth", website_design_premium: "Premium" })[saved.service_key] || "Website Design"} · {saved.paid_at ? "Purchased" : saved.promotion_code ? `${saved.promotion_code} · ${saved.status || "saved"}` : "No saved promotion"}</Typography><Typography variant="body2" color="text.secondary">Regular {offerMoney(saved.original_amount, saved.currency)} · Customer price {offerMoney(saved.final_amount, saved.currency)}{saved.discount_amount != null ? ` · Discount ${offerMoney(saved.discount_amount, saved.currency)}` : ""}</Typography><Typography variant="caption" color="text.secondary">{saved.paid_at ? `Purchased ${formatViewerDateTime(saved.paid_at)}` : saved.stripe_expires_at ? `Expires ${formatViewerDateTime(saved.stripe_expires_at)}` : saved.saved_until ? `Saved until ${formatViewerDateTime(saved.saved_until)}` : ""}</Typography></Box>)}</Stack> : <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>No Website Design offer saved.</Typography>}
        {websiteDesignAssignments.length ? <Stack spacing={1}>{websiteDesignAssignments.map((assignment) => <Paper key={assignment.id} variant="outlined" sx={{ p: 1.25 }}><Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between"><Box><Typography fontWeight={700}>{assignment.promotion?.campaign_name || assignment.promotion?.promotion_code || "Website Design"}</Typography><Typography variant="body2" color="text.secondary">{({ website_design_basic: "Basic", website_design_growth: "Growth", website_design_premium: "Premium" })[assignment.promotion?.service_key] || "Website Design"} · {assignment.promotion?.promotion_code || "—"} · {assignment.status || "available"} · {assignment.promotion ? `${offerMoney(assignment.promotion.original_amount, assignment.promotion.currency)} → ${offerMoney(assignment.promotion.final_amount, assignment.promotion.currency)}` : ""}</Typography><Typography variant="caption" color="text.secondary">Assigned {formatViewerDateTime(assignment.assigned_at)}{assignment.claimed_at ? ` · ${assignment.status === "claimed" ? "Claimed" : "Previously claimed"} ${formatViewerDateTime(assignment.claimed_at)}` : ""}{assignment.redeemed_at ? ` · Redeemed ${formatViewerDateTime(assignment.redeemed_at)}` : ""}{assignment.promotion?.expires_at ? ` · Expires ${formatViewerDateTime(assignment.promotion.expires_at)}` : ""}{assignment.show_dashboard_popup ? " · Popup enabled" : ""}</Typography></Box>{promotionOwner ? <Stack direction="row" spacing={1} alignItems="center"><Button size="small" href="/admin/offers-promotions">View campaigns</Button>{assignment.status !== "redeemed" && assignment.status !== "revoked" ? <Button size="small" color="warning" onClick={() => setRevokeTarget(assignment)}>Revoke</Button> : null}</Stack> : null}</Stack></Paper>)}</Stack> : <Typography variant="body2" color="text.secondary">No targeted offers have been assigned.</Typography>}
      </Paper>

      <Dialog open={Boolean(revokeTarget)} onClose={() => !revokeBusy && setRevokeTarget(null)} aria-labelledby="revoke-offer-title">
        <DialogTitle id="revoke-offer-title">Revoke this assigned offer?</DialogTitle>
        <DialogContent>This removes the assignment from this business. It does not change a separately eligible public code or any completed purchase.</DialogContent>
        <DialogActions><Button onClick={() => setRevokeTarget(null)} disabled={revokeBusy}>Cancel</Button><Button color="warning" onClick={revokeOfferAssignment} disabled={revokeBusy}>Revoke assignment</Button></DialogActions>
      </Dialog>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: "100%" }}>
            <Typography variant="subtitle1">Health snapshot</Typography>
            <List dense>
              <ListItem>
                <ListItemText primary="Plan" secondary={`${ent.plan_key || "starter"} • ${ent.status || "inactive"}`} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Account status" secondary={tenant.account_status || "active"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Disabled at" secondary={formatViewerDateTime(tenant.disabled_at)} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Disabled reason" secondary={tenant.disabled_reason || "—"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Risk status" secondary={tenant.risk_status || "normal"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Risk hold reason" secondary={tenant.risk_hold_reason || "—"} />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Risk score"
                  secondary={tenant.risk_profile?.risk_score ?? 0}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Website Design & Offers"
                  secondary={websiteDesignOffer.promotion_code ? `${websiteDesignOffer.promotion_code} • ${websiteDesignOffer.status || "saved"} • regular ${websiteDesignOffer.original_amount != null ? `${(websiteDesignOffer.original_amount / 100).toFixed(2)} ${(websiteDesignOffer.currency || "USD").toUpperCase()}` : "—"} • discount ${websiteDesignOffer.discount_amount != null ? `${(websiteDesignOffer.discount_amount / 100).toFixed(2)} ${(websiteDesignOffer.currency || "USD").toUpperCase()}` : "—"} • final ${websiteDesignOffer.final_amount != null ? `${(websiteDesignOffer.final_amount / 100).toFixed(2)} ${(websiteDesignOffer.currency || "USD").toUpperCase()}` : "—"}${websiteDesignOffer.stripe_expires_at ? ` • expires ${formatDateTimeInTz(websiteDesignOffer.stripe_expires_at, viewerTimezone)}` : websiteDesignOffer.saved_until ? ` • saved until ${formatDateTimeInTz(websiteDesignOffer.saved_until, viewerTimezone)}` : ""}${websiteDesignOffer.paid_at ? ` • purchased ${formatDateTimeInTz(websiteDesignOffer.paid_at, viewerTimezone)}` : ""}` : websiteDesignOffer.design_interest_at ? `Website Design interest recorded ${formatDateTimeInTz(websiteDesignOffer.design_interest_at, viewerTimezone)}` : "No Website Design offer saved"}
                />
              </ListItem>
              {websiteDesignAssignments.map((assignment) => <ListItem key={assignment.id}><ListItemText primary={`Assigned offer: ${assignment.promotion?.campaign_name || assignment.promotion?.promotion_code || "Website Design"}`} secondary={`${assignment.status || "available"}${assignment.assigned_at ? ` • assigned ${formatViewerDateTime(assignment.assigned_at)}` : ""}${assignment.claimed_at ? ` • ${assignment.status === "claimed" ? "claimed" : "previously claimed"} ${formatViewerDateTime(assignment.claimed_at)}` : ""}${assignment.redeemed_at ? ` • redeemed ${formatViewerDateTime(assignment.redeemed_at)}` : ""}`} /></ListItem>)}
              <ListItem>
                <ListItemText
                  primary="Risk level"
                  secondary={tenant.risk_profile?.risk_level || "low"}
                />
              </ListItem>
              <ListItem>
                <ListItemText primary="Seats allowed" secondary={ent.seats_allowed ?? "—"} />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Active staff"
                  secondary={`${stats.staff_active ?? 0} / ${stats.staff_total ?? 0} (Managers: ${stats.manager_count ?? 0})`}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Bookings (30d)"
                  secondary={`${stats.bookings_last_30 ?? 0} (7d: ${stats.bookings_last_7 ?? 0})`}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Cancellations (30d)"
                  secondary={stats.cancellations_last_30 ?? 0}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Product orders (30d)"
                  secondary={stats.product_orders_last_30 ?? 0}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Revenue (30d)"
                  secondary={stats.revenue_last_30 ?? 0}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Revenue (90d)"
                  secondary={stats.revenue_last_90 ?? 0}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Refunds (30d)"
                  secondary={stats.refunds_last_30 ?? 0}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Refunds (90d)"
                  secondary={stats.refunds_last_90 ?? 0}
                />
              </ListItem>
              <ListItem>
                <ListItemText primary="Last booking" secondary={formatViewerDateTime(stats.last_booking_at)} />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Primary owner activation"
                  secondary={primaryOwnerActivation.state || "Not required"}
                />
              </ListItem>
              {primaryOwnerActivation.invited_at ? (
                <ListItem>
                  <ListItemText primary="Activation invited" secondary={formatViewerDateTime(primaryOwnerActivation.invited_at)} />
                </ListItem>
              ) : null}
              {primaryOwnerActivation.expires_at ? (
                <ListItem>
                  <ListItemText primary="Activation expires" secondary={formatViewerDateTime(primaryOwnerActivation.expires_at)} />
                </ListItem>
              ) : null}
              {primaryOwnerActivation.completed_at ? (
                <ListItem>
                  <ListItemText primary="Activation completed" secondary={formatViewerDateTime(primaryOwnerActivation.completed_at)} />
                </ListItem>
              ) : null}
              {primaryOwnerActivation.agreement_accepted_at ? (
                <ListItem>
                  <ListItemText primary="Owner agreement accepted" secondary={formatViewerDateTime(primaryOwnerActivation.agreement_accepted_at)} />
                </ListItem>
              ) : null}
              <ListItem>
                <ListItemText
                  primary="Marketing consent"
                  secondary={`${marketingConsentLabel}${marketingConsent.consented_at ? ` • ${formatViewerDateTime(marketingConsent.consented_at)}` : ""}`}
                />
              </ListItem>
            </List>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: "100%" }}>
            <Typography variant="subtitle1">Website + domain</Typography>
            <List dense>
              <ListItem>
                <ListItemText primary="Public URL" secondary={publicSite || (website.is_live === false ? "Draft — not published" : "—")} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Custom domain" secondary={website.custom_domain || "—"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Domain status" secondary={website.domain_status || "—"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="SSL status" secondary={website.ssl_status || "—"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="SSL error" secondary={website.ssl_error || "—"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Branding snapshot" secondary={formatViewerDateTime(website.branding_published_at)} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Last publish" secondary={formatViewerDateTime(website.last_published_at)} />
              </ListItem>
            </List>
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: "center", mb: 1 }}>
          <Typography variant="subtitle1" sx={{ flex: 1 }}>
            Domain diagnostics
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={diagnoseDomain}
            disabled={domainDiagLoading}
          >
            Test now
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={retrySsl}
            disabled={domainDiagLoading || !canRetrySsl}
          >
            Retry SSL
          </Button>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", mb: 1 }}>
          <Chip
            label={`TXT: ${dnsTxtOk === undefined ? "—" : dnsTxtOk ? "ok" : "fail"}`}
            color={dnsTxtOk ? "success" : dnsTxtOk === false ? "error" : "default"}
            variant={dnsTxtOk ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`CNAME: ${dnsCnameOk === undefined ? "—" : dnsCnameOk ? "ok" : "fail"}`}
            color={dnsCnameOk ? "success" : dnsCnameOk === false ? "error" : "default"}
            variant={dnsCnameOk ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`SSL: ${domainDiag?.ssl_status || "—"}`}
            color={domainDiag?.ssl_status === "active" ? "success" : "default"}
            variant={domainDiag?.ssl_status === "active" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Domain: ${domainDiag?.domain_status || website.domain_status || "—"}`}
            color={(domainDiag?.domain_status || website.domain_status) === "verified" ? "success" : "default"}
            variant={(domainDiag?.domain_status || website.domain_status) === "verified" ? "filled" : "outlined"}
            sx={badgeSx}
          />
          <Chip
            label={`Checked: ${formatViewerDateTime(diagCheckedAt)}`}
            variant="outlined"
            sx={badgeSx}
          />
        </Stack>
        {domainDiagError ? (
          <Typography variant="body2" color="error">
            {domainDiagError}
          </Typography>
        ) : null}
        {domainDiag?.ssl_error ? (
          <Typography variant="body2" color="text.secondary">
            SSL error: {domainDiag.ssl_error}
          </Typography>
        ) : null}
      </Paper>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ alignItems: { sm: "center" }, mb: 0.5 }}>
          <Typography variant="subtitle1" sx={{ flex: 1 }}>Users</Typography>
          <Chip
            size="small"
            label={`Telemetry health: ok ${telemetryHealth.okCount} / fail ${telemetryHealth.failCount}`}
            color={telemetryHealth.failCount > 0 ? "warning" : "success"}
            variant={telemetryHealth.failCount > 0 ? "outlined" : "filled"}
            sx={badgeSx}
          />
        </Stack>
        <Stack spacing={1.25} sx={{ mt: 1 }}>
          {users.map((u) => {
            const loginTs = u?.last_login?.timestamp || u?.last_login_at || "—";
            const loginSource = u?.last_login?.source || (u?.last_login_at ? "profile_last_login_at" : "—");
            const loginOutcome = u?.last_login?.outcome || "—";
            const ipMasked = u?.last_login?.ip_masked || "—";
            const geoCountry = u?.last_login?.country || u?.last_risk_geo?.country || "—";
            const geoRegion = u?.last_login?.region || u?.last_risk_geo?.region || "—";
            const geoCity = u?.last_login?.city || u?.last_risk_geo?.city || "—";
            const geoSeenAt = u?.last_login?.timestamp || u?.last_risk_geo?.at || "—";
            const lastSeenAt = u?.last_seen?.timestamp || "—";
            const lastSeenSource = u?.last_seen?.source || "—";
            const lastSeenPage = u?.last_seen?.page || "—";
            const lastSeenIp = u?.last_seen?.ip_masked || "—";
            const lastSeenCountry = u?.last_seen?.country || "—";
            const lastSeenRegion = u?.last_seen?.region || "—";
            const lastSeenCity = u?.last_seen?.city || "—";
            const lastSeenAge = formatAge(lastSeenAt);
            const lastSeenDays = ageDays(lastSeenAt);
            const isStaleUser = Number.isFinite(lastSeenDays) && lastSeenDays > 7;
            const hasCountryShift =
              lastSeenCountry !== "—" &&
              geoCountry !== "—" &&
              String(lastSeenCountry).toUpperCase() !== String(geoCountry).toUpperCase();
            const riskHints = [];
            if (isStaleUser) riskHints.push(`stale user (${lastSeenDays}d)`);
            if (hasCountryShift) riskHints.push("location change hint");

            return (
              <Accordion key={u.id} defaultExpanded disableGutters sx={{ borderRadius: 1, "&:before": { display: "none" } }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={{ xs: 0.5, sm: 1.5 }}
                    sx={{ width: "100%", alignItems: { sm: "center" }, pr: 1 }}
                  >
                    <Typography variant="subtitle2" sx={{ flex: 1 }}>
                      {`${u.full_name} (${u.role})`}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ flex: 1.4 }}>
                      {`${u.email} • ${u.status}`}
                    </Typography>
                    {riskHints.length > 0 ? (
                      <Chip
                        size="small"
                        color="warning"
                        variant="outlined"
                        label={`Risk hint: ${riskHints.join(" • ")}`}
                        sx={{ maxWidth: { xs: "100%", sm: 320 } }}
                      />
                    ) : null}
                    <Button
                      size="small"
                      variant="outlined"
                      color={String(u?.status || "").toLowerCase() === "active" && !u?.archived_at ? "error" : "primary"}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (String(u?.status || "").toLowerCase() === "active" && !u?.archived_at) {
                          disableUser(u.id, u.full_name);
                        } else {
                          enableUser(u.id);
                        }
                      }}
                    >
                      {String(u?.status || "").toLowerCase() === "active" && !u?.archived_at ? "Disable" : "Enable"}
                    </Button>
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={0.6}>
                    <Typography variant="body2" color="text.secondary">
                      {`Last login: ${formatViewerDateTime(loginTs)} • Outcome: ${loginOutcome} • Source: ${loginSource} • IP: ${ipMasked}`}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {`Geo: ${geoCountry}, ${geoRegion}, ${geoCity} • Seen: ${formatViewerDateTime(geoSeenAt)}`}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {`Last seen: ${formatViewerDateTime(lastSeenAt)} (${lastSeenAge}) • Source: ${lastSeenSource} • Page: ${lastSeenPage} • IP: ${lastSeenIp}`}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {`Last seen geo: ${lastSeenCountry}, ${lastSeenRegion}, ${lastSeenCity}`}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {`Phone: ${u.phone || "—"} • Created: ${formatViewerDateTime(u.created_at)} • Archived: ${formatViewerDateTime(u.archived_at)}`}
                    </Typography>
                    {u?.last_login?.user_agent ? (
                      <Typography variant="body2" color="text.secondary">
                        {`User-Agent: ${u.last_login.user_agent}`}
                      </Typography>
                    ) : null}
                  </Stack>
                </AccordionDetails>
              </Accordion>
            );
          })}
        </Stack>
      </Paper>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1">Billing</Typography>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid item xs={12} md={6}>
            <List dense>
              <ListItem>
                <ListItemText primary="Plan" secondary={ent.plan_key || "starter"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Status" secondary={ent.status || "inactive"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Subscription" secondary={ent.subscription_state || "none"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Trial ends" secondary={formatViewerDateTime(ent.trial_end)} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Next billing date" secondary={formatViewerDateTime(ent.next_billing_date)} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Latest invoice" secondary={ent.latest_invoice_url || "—"} />
              </ListItem>
            </List>
          </Grid>
          <Grid item xs={12} md={6}>
            <List dense>
              <ListItem>
                <ListItemText primary="Seats included" secondary={ent.seats_included ?? 0} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Addon seats" secondary={ent.seats_addon_qty ?? 0} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Total allowed" secondary={ent.seats_allowed ?? 0} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Active staff" secondary={ent.active_staff_count ?? stats.staff_active ?? 0} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Over seats" secondary={ent.seats_overage ? "Yes" : "No"} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Sync error" secondary={ent.sync_error || "—"} />
              </ListItem>
            </List>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1">Billing events</Typography>
          <List>
            {events.map((e) => (
              <ListItem key={e.id}>
                <ListItemText primary={e.type} secondary={formatViewerDateTime(e.processed_at)} />
              </ListItem>
            ))}
          </List>
      </Paper>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1">Notes</Typography>
        <Stack direction="row" spacing={2} sx={{ my: 2 }}>
          <TextField fullWidth value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} label="Add note" />
          <Button variant="contained" onClick={addNote}>Add</Button>
        </Stack>
        <Divider />
        <List>
          {notes.map((n) => (
            <ListItem key={n.id}>
              <ListItemText primary={n.note} secondary={formatViewerDateTime(n.created_at)} />
            </ListItem>
          ))}
        </List>
      </Paper>
        </>
      ) : null}

      {activeTab === "payments" ? (
        <>
          <PackagePaymentAttentionPanel data={packageAttention} onRefresh={refreshPackageAttention} error={packageAttentionError} />
          <Paper sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1">Stripe connect</Typography>
            {paymentsDiag.address_complete === false ? (
              <Alert severity="warning" sx={{ mt: 1 }}>
                Company address is incomplete. Missing: {paymentsDiag.address_missing?.join(", ") || "—"}
              </Alert>
            ) : null}
            <List dense>
              <ListItem>
                <ListItemText
                  primary="Account ID"
                  secondary={paymentsDiag.stripe_connect_account_id || "—"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Charges enabled"
                  secondary={paymentsDiag.stripe_connect_charges_enabled ? "Yes" : "No"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Payouts enabled"
                  secondary={paymentsDiag.stripe_connect_payouts_enabled ? "Yes" : "No"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Details submitted"
                  secondary={paymentsDiag.stripe_connect_details_submitted ? "Yes" : "No"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Requirements"
                  secondary={
                    paymentsDiag.stripe_connect_requirements
                      ? JSON.stringify(paymentsDiag.stripe_connect_requirements)
                      : "—"
                  }
                />
              </ListItem>
            </List>
          </Paper>

          <Paper sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1">Checkout configuration</Typography>
            <List dense>
              <ListItem>
                <ListItemText
                  primary="Stripe payments"
                  secondary={paymentsDiag.enable_stripe_payments ? "Enabled" : "Disabled"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Card on file"
                  secondary={paymentsDiag.allow_card_on_file ? "Enabled" : "Disabled"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Currency mode"
                  secondary={paymentsDiag.charge_currency_mode || "—"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Display currency"
                  secondary={paymentsDiag.display_currency || "—"}
                />
              </ListItem>
              <ListItem>
                <ListItemText
                  primary="Prices include tax"
                  secondary={paymentsDiag.prices_include_tax ? "Yes" : "No"}
                />
              </ListItem>
            </List>
          </Paper>

          <Paper sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1">Payments health</Typography>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid item xs={12} md={6}>
                <List dense>
                  <ListItem>
                    <ListItemText
                      primary="Payments (30d)"
                      secondary={fmtCurrency(paymentsDiag.payments_30d_total)}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Payments (90d)"
                      secondary={fmtCurrency(paymentsDiag.payments_90d_total)}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Refunds (30d)"
                      secondary={fmtCurrency(paymentsDiag.refunds_30d_total)}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Refunds (90d)"
                      secondary={fmtCurrency(paymentsDiag.refunds_90d_total)}
                    />
                  </ListItem>
                </List>
              </Grid>
              <Grid item xs={12} md={6}>
                <List dense>
                  <ListItem>
                    <ListItemText
                      primary="Failed payments (30d)"
                      secondary={paymentsDiag.failed_30d_count ?? 0}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Last failure"
                      secondary={formatViewerDateTime(paymentsDiag.last_failure_at)}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Failure provider"
                      secondary={paymentsDiag.last_failure_provider || "—"}
                    />
                  </ListItem>
                </List>
              </Grid>
            </Grid>
          </Paper>

          <Paper sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1">Fraud & risk events</Typography>
            <List>
              {riskEvents.length === 0 ? (
                <ListItem>
                  <ListItemText primary="No risk events yet." />
                </ListItem>
              ) : (
                riskEvents.map((evt) => (
                  <ListItem key={evt.id}>
                    <ListItemText
                      primary={`${evt.event_type} • score ${evt.risk_score} • ${evt.risk_level}`}
                      secondary={`${formatViewerDateTime(evt.created_at)}${evt.reason ? ` • ${evt.reason}` : ""}`}
                    />
                  </ListItem>
                ))
              )}
            </List>
          </Paper>

          <Paper sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1">Risk telemetry</Typography>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1.5}
              sx={{ mt: 1, mb: 2, alignItems: { md: "center" } }}
            >
              <TextField
                size="small"
                label="Reset attempt-limited email"
                value={riskResetEmail}
                onChange={(e) => setRiskResetEmail(e.target.value)}
                sx={{ minWidth: { xs: "100%", md: 320 } }}
              />
              <Button
                variant="outlined"
                disabled={riskResetBusy || !riskResetEmail.trim()}
                onClick={() => resetBillingAttemptWindow({ email: riskResetEmail })}
              >
                Reset email attempts
              </Button>
              <Button
                variant="outlined"
                color="warning"
                disabled={riskResetBusy}
                onClick={() => resetBillingAttemptWindow({ clearCompanyWindow: true })}
              >
                Reset tenant 30m window
              </Button>
            </Stack>
            {riskResetMessage ? (
              <Alert severity="success" sx={{ mb: 2 }}>
                {riskResetMessage}
              </Alert>
            ) : null}
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid item xs={12} md={6}>
                <List dense>
                  <ListItem>
                    <ListItemText
                      primary="Latest billing attempt"
                      secondary={formatViewerDateTime(riskTelemetry.latest_billing_attempt?.created_at)}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Latest attempt IP"
                      secondary={riskTelemetry.latest_billing_attempt?.ip_masked || "—"}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Country mismatch"
                      secondary={
                        riskTelemetry.latest_billing_attempt
                          ? `${riskTelemetry.latest_billing_attempt?.ip_country || "—"} / ${riskTelemetry.latest_billing_attempt?.billing_country || "—"}`
                          : "—"
                      }
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Signup country"
                      secondary={riskTelemetry.latest_billing_attempt?.signup_country || "—"}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Latest user agent"
                      secondary={riskTelemetry.latest_billing_attempt?.user_agent || "—"}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Time to first paid invoice"
                      secondary={
                        riskTelemetry.hours_from_signup_to_first_paid != null
                          ? `${riskTelemetry.hours_from_signup_to_first_paid}h`
                          : "—"
                      }
                    />
                  </ListItem>
                </List>
              </Grid>
              <Grid item xs={12} md={6}>
                <List dense>
                  <ListItem>
                    <ListItemText
                      primary="Attempts (30m): tenant total"
                      secondary={riskTelemetry.attempt_counts_30m?.tenant_total ?? 0}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Attempts (30m): tenant blocked"
                      secondary={riskTelemetry.attempt_counts_30m?.tenant_blocked ?? 0}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Attempts (30m): tenant failed"
                      secondary={riskTelemetry.attempt_counts_30m?.tenant_failed ?? 0}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Attempts (30m): global by latest IP"
                      secondary={riskTelemetry.attempt_counts_30m?.global_by_latest_ip ?? 0}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Attempts (30m): global by latest email"
                      secondary={riskTelemetry.attempt_counts_30m?.global_by_latest_email ?? 0}
                    />
                  </ListItem>
                  <ListItem>
                    <ListItemText
                      primary="Latest client telemetry"
                      secondary={
                        riskTelemetry.latest_client_telemetry
                          ? `${riskTelemetry.latest_client_telemetry.country || "—"}, ${riskTelemetry.latest_client_telemetry.region || "—"}, ${riskTelemetry.latest_client_telemetry.city || "—"}`
                          : "—"
                      }
                    />
                  </ListItem>
                </List>
              </Grid>
            </Grid>

            <Divider sx={{ my: 1.5 }} />
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Recent billing attempts
            </Typography>
            <List dense>
              {(riskTelemetry.recent_billing_attempts || []).length === 0 ? (
                <ListItem>
                  <ListItemText primary="No billing attempt telemetry yet." />
                </ListItem>
              ) : (
                (riskTelemetry.recent_billing_attempts || []).map((row, idx) => (
                  <ListItem key={`risk-attempt-${idx}`}>
                    <ListItemText
                      primary={`${formatViewerDateTime(row.created_at)} • ${row.outcome || "—"} • ${row.ip_masked || "—"} • ${row.ip_country || "—"}`}
                      secondary={`${row.event_type || "—"}${row.reason ? ` • ${row.reason}` : ""}${row.billing_country ? ` • billing=${row.billing_country}` : ""}`}
                    />
                  </ListItem>
                ))
              )}
            </List>

            <Typography variant="subtitle2" sx={{ mb: 1, mt: 2 }}>
              Recent client telemetry
            </Typography>
            <List dense>
              {(riskTelemetry.recent_client_telemetry || []).length === 0 ? (
                <ListItem>
                  <ListItemText primary="No client telemetry rows yet." />
                </ListItem>
              ) : (
                (riskTelemetry.recent_client_telemetry || []).map((row, idx) => (
                  <ListItem key={`risk-client-telemetry-${idx}`}>
                    <ListItemText
                      primary={`${formatViewerDateTime(row.event_at)} • ${row.ip_masked || "—"} • ${row.country || "—"}, ${row.region || "—"}, ${row.city || "—"}`}
                      secondary={`${row.device || "—"} / ${row.browser || "—"}${row.page ? ` • ${row.page}` : ""}${row.source ? ` • ${row.source}` : ""}`}
                    />
                  </ListItem>
                ))
              )}
            </List>

            <Typography variant="subtitle2" sx={{ mb: 1, mt: 2 }}>
              Recent login audit
            </Typography>
            <List dense>
              {(riskTelemetry.recent_login_audit || []).length === 0 ? (
                <ListItem>
                  <ListItemText primary="No login audit rows yet." />
                </ListItem>
              ) : (
                (riskTelemetry.recent_login_audit || []).map((row, idx) => (
                  <ListItem key={`risk-login-${idx}`}>
                    <ListItemText
                      primary={`${formatViewerDateTime(row.timestamp)} • ${row.outcome || "—"} • ${row.ip_masked || "—"}`}
                      secondary={`${row.user_agent || "—"}${row.user_id ? ` • user_id=${row.user_id}` : ""}`}
                    />
                  </ListItem>
                ))
              )}
            </List>
          </Paper>
        </>
      ) : null}

      <Dialog open={disableDialogOpen} onClose={closeDisableDialog} fullWidth maxWidth="sm">
        <DialogTitle>
          {disableTarget?.type === "user" ? `Disable User: ${disableTarget?.label}` : "Disable Tenant"}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Disable reason"
            placeholder="Required"
            fullWidth
            multiline
            minRows={2}
            value={disableReason}
            onChange={(e) => {
              setDisableReason(e.target.value);
              if (disableDialogError) setDisableDialogError("");
            }}
          />
          {disableDialogError ? (
            <Typography variant="body2" color="error" sx={{ mt: 1 }}>
              {disableDialogError}
            </Typography>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDisableDialog} disabled={disableDialogBusy}>
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={confirmDisable} disabled={disableDialogBusy}>
            Disable
          </Button>
        </DialogActions>
      </Dialog>
      <OfferAssignmentDialog
        open={assignmentOpen}
        onClose={() => setAssignmentOpen(false)}
        promotions={assignmentPromotions}
        initialCompanyIds={[Number(companyId)]}
        onAssigned={() => { setAssignmentOpen(false); load(); }}
      />
    </Box>
  );
}
