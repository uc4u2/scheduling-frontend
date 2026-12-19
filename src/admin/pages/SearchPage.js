import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Stack,
  TextField,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TablePagination,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Checkbox,
  FormControlLabel,
  Alert,
  CircularProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  TableContainer,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import platformAdminApi from "../../api/platformAdminApi";
import TimezoneSelect from "../../components/TimezoneSelect";
import { websiteDesignPromotionErrorMessage } from "../../components/website/websiteDesignOfferState";
import { formatDateTimeInTz } from "../../utils/datetime";
import { getUserTimezone } from "../../utils/timezone";
import OfferAssignmentDialog from "../components/OfferAssignmentDialog";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [totalResults, setTotalResults] = useState(0);
  const [overflowResults, setOverflowResults] = useState([]);
  const [appliedQueryParams, setAppliedQueryParams] = useState(null);
  const searchGeneration = useRef(0);
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [plan, setPlan] = useState("");
  const [status, setStatus] = useState("");
  const [hasDomain, setHasDomain] = useState("");
  const [offerService, setOfferService] = useState("");
  const [offerCampaign, setOfferCampaign] = useState("");
  const [offerAssignment, setOfferAssignment] = useState("");
  const [offerStatus, setOfferStatus] = useState("");
  const [offerPurchase, setOfferPurchase] = useState("");
  const [marketingConsent, setMarketingConsent] = useState("");
  const [appliedAudience, setAppliedAudience] = useState({ all_matching: true });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createdTenant, setCreatedTenant] = useState(null);
  const [slugAvailability, setSlugAvailability] = useState(null);
  const [slugChecking, setSlugChecking] = useState(false);
  const [websiteDesignOffer, setWebsiteDesignOffer] = useState(null);
  const [websiteDesignOfferError, setWebsiteDesignOfferError] = useState("");
  const [websiteDesignOfferBusy, setWebsiteDesignOfferBusy] = useState(false);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState([]);
  const [allMatchingSelection, setAllMatchingSelection] = useState(null);
  const [excludedCompanyIds, setExcludedCompanyIds] = useState([]);
  const [contactsExportOpen, setContactsExportOpen] = useState(false);
  const [contactsExportSummary, setContactsExportSummary] = useState(null);
  const [contactsReviewToken, setContactsReviewToken] = useState("");
  const [contactsExportError, setContactsExportError] = useState("");
  const [contactsExportLabel, setContactsExportLabel] = useState("Schedulaa");
  const [contactsExportBusy, setContactsExportBusy] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [assignmentPromotions, setAssignmentPromotions] = useState([]);
  const [tenantForm, setTenantForm] = useState({
    business_name: "",
    company_slug: "",
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    timezone: "America/Toronto",
    industry: "",
    customer_authorized_creation: false,
    publish_starter_website: false,
    website_design_promotion_code: "",
  });
  const navigate = useNavigate();
  const viewerTimezone = useMemo(() => getUserTimezone(), []);

  const resetAudienceSelection = () => {
    setSelectedCompanyIds([]);
    setAllMatchingSelection(null);
    setExcludedCompanyIds([]);
  };

  const buildAudienceFilters = () => ({
    all_matching: true,
    q: query || undefined,
    created_from: createdFrom || undefined,
    created_to: createdTo || undefined,
    plan: plan || undefined,
    subscription_status: status || undefined,
    has_domain: hasDomain || undefined,
    service_key: offerService || undefined,
    promotion_id: offerCampaign || undefined,
    offer_assignment: offerAssignment || undefined,
    assignment_statuses: offerStatus ? [offerStatus] : undefined,
    website_design_purchase: offerPurchase || undefined,
    marketing_consent: marketingConsent || undefined,
  });
  const currentAudienceFilters = () => appliedAudience;

  const audienceSelection = () => allMatchingSelection || { company_ids: selectedCompanyIds };
  const selectedCount = allMatchingSelection
    ? Math.max(0, (allMatchingSelection.matching_count || 0) - excludedCompanyIds.length)
    : selectedCompanyIds.length;

  const formatViewerDateTime = (value) => {
    if (!value) return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return value;
    return formatDateTimeInTz(value, viewerTimezone) || value;
  };
  const offerSummaryLabel = (tenant) => {
    const summary = tenant.offer_assignment_summary || {};
    if (summary.redeemed) return summary.redeemed === 1 ? "Redeemed" : `${summary.redeemed} redeemed`;
    if (summary.claimed) return summary.claimed === 1 ? "Claimed" : `${summary.claimed} claimed`;
    if (summary.available) return summary.available === 1 ? "1 available" : `${summary.available} available`;
    return "No offers";
  };

  useEffect(() => {
    if (!createOpen || !tenantForm.company_slug.trim()) {
      setSlugAvailability(null);
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSlugChecking(true);
      try {
        const { data } = await platformAdminApi.get("/tenants/slug-availability", { params: { slug: tenantForm.company_slug } });
        if (active) {
          setSlugAvailability(data);
          if (data?.slug && data.slug !== tenantForm.company_slug) {
            setTenantForm((current) => ({ ...current, company_slug: data.slug }));
          }
        }
      } catch (error) {
        if (active) setSlugAvailability({ available: false, error: error?.response?.data?.error || "Unable to check this address." });
      } finally {
        if (active) setSlugChecking(false);
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [createOpen, tenantForm.company_slug]);

  const updateTenantField = (field, value) => {
    setTenantForm((current) => {
      if (field !== "business_name" || current.company_slug) return { ...current, [field]: value };
      const suggested = String(value || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 100);
      return { ...current, business_name: value, company_slug: suggested };
    });
    setCreateError("");
  };

  const createTenant = async () => {
    setCreateSubmitting(true);
    setCreateError("");
    try {
      const { data } = await platformAdminApi.post("/tenants", tenantForm);
      setCreatedTenant(data);
    } catch (error) {
      const fieldErrors = error?.response?.data?.field_errors || {};
      const message = Object.values(fieldErrors)[0] || error?.response?.data?.message || "We could not create this tenant. Review the details and try again.";
      setCreateError(message);
    } finally {
      setCreateSubmitting(false);
    }
  };

  const validateWebsiteDesignOffer = async () => {
    setWebsiteDesignOfferBusy(true); setWebsiteDesignOfferError("");
    try {
      const { data } = await platformAdminApi.post("/website-design/promo/validate", { code: tenantForm.website_design_promotion_code });
      setWebsiteDesignOffer(data?.offer || null);
    } catch (error) {
      setWebsiteDesignOffer(null);
      setWebsiteDesignOfferError(websiteDesignPromotionErrorMessage(error?.response?.data?.error, "Promotion unavailable for Website Design."));
    } finally { setWebsiteDesignOfferBusy(false); }
  };

  const resendInvitation = async () => {
    if (!createdTenant?.company_id) return;
    setCreateSubmitting(true);
    setCreateError("");
    try {
      const { data } = await platformAdminApi.post(`/tenants/${createdTenant.company_id}/primary-owner-invitation/resend`);
      setCreatedTenant((current) => ({
        ...current,
        invitation_sent: data.invitation_sent,
        invitation_expires_at: data.expires_at || current.invitation_expires_at,
      }));
    } catch (error) {
      setCreateError(error?.response?.data?.message || "We could not resend the invitation yet.");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const closeCreateDialog = () => {
    if (createSubmitting) return;
    setCreateOpen(false);
    setCreatedTenant(null);
    setCreateError("");
  };

  const search = async () => {
    const generation = ++searchGeneration.current;
    const params = { q: query || undefined, viewer_timezone: viewerTimezone };
    const { data } = await platformAdminApi.get("/tenants", { params: { ...params, limit: 200 } });
    if (generation !== searchGeneration.current) return;
    setResults(data?.tenants || []);
    setTotalResults(data?.total ?? (data?.tenants || []).length);
    setAppliedQueryParams(params);
    setOverflowResults([]);
    setPage(0);
    setAppliedAudience({ all_matching: true, q: query || undefined });
    resetAudienceSelection();
  };

  const fetchTenants = async () => {
    const generation = ++searchGeneration.current;
    const reviewedFilters = buildAudienceFilters();
    const params = {
      q: query || undefined,
      created_from: createdFrom || undefined,
      created_to: createdTo || undefined,
      plan: plan || undefined,
      status: status || undefined,
      has_domain: hasDomain || undefined,
      service_key: offerService || undefined,
      promotion_id: offerCampaign || undefined,
      offer_assignment: offerAssignment || undefined,
      assignment_status: offerStatus || undefined,
      website_design_purchase: offerPurchase || undefined,
      marketing_consent: marketingConsent || undefined,
      viewer_timezone: viewerTimezone,
    };
    const { data } = await platformAdminApi.get("/tenants", { params: { ...params, limit: 200 } });
    if (generation !== searchGeneration.current) return;
    setResults(data?.tenants || []);
    setTotalResults(data?.total ?? (data?.tenants || []).length);
    setAppliedQueryParams(params);
    setOverflowResults([]);
    setAppliedAudience({ ...reviewedFilters, ...(data?.selection_bounds || {}) });
    setPage(0);
    resetAudienceSelection();
  };

  const openAssignment = async () => {
    try {
      const { data } = await platformAdminApi.get("/website-design/promotions", { params: { status: "active" } });
      setAssignmentPromotions(data?.promotions || []);
      setAssignmentOpen(true);
    } catch {
      setCreateError("Unable to load active offers for assignment.");
    }
  };
  const toggleSelectedCompany = (id) => {
    if (allMatchingSelection) {
      setExcludedCompanyIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
      return;
    }
    setSelectedCompanyIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  };
  const hasResults = useMemo(() => results && results.length > 0, [results]);
  const pagedResults = useMemo(() => {
    if (!hasResults) return [];
    const start = page * rowsPerPage;
    return start < results.length ? results.slice(start, start + rowsPerPage) : overflowResults;
  }, [hasResults, page, rowsPerPage, results, overflowResults]);
  const changePage = async (newPage, pageSize = rowsPerPage) => {
    const generation = ++searchGeneration.current;
    const offset = newPage * pageSize;
    setOverflowResults([]);
    setPage(newPage);
    if (offset < results.length || !appliedQueryParams) return;
    try {
      const { data } = await platformAdminApi.get("/tenants", { params: { ...appliedQueryParams, limit: pageSize, offset } });
      if (generation !== searchGeneration.current) return;
      setOverflowResults(data?.tenants || []);
    } catch {
      if (generation === searchGeneration.current) setCreateError("Unable to load this page of businesses.");
    }
  };
  const pageCompanyIds = pagedResults.map((tenant) => tenant.id);
  const isTenantSelected = (id) => allMatchingSelection ? !excludedCompanyIds.includes(id) : selectedCompanyIds.includes(id);
  const pageAllSelected = pageCompanyIds.length > 0 && pageCompanyIds.every(isTenantSelected);
  const toggleCurrentPage = () => {
    if (allMatchingSelection) {
      setExcludedCompanyIds((current) => pageAllSelected ? [...new Set([...current, ...pageCompanyIds])] : current.filter((id) => !pageCompanyIds.includes(id)));
      return;
    }
    setSelectedCompanyIds((current) => pageAllSelected ? current.filter((id) => !pageCompanyIds.includes(id)) : [...new Set([...current, ...pageCompanyIds])]);
  };
  const selectAllMatching = async () => {
    try {
      const selection = currentAudienceFilters();
      const { data } = await platformAdminApi.post("/tenant-audience/preview", { selection });
      setAllMatchingSelection({ ...selection, matching_count: data?.summary?.matching || 0 });
      setSelectedCompanyIds([]);
      setExcludedCompanyIds([]);
    } catch {
      setCreateError("Unable to select all matching businesses.");
    }
  };

  const openContactsExport = async () => {
    if (!selectedCount) return;
    setContactsExportOpen(true); setContactsExportBusy(true); setContactsExportSummary(null); setContactsReviewToken(""); setContactsExportError("");
    try {
      const { data } = await platformAdminApi.post("/tenant-audience/google-contacts-preview", {
        selection: audienceSelection(), excluded_company_ids: excludedCompanyIds,
      });
      setContactsExportSummary(data?.summary || null);
      setContactsReviewToken(data?.review_token || "");
    } catch {
      setContactsExportSummary(null); setContactsExportError("Unable to review contacts for export.");
    } finally { setContactsExportBusy(false); }
  };

  const exportGoogleContacts = async () => {
    if (!contactsReviewToken) return;
    setContactsExportBusy(true);
    try {
      const response = await platformAdminApi.post("/tenant-audience/google-contacts.csv", {
        review_token: contactsReviewToken, label: contactsExportLabel,
      }, { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      const match = String(response.headers?.["content-disposition"] || "").match(/filename="?([^";]+)"?/i);
      link.download = match?.[1] || "schedulaa-contacts.csv";
      document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
      setContactsExportOpen(false);
    } catch {
      setContactsReviewToken(""); setContactsExportError("Unable to export this reviewed audience. Close this dialog and review contacts again.");
    } finally { setContactsExportBusy(false); }
  };

  const exportCsv = () => {
    if (!hasResults) return;
    const headers = [
      "Company",
      "Email",
      "Slug",
      "Domain",
      "Plan",
      "Status",
      "Created",
      "Staff",
      "Managers",
      "Bookings_30d",
      "Last_Booking",
    ];
    const rows = results.map((tenant) => [
      tenant.name || "",
      tenant.email || "",
      tenant.slug || "",
      tenant.custom_domain || "",
      tenant.plan || "starter",
      tenant.status || "inactive",
      formatViewerDateTime(tenant.created_at),
      tenant.staff_count ?? 0,
      tenant.manager_count ?? 0,
      tenant.bookings_last_30 ?? 0,
      formatViewerDateTime(tenant.last_booking_at),
    ]);
    const escapeCell = (value) => {
      const str = String(value ?? "");
      if (/[",\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tenants_export_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 2 }}>Tenant Search</Typography>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
        <TextField
          fullWidth
          label="Search by name, slug, or email"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button variant="contained" onClick={search}>Search</Button>
        <Button variant="outlined" onClick={fetchTenants}>Search + Filters</Button>
        <Button variant="contained" color="primary" onClick={() => setCreateOpen(true)}>
          Create Tenant
        </Button>
      </Stack>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" sx={{ mb: 2 }}>Tenant Insights</Typography>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
          <TextField
            label="Created from"
            type="date"
            value={createdFrom}
            onChange={(e) => setCreatedFrom(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 180 }}
          />
          <TextField
            label="Created to"
            type="date"
            value={createdTo}
            onChange={(e) => setCreatedTo(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 180 }}
          />
          <FormControl sx={{ minWidth: 160 }}>
            <InputLabel>Plan</InputLabel>
            <Select value={plan} label="Plan" onChange={(e) => setPlan(e.target.value)}>
              <MenuItem value="">Any</MenuItem>
              <MenuItem value="starter">Starter</MenuItem>
              <MenuItem value="pro">Pro</MenuItem>
              <MenuItem value="business">Business</MenuItem>
            </Select>
          </FormControl>
          <FormControl sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select value={status} label="Status" onChange={(e) => setStatus(e.target.value)}>
              <MenuItem value="">Any</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="trialing">Trialing</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
              <MenuItem value="canceled">Canceled</MenuItem>
            </Select>
          </FormControl>
          <FormControl sx={{ minWidth: 180 }}>
            <InputLabel>Custom domain</InputLabel>
            <Select value={hasDomain} label="Custom domain" onChange={(e) => setHasDomain(e.target.value)}>
              <MenuItem value="">Any</MenuItem>
              <MenuItem value="true">Connected</MenuItem>
              <MenuItem value="false">Not connected</MenuItem>
            </Select>
          </FormControl>
          <Button variant="contained" onClick={fetchTenants}>Apply filters</Button>
          <Button variant="outlined" onClick={exportCsv} disabled={!hasResults}>
            Export CSV
          </Button>
        </Stack>
        <Accordion sx={{ mb: 2 }} onChange={async (_event, expanded) => {
          if (expanded && !assignmentPromotions.length) {
            try { const { data } = await platformAdminApi.get("/website-design/promotions"); setAssignmentPromotions(data?.promotions || []); }
            catch { setAssignmentPromotions([]); }
          }
        }}>
          <AccordionSummary><Typography fontWeight={700}>Offer and consent filters</Typography></AccordionSummary>
          <AccordionDetails><Stack direction={{ xs: "column", md: "row" }} spacing={1.5} flexWrap="wrap" useFlexGap>
            <FormControl size="small" sx={{ minWidth: 175 }}><InputLabel id="offer-service-label">Service</InputLabel><Select labelId="offer-service-label" label="Service" value={offerService} onChange={(event) => setOfferService(event.target.value)}><MenuItem value="">All services</MenuItem><MenuItem value="website_design_basic">Basic</MenuItem><MenuItem value="website_design_growth">Growth</MenuItem><MenuItem value="website_design_premium">Premium</MenuItem></Select></FormControl>
            <FormControl size="small" sx={{ minWidth: 190 }}><InputLabel id="offer-campaign-label">Campaign</InputLabel><Select labelId="offer-campaign-label" label="Campaign" value={offerCampaign} onChange={(event) => setOfferCampaign(event.target.value)}><MenuItem value="">All campaigns</MenuItem>{assignmentPromotions.map((promotion) => <MenuItem key={promotion.id} value={String(promotion.id)}>{promotion.campaign_name} ({promotion.promotion_code})</MenuItem>)}</Select></FormControl>
            <FormControl size="small" sx={{ minWidth: 150 }}><InputLabel id="offer-assignment-label">Assignment</InputLabel><Select labelId="offer-assignment-label" label="Assignment" value={offerAssignment} onChange={(event) => setOfferAssignment(event.target.value)}><MenuItem value="">Any</MenuItem><MenuItem value="assigned">Assigned</MenuItem><MenuItem value="not_assigned">Not assigned</MenuItem></Select></FormControl>
            <FormControl size="small" sx={{ minWidth: 150 }}><InputLabel id="offer-status-label">Offer status</InputLabel><Select labelId="offer-status-label" label="Offer status" value={offerStatus} onChange={(event) => setOfferStatus(event.target.value)}><MenuItem value="">Any</MenuItem>{["available", "claimed", "redeemed", "revoked", "expired"].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>
            <FormControl size="small" sx={{ minWidth: 150 }}><InputLabel id="offer-purchase-label">Purchase</InputLabel><Select labelId="offer-purchase-label" label="Purchase" value={offerPurchase} onChange={(event) => setOfferPurchase(event.target.value)}><MenuItem value="">Any</MenuItem><MenuItem value="purchased">Purchased</MenuItem><MenuItem value="not_purchased">Not purchased</MenuItem></Select></FormControl>
            <FormControl size="small" sx={{ minWidth: 170 }}><InputLabel id="offer-consent-label">Marketing consent</InputLabel><Select labelId="offer-consent-label" label="Marketing consent" value={marketingConsent} onChange={(event) => setMarketingConsent(event.target.value)}><MenuItem value="">Any</MenuItem><MenuItem value="subscribed">Subscribed</MenuItem><MenuItem value="unsubscribed">Unsubscribed</MenuItem><MenuItem value="no_consent">No consent</MenuItem></Select></FormControl>
            <Button onClick={fetchTenants}>Apply offer filters</Button>
          </Stack></AccordionDetails>
        </Accordion>
        {!hasResults && (
          <Typography variant="body2" color="text.secondary">
            No tenants found yet. Try adjusting filters.
          </Typography>
        )}
        {selectedCount ? <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mb: 1.5, p: 1.25, borderRadius: 1.5, bgcolor: "action.hover" }}><Typography fontWeight={750}>{selectedCount} business{selectedCount === 1 ? "" : "es"} selected{allMatchingSelection ? " across matching results" : ""}</Typography><Button size="small" variant="contained" onClick={openAssignment}>Assign offer</Button><Button size="small" onClick={openContactsExport}>Export selected contacts</Button>{!allMatchingSelection ? <Button size="small" onClick={selectAllMatching}>Select all matching businesses</Button> : <Typography variant="caption" color="text.secondary">{excludedCompanyIds.length} excluded</Typography>}<Button size="small" color="inherit" onClick={resetAudienceSelection}>Clear selection</Button></Stack> : null}
        {selectedCompanyIds.length && !allMatchingSelection ? <Alert severity="info" sx={{ mb: 1.5 }}> {selectedCompanyIds.length} businesses selected on this page and across pagination. <Button size="small" onClick={selectAllMatching}>Select all matching businesses</Button></Alert> : null}
        {hasResults && (
          <TableContainer><Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox"><Checkbox checked={pageAllSelected} indeterminate={!pageAllSelected && pageCompanyIds.some((id) => selectedCompanyIds.includes(id))} onChange={toggleCurrentPage} inputProps={{ "aria-label": "Select current page" }} /></TableCell>
                <TableCell>Company</TableCell>
                <TableCell>ID</TableCell>
                <TableCell>Slug</TableCell>
                <TableCell>Domain</TableCell>
                <TableCell>Plan</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Created</TableCell>
                <TableCell align="right">Staff</TableCell>
                <TableCell align="right">Managers</TableCell>
                <TableCell align="right">Bookings (30d)</TableCell>
                <TableCell>Last booking</TableCell>
                <TableCell>Offers</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedResults.map((tenant) => (
                <TableRow key={tenant.id} hover>
                  <TableCell padding="checkbox"><Checkbox checked={isTenantSelected(tenant.id)} onChange={() => toggleSelectedCompany(tenant.id)} inputProps={{ "aria-label": `Select ${tenant.name}` }} /></TableCell>
                  <TableCell>
                    <Typography variant="subtitle2">{tenant.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{tenant.email}</Typography>
                  </TableCell>
                  <TableCell>{tenant.id}</TableCell>
                  <TableCell>{tenant.slug}</TableCell>
                  <TableCell>{tenant.custom_domain || "—"}</TableCell>
                  <TableCell>{tenant.plan || "starter"}</TableCell>
                  <TableCell>{tenant.status || "inactive"}</TableCell>
                  <TableCell>{formatViewerDateTime(tenant.created_at)}</TableCell>
                  <TableCell align="right">{tenant.staff_count ?? 0}</TableCell>
                  <TableCell align="right">{tenant.manager_count ?? 0}</TableCell>
                  <TableCell align="right">{tenant.bookings_last_30 ?? 0}</TableCell>
                  <TableCell>{formatViewerDateTime(tenant.last_booking_at)}</TableCell>
                  <TableCell><Button size="small" onClick={() => navigate(`/admin/tenants/${tenant.id}#offers`)}>{offerSummaryLabel(tenant)}</Button></TableCell>
                  <TableCell>
                    <Button variant="outlined" size="small" onClick={() => navigate(`/admin/tenants/${tenant.id}`)}>
                      Open
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></TableContainer>
        )}
        {hasResults && (
          <TablePagination
            component="div"
            count={totalResults}
            page={page}
            onPageChange={(_, newPage) => changePage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(event) => {
              searchGeneration.current += 1;
              setOverflowResults([]);
              setRowsPerPage(parseInt(event.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        )}
      </Paper>
      <Dialog open={createOpen} onClose={closeCreateDialog} fullWidth maxWidth="sm">
        <DialogTitle>Create tenant</DialogTitle>
        <DialogContent dividers>
          {createdTenant ? (
            <Stack spacing={2}>
              <Alert severity={createdTenant.invitation_sent ? "success" : "warning"}>
                {createdTenant.invitation_sent
                  ? "The primary owner invitation was queued."
                  : "The tenant was created, but the activation invitation was not queued. You can resend it below."}
              </Alert>
              <Typography variant="body2">Website address: {createdTenant.public_url_preview}</Typography>
              <Typography variant="body2">
                Free website: {createdTenant.starter_website_published ? "published" : "saved as a draft"}.
              </Typography>
              {createdTenant.website_design_offer ? <Typography variant="body2">Website Design offer: saved.</Typography> : null}
              {createdTenant.website_design_offer_error ? <Alert severity="info">The tenant was created, but the optional Website Design code could not be saved. The owner can try it later from Offers.</Alert> : null}
              {createdTenant.invitation_expires_at ? (
                <Typography variant="body2">
                  Invitation expires: {formatViewerDateTime(createdTenant.invitation_expires_at)}.
                </Typography>
              ) : null}
            </Stack>
          ) : (
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              {createError ? <Alert severity="error">{createError}</Alert> : null}
              <Typography variant="subtitle2">Business information</Typography>
              <TextField label="Business name" value={tenantForm.business_name} onChange={(e) => updateTenantField("business_name", e.target.value)} required fullWidth />
              <TextField
                label="Company slug"
                value={tenantForm.company_slug}
                onChange={(e) => updateTenantField("company_slug", e.target.value)}
                required
                fullWidth
                error={slugAvailability?.available === false}
                helperText={slugChecking ? "Checking availability…" : slugAvailability?.available === true ? `Available: ${slugAvailability.public_url_preview}` : slugAvailability?.error || "The public website address for this business."}
                InputProps={{ endAdornment: slugChecking ? <CircularProgress size={18} /> : null }}
              />
              <TimezoneSelect
                inputId="create-tenant-timezone"
                label="Timezone"
                value={tenantForm.timezone}
                onChange={(value) => updateTenantField("timezone", value)}
                showQuickAction
                required
              />
              <TextField label="Industry (optional)" value={tenantForm.industry} onChange={(e) => updateTenantField("industry", e.target.value)} fullWidth />
              <Typography variant="subtitle2">Primary owner</Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField label="First name" value={tenantForm.first_name} onChange={(e) => updateTenantField("first_name", e.target.value)} required fullWidth />
                <TextField label="Last name" value={tenantForm.last_name} onChange={(e) => updateTenantField("last_name", e.target.value)} required fullWidth />
              </Stack>
              <TextField label="Email" type="email" value={tenantForm.email} onChange={(e) => updateTenantField("email", e.target.value)} required fullWidth />
              <TextField label="Phone" value={tenantForm.phone} onChange={(e) => updateTenantField("phone", e.target.value)} required fullWidth />
              <Accordion disableGutters elevation={0} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, "&:before": { display: "none" } }}>
                <AccordionSummary expandIcon={<span>⌄</span>}><Typography fontWeight={700}>Website Design promo code (optional)</Typography></AccordionSummary>
                <AccordionDetails><Stack spacing={1.25}>
                  <Typography variant="body2" color="text.secondary">Save an eligible Website Design offer for this customer. This does not initiate payment or record customer interest.</Typography>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <TextField label="Promo code" value={tenantForm.website_design_promotion_code} onChange={(e) => { updateTenantField("website_design_promotion_code", e.target.value); setWebsiteDesignOffer(null); }} fullWidth />
                    <Button variant="outlined" onClick={validateWebsiteDesignOffer} disabled={websiteDesignOfferBusy || !tenantForm.website_design_promotion_code.trim()}>{websiteDesignOfferBusy ? "Checking…" : "Validate"}</Button>
                  </Stack>
                  {websiteDesignOffer ? <Alert severity="success">{websiteDesignOffer.promotion_code} will save {new Intl.NumberFormat(undefined, { style: "currency", currency: (websiteDesignOffer.currency || "usd").toUpperCase() }).format(websiteDesignOffer.discount_amount / 100)}. Final pre-tax price: {new Intl.NumberFormat(undefined, { style: "currency", currency: (websiteDesignOffer.currency || "usd").toUpperCase() }).format(websiteDesignOffer.final_amount / 100)}.</Alert> : null}
                  {websiteDesignOfferError ? <Alert severity="error">{websiteDesignOfferError}</Alert> : null}
                </Stack></AccordionDetails>
              </Accordion>
              <FormControlLabel
                control={<Checkbox checked={tenantForm.publish_starter_website} onChange={(e) => updateTenantField("publish_starter_website", e.target.checked)} />}
                label="The customer has authorized the immediate publication of their free website using the business name and public information shown above."
                sx={{ alignItems: "flex-start" }}
              />
              <FormControlLabel
                control={<Checkbox checked={tenantForm.customer_authorized_creation} onChange={(e) => updateTenantField("customer_authorized_creation", e.target.checked)} />}
                label="I confirm that the customer has authorized me to create this Schedulaa account on their behalf and send them an activation invitation."
                sx={{ alignItems: "flex-start" }}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          {createdTenant && !createdTenant.invitation_sent ? <Button onClick={resendInvitation} disabled={createSubmitting}>Resend invitation</Button> : null}
          <Button onClick={closeCreateDialog} disabled={createSubmitting}>{createdTenant ? "Done" : "Cancel"}</Button>
          {!createdTenant ? (
            <Button variant="contained" onClick={createTenant} disabled={createSubmitting || slugChecking || slugAvailability?.available !== true || !tenantForm.customer_authorized_creation}>
              {createSubmitting ? "Creating…" : "Create tenant & send invitation"}
            </Button>
          ) : null}
        </DialogActions>
      </Dialog>
      <OfferAssignmentDialog
        open={assignmentOpen}
        onClose={() => setAssignmentOpen(false)}
        promotions={assignmentPromotions}
        initialCompanyIds={selectedCompanyIds}
        initialSelection={allMatchingSelection}
        initialExcludedCompanyIds={excludedCompanyIds}
        onAssigned={() => { setAssignmentOpen(false); fetchTenants(); }}
      />
      <Dialog open={contactsExportOpen} onClose={() => !contactsExportBusy && setContactsExportOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Export contacts for Gmail</DialogTitle>
        <DialogContent dividers><Stack spacing={1.5}>
          <Alert severity="info">Only eligible marketing contacts are included. Exporting does not send any emails.</Alert>
          {contactsExportError && <Alert severity="error">{contactsExportError}</Alert>}
          <TextField label="Google Contacts label" value={contactsExportLabel} onChange={(event) => setContactsExportLabel(event.target.value)} fullWidth helperText="Optional, for example Schedulaa-Yalda-2026." />
          {contactsExportBusy ? <Typography color="text.secondary">Reviewing current consent and suppression status…</Typography> : contactsExportSummary ? <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 1, m: 0 }}>{[["Businesses selected", contactsExportSummary.businesses_selected], ["Eligible unique recipients", contactsExportSummary.eligible_unique_recipients], ["Missing marketing consent", contactsExportSummary.missing_marketing_consent], ["Unsubscribed or suppressed", contactsExportSummary.unsubscribed_or_suppressed], ["Invalid or missing email", contactsExportSummary.invalid_or_missing_email], ["Duplicate addresses removed", contactsExportSummary.duplicate_email_addresses_removed]].map(([label, value]) => <React.Fragment key={label}><Typography component="dt" color="text.secondary">{label}</Typography><Typography component="dd" sx={{ m: 0, fontWeight: 700 }}>{value ?? 0}</Typography></React.Fragment>)}</Box> : null}
        </Stack></DialogContent>
        <DialogActions><Button onClick={() => setContactsExportOpen(false)} disabled={contactsExportBusy}>Cancel</Button><Button variant="contained" onClick={exportGoogleContacts} disabled={contactsExportBusy || !contactsReviewToken || !contactsExportSummary?.eligible_unique_recipients}>Download Google Contacts CSV</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
