import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  CircularProgress,
  Tab,
  Tabs,
  Box,
  Button,
  Container,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { tenantAssistant } from "../../utils/api";
import { notifyApprovalChange } from "../../components/manager/usePendingApprovalCount";

import { ActionConfirmation } from "./AutomaticExecution";
import AssignmentReview from "./AssignmentReview";
import { cleanText, dateText, timeText, hours as duration, label, previewLines, titleFor } from "./ApprovalPresentation";

const tabs = { pending: "Pending", completed: "Completed", rejected: "Rejected", expired: "Expired", attention: "Needs attention" };
const states = {
  pending_approval: "Waiting for review", succeeded: "Approved by manager", rejected: "Rejected",
  expired: "Expired", failed: "Failed", ambiguous: "Needs attention", cancelled: "Cancelled",
  executing: "In progress", approved: "Approved",
};

function Countdown({ expiry }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((Date.parse(expiry) - now) / 1000));
  if (!seconds) return "Expired";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  return `Expires in ${h ? h + "h " : ""}${m}m ${seconds % 60}s`;
}

function diagnostics(item) {
  return <Box component="details" sx={{ mt: 1, typography: "body2", color: "text.secondary", overflowWrap: "anywhere" }}>
    <summary>Technical details</summary>
    <Typography variant="body2">{item.tool_name} · {item.id}</Typography>
    {item.error_code && item.error_code !== "stale_availability" && !item.error_code.startsWith("stale_website") &&
      <Typography variant="body2">{item.error_code}</Typography>}
  </Box>;
}

const employeeTools = new Set(["employee_availability_open", "employee_availability_edit", "employee_availability_close"]);
function intervalText(interval, timezone, locale) {
  const format = (edge) => {
    const day = edge === "end" ? interval.end_date || interval.date : interval.date;
    const utc = interval[edge + "_utc"];
    const value = new Date(utc || `${day}T${interval[edge + "_time"]}:00Z`);
    const options = { timeZone: utc ? timezone : "UTC" };
    return {
      date: value.toLocaleDateString(locale, { ...options, dateStyle: "medium" }),
      time: value.toLocaleTimeString(locale, { ...options, hour: "numeric", minute: "2-digit" }),
    };
  };
  const start = format("start");
  const end = format("end");
  return `${start.date} · ${start.time} – ${end.date === start.date ? "" : end.date + " · "}${end.time}`;
}

function AvailabilityPreview({ item }) {
  const { t, i18n } = useTranslation();
  const { changes, skipped, timezone, summary } = item.preview;
  const locale = i18n?.resolvedLanguage || "en-US";
  const intervalLabel = interval => intervalText(interval, timezone, locale);
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      <Typography variant="body2">{timezone}</Typography>
      {summary && (
        <Box sx={{ p: 1, bgcolor: "action.selected", borderRadius: 1 }}>
          <Typography variant="body2" fontWeight={600}>
            {t("settings.aiAssistants.affectedHours", "Available time in affected slots")}
          </Typography>
          <Typography variant="body2">
            {duration(summary.before_minutes, locale)} → {duration(summary.after_minutes, locale)}
          </Typography>
          {summary.gaps.map(gap => (
            <Typography variant="body2" key={gap.start_utc}>
              {t("settings.aiAssistants.gap", "Gap")} · {intervalLabel(gap)}
            </Typography>
          ))}
        </Box>
      )}
      {changes.map(({ before, after, slot_id }, index) => (
        <Box key={slot_id ?? `new-${index}`} sx={{ p: 1, borderRadius: 1, bgcolor: "action.hover" }}>
          {before && <Typography variant="body2">
            {t("settings.aiAssistants.previous", "Before")} · {intervalLabel(before)}
          </Typography>}
          <Typography variant="body2" fontWeight={600}>
            {item.state === "succeeded" ? t("settings.aiAssistants.applied", "Applied")
            : t("settings.aiAssistants.approvalAfter", "After approval")}
            {!after.length && ` · ${t("settings.aiAssistants.approvalClosed", "Closed")}`}
          </Typography>
          {after.map(interval => (
            <Typography key={interval.start_utc || intervalLabel(interval)} variant="body2">
              {intervalLabel(interval)}
            </Typography>
          ))}
        </Box>
      ))}
      {skipped.length > 0 && (
        <Alert severity="info">
          {t("settings.aiAssistants.approvalSkipped", "Protected times that will stay unchanged")}
          {skipped.map(({ before, reason, slot_id }, index) => (
            <Typography variant="body2" key={slot_id ?? `new-${index}`}>
              {intervalLabel(before)} · {t(`settings.aiAssistants.approvalReasons.${reason}`, label(reason))}
            </Typography>
          ))}
        </Alert>
      )}
      {item.state === "succeeded" && Number.isInteger(item.result?.changed_slots) && (
        <Typography variant="body2">{t("settings.aiAssistants.approvalCount", "Changed slots")} · {item.result.changed_slots}</Typography>
      )}
    </Stack>
  );
}

function PermissionPreview({ preview }) {
  const { t } = useTranslation();
  const describe = (value, source, enabled) => [
    value, t(`permissions.${source}`, label(source)), t(enabled ? "permissions.allow" : "permissions.off", enabled ? "Allow" : "Off"),
  ].join(" · ");
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      <Typography variant="subtitle2">{cleanText(preview.employee)}</Typography>
      {preview.changes.map(change => (
        <Box key={change.label}>
          <Typography variant="body2" fontWeight={600}>{change.label}</Typography>
          <Typography variant="body2">
            {t("settings.aiAssistants.approvalBefore", "Current")} · {describe(change.before, change.source_before, change.effective_before)}
          </Typography>
          <Typography variant="body2">
            {t("settings.aiAssistants.approvalAfter", "After approval")} · {describe(change.after, change.source_after, change.effective_after)}
          </Typography>
        </Box>
      ))}
      <Typography variant="body2">{preview.effect}</Typography>
    </Stack>
  );
}

const reviewPageSize = 20;

function WorkforceReview({ item, onReviewed }) {
  const { i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage || "en-US";
  const [seen, setSeen] = useState([0]);
  const [page, setPage] = useState(0);
  const { shifts, employees, dates, preserved, pending_leave_warnings: warnings, ...summary } = item.preview || {};
  const rows = shifts || employees || [];
  const expected = shifts ? summary.count : dates ? summary.total : summary.new_rules;
  const details = { ...summary };
  ["count", "total", "new_rules"].forEach(key => delete details[key]);
  const valid = Array.isArray(rows) && rows.length > 0 && rows.every(row => typeof row === "string") &&
    expected === rows.length * (dates?.length || summary.weekdays?.length || 1);
  if (!valid) return <Alert severity="error">Incomplete preview. Request a new proposal.</Alert>;
  const totalPages = Math.ceil(rows.length / reviewPageSize);
  const start = page * reviewPageSize;
  const move = next => {
    setPage(next);
    const pages = [...new Set([...seen, next])];
    setSeen(pages);
    onReviewed(pages.length === totalPages);
  };
  return (
    <Stack spacing={1} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <Typography variant="subtitle1">{expected} {summary.new_rules ? (expected === 1 ? "rule" : "rules") : (expected === 1 ? "shift" : "shifts")}</Typography>
      <Typography variant="body2">{item.state === "pending_approval" && "Review every page before approving. "}Times are local to each employee.</Typography>
      {previewLines(details, locale).map(line => <Typography key={line} variant="body2">{line}</Typography>)}
      {dates && <Box component="details" open>
        <summary>Dates for each employee ({dates.length})</summary>
        <Typography variant="body2">{dates.map(day => dateText(day, locale)).join(" · ")}</Typography>
      </Box>}
      {warnings?.length > 0 && <Alert severity="warning">Pending leave · {warnings.map(cleanText).join(" · ")}</Alert>}
      {preserved?.length > 0 && <Typography variant="body2">Preserved · {preserved.join(", ")}</Typography>}
      <Box component="ol" start={start + 1} sx={{ pl: 3, my: 0 }}>
        {rows.slice(start, start + reviewPageSize).map((entry, index) => (
          <Typography component="li" key={start + index} variant="body2" sx={{ py: 0.5 }}>{cleanText(entry)
            .replace(/\d{4}-\d{2}-\d{2}/g, day => dateText(day, locale))
            .replace(/\d{2}:\d{2}/g, time => timeText(time, locale))}</Typography>
        ))}
      </Box>
      {totalPages > 1 && <Stack direction="row" useFlexGap flexWrap="wrap" gap={1} alignItems="center">
        <Button disabled={!page} onClick={() => move(page - 1)}>Previous</Button>
        <Typography variant="body2" aria-live="polite">Page {page + 1} of {totalPages} · {seen.length} viewed</Typography>
        <Button disabled={page + 1 === totalPages} onClick={() => move(page + 1)}>Next</Button>
      </Stack>}
      {item.state === "pending_approval" && totalPages === 1 && <Button onClick={() => onReviewed(true)}>I reviewed these changes</Button>}
    </Stack>
  );
}

const recordHref = (item) => {
  const type = item?.target?.type;
  const id = item?.target?.id;
  if (!type) return null;
  if (["customer", "customer_communication"].includes(type) && id) return `/manager/clients/${id}`;
  if (type === "booking" || type === "booking_payment") return "/manager/payments";
  if (type === "invoice" || type === "estimate" || type === "tax_profile") return "/manager/finance-invoices";
  if (type === "service" || type === "package") return "/manager/service-management";
  if (type === "website_page" || type === "website" || type === "media" || type === "domain") return "/manager/website";
  if (type === "employee") {
    return item.tool_name === "employees_invite" ? "/manager/add-recruiter" : `/manager/employee-profiles${id ? `?employee_id=${encodeURIComponent(id)}` : ""}`;
  }
  if (type === "employee_permissions") return `/manager/employee-profiles${id ? `?employee_id=${encodeURIComponent(id)}` : ""}`;
  if (type === "company_profile") return "/manager/dashboard?view=settings";
  if (["shift_assignment", "scheduled_shift", "shift_run", "shift_swap", "workforce_availability"].includes(type)) return "/manager/team";
  if (type === "time_entry" || type === "leave") return "/manager/attendance-calendar";
  if (type === "order" || type === "shipment") return "/manager/advanced-management?panel=product-orders";
  if (type === "product" || type === "product_variant") return "/manager/advanced-management?panel=products";
  if (type === "digital_asset") return "/manager/advanced-management?panel=digital-products";
  if (type === "package_profile" || type === "shipping_settings") return "/manager/advanced-management?panel=easypost-shipping";
  if (type === "payroll" || type === "subscription") return "/manager/payroll";
  return null;
};

const httpsUrl = (value) => (typeof value === "string" && value.startsWith("https://") ? value : "");
const managerHref = (value) => (typeof value === "string" && value.startsWith("/manager/") ? value : "");

const builderPreview = value => {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname !== "/manager/dashboard" ||
        url.searchParams.get("view") !== "website-pages" || url.searchParams.get("websiteTab") !== "builder" ||
        !/^\d+$/.test(url.searchParams.get("previewCompany")) ||
        !/^\d+$/.test(url.searchParams.get("previewPage"))) return "";
    return url.pathname + url.search;
  } catch {
    return "";
  }
};

const handoffs = (preview) => Object.entries(preview?.handoffs || (preview?.handoff ? { manager_setup: preview.handoff } : {}))
  .map(([label, url]) => ({ label: label.replace(/_/g, " "), url: managerHref(url) }))
  .filter((item) => item.url);

function decisionError(code, t) {
  if (code === "stale_invoice") return "The invoice changed. Request a fresh preview.";
  if (["stale_website", "stale_website_page", "stale_website_draft", "existing_website_draft"].includes(code)) {
    return t("settings.aiAssistants.approvals.staleWebsite", "The website draft changed after this request. Nothing was applied. Ask your assistant to read the latest draft and prepare the change again.");
  }
  if (code === "invalid_section_mutation" || code === "unsupported_website_section") {
    return t("settings.aiAssistants.approvals.websiteSection", "This section could not be saved. Ask your assistant to check the available slots, section IDs and form settings, then prepare a new request.");
  }
  if (["stale_assignment", "proposal_changed", "batch_conflict", "shift_change_blocked"].includes(code)) {
    return "The schedule or request changed. Refresh and ask for a new preview before approving.";
  }
  if (code === "insufficient_permission" || code === "connection_unavailable") {
    return "This account or connection no longer has permission to make this change.";
  }
  if (code === "stale_availability") {
    return t("settings.aiAssistants.staleAvailability", "Your booking calendar changed. Nothing was applied. Request a fresh preview.");
  }
  if (code === "operation_not_pending" || code === "approval_already_used") {
    return t("settings.aiAssistants.alreadyReviewed", "This request has already been processed. Refresh to see the outcome.");
  }
  if (code === "approval_expired") {
    return t("settings.aiAssistants.expiredApproval", "This request expired. Ask for a new preview.");
  }
  return t("settings.aiAssistants.approvals.failed", "That decision could not be saved. Refresh to check the status.");
}

export default function AiAssistantApprovalsPage({ employeeOnly = false }) {
  const { t, i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage || "en-US";
  const [tab, setTab] = useState("pending");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [pending, setPending] = useState(0);
  const [now, setNow] = useState(Date.now);
  const activeRequest = useRef(0);
  const saving = useRef(false);
  const operationId = new URLSearchParams(window.location.search).get("operation");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [confirmations, setConfirmations] = useState({});
  const [passwords, setPasswords] = useState({});
  const [reviewed, setReviewed] = useState({});
  const [grant, setGrant] = useState(null);

  const load = useCallback(async (notice) => {
    const requestNumber = ++activeRequest.current;
    setLoading(true);
    setMessage(notice || null);
    setReviewed({});
    setGrant(null);
    setPasswords({});
    setConfirmations({});
    try {
      const payload = operationId
        ? { items: [await tenantAssistant.operation(operationId)] }
        : await tenantAssistant.operations({ params: { tab, offset } });
      if (activeRequest.current !== requestNumber) return;
      setPending(payload.pending_count ?? (payload.items || []).filter(item => item.state === "pending_approval").length);
      setHasMore(Boolean(payload.has_more));
      setNow(Date.now());
      setUnavailable(false);
      setItems((payload.items || []).filter(item =>
        employeeTools.has(item.tool_name) === employeeOnly && (!operationId || item.id === operationId)
      ));
    } catch (error) {
      if (activeRequest.current !== requestNumber) return;
      const code = error?.response?.status;
      setItems([]);
      setUnavailable(code === 404 || code === 501);
      if (code !== 404 && code !== 501) {
        setMessage({
          severity: "error",
          text: t("settings.aiAssistants.approvals.loadError", "Approvals could not be loaded. Nothing was changed."),
        });
      }
    } finally {
      if (activeRequest.current === requestNumber) setLoading(false);
    }
  }, [t, employeeOnly, operationId, tab, offset]);

  useEffect(() => {
    load();
    return () => { activeRequest.current += 1; };
  }, [load]);

  useEffect(() => {
    const deadlines = items.filter(item => item.state === "pending_approval")
      .map(item => Date.parse(item.expires_at)).filter(value => value > now);
    if (!deadlines.length) return;
    const deadline = Math.min(...deadlines);
    const timer = setTimeout(() => {
      const current = Date.now();
      setNow(current);
      if (!employeeOnly && current >= deadline) notifyApprovalChange();
    }, Math.min(2147483647, Math.max(0, deadline - Date.now())));
    return () => clearTimeout(timer);
  }, [employeeOnly, items, now]);

  const visible = items.map(item => item.state === "pending_approval" && Date.parse(item.expires_at) <= now
    ? { ...item, state: "expired" } : item);
  const pendingCount = Math.max(0, pending - items.filter(item => item.state === "pending_approval" && Date.parse(item.expires_at) <= now).length);
  const assignments = visible.filter(item => !employeeOnly && item.target?.type === "shift_assignment" && item.state === "pending_approval");

  const heading = item => (
    <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <Typography variant="body2" fontWeight={650}>
        {item.execution_mode === "automatic" ? (item.state === "succeeded" ? "Automatically executed" : "Automatic execution failed")
          : states[item.state] || "Check status"}
      </Typography>
      {item.connector && <Typography variant="body2">{item.connector}</Typography>}
      {item.manager && <Typography variant="body2">{item.manager}</Typography>}
      {(item.executed_at || item.created_at) && <Typography variant="body2" color="text.secondary">{dateText(item.executed_at || item.created_at, locale)}</Typography>}
      {item.state === "pending_approval" && item.expires_at && <Typography variant="body2" color="text.secondary">
        <Countdown expiry={item.expires_at} />
      </Typography>}
    </Stack>
  );

  const decideShifts = async (decision, operations) => {
    if (saving.current) return;
    saving.current = true;
    setBusyId("batch");
    setMessage(null);
    try {
      const result = await tenantAssistant.decideShifts({ decision, operations });
      if (!employeeOnly) notifyApprovalChange();
      const text = `${result.count} ${result.count === 1 ? "shift" : "shifts"} ${decision === "approve" ? "assigned" : "rejected"}.`;
      const notice = { severity: "success", text };
      if (operationId) {
        setItems(result.items);
        setMessage(notice);
      } else {
        await load(notice);
      }
    } catch (error) {
      const code = error?.response?.data?.error;
      setMessage({ severity: "error", text: code ? decisionError(code, t) : "Could not confirm the outcome. Refresh before trying again." });
    } finally {
      saving.current = false;
      setBusyId("");
    }
  };

  const decide = async (item, decision, always = false) => {
    if (saving.current) return;
    saving.current = true;
    const operationId = item.id;
    setBusyId(operationId);
    setMessage(null);
    const payload = always
      ? { decision, always_allow: true, acknowledged: true, policy_version: item.automatic_option.version }
      : { decision };
    if (decision === "approve" && item.review_hash) {
      payload.execution_input = { review_hash: item.review_hash };
    }
    if (decision === "approve" && item.preview?.requires_transfer_confirmation) {
      payload.execution_input = {
        confirmation: confirmations[operationId] || "",
        current_password: passwords[operationId] || "",
      };
    }
    try {
      const updated = await tenantAssistant.decideOperation(operationId, payload);
      if (!employeeOnly) notifyApprovalChange();
      setItems(current => current.map(row => row.id === operationId ? { ...row, ...updated } : row));
      if (updated.state !== "pending_approval") setPending(count => Math.max(0, count - 1));
      if (updated.state === "succeeded" && !employeeOnly) {
        const emailQueued = updated.result?.delivery_status === "queued";
        const outcome = emailQueued ? "Email queued for delivery."
          : t("settings.aiAssistants.approvals.done", "Schedulaa finished that action.");
        setMessage({ severity: "success", text: updated.result?.persistent_authorization
          ? outcome + " Always allow is now active for this action." : outcome });
      }
    } catch (error) {
      setMessage({
        severity: "error",
        text: decisionError(error?.response?.data?.error, t),
      });
    } finally {
      setGrant(null);
      setPasswords((current) => ({ ...current, [operationId]: "" }));
      setConfirmations((current) => ({ ...current, [operationId]: "" }));
      saving.current = false;
      setBusyId("");
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 2, px: { xs: 1, sm: 2 }, minWidth: 0, overflowWrap: "anywhere" }}>
      <Stack spacing={2}>
        <Typography component="h1" variant="h5" fontWeight={700}>AI Assistant approvals</Typography>
        <Typography variant="body2" color="text.secondary">
          {t(
            "settings.aiAssistants.approvals.intro",
            "These actions were prepared by a connected assistant. Approving uses your Schedulaa sign-in. The assistant cannot approve them for you."
          )}
        </Typography>
        <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
        <Button component="a" href={employeeOnly ? "/employee/ai-assistant" : "/manager/settings?tab=ai-assistants"} variant="text">
          {t("settings.aiAssistants.approvals.back", "Back to AI assistants")}
        </Button>
          <Button disabled={loading || Boolean(busyId)} onClick={() => load()}>
            {t("settings.aiAssistants.refreshStatus", "Refresh status")}
          </Button>
          {operationId && <Button component="a" href={employeeOnly ? "/employee/ai-assistant-approvals" : "/manager/ai-assistant-approvals"}>
            {t("settings.aiAssistants.allRequests", "All requests")}
          </Button>}
        </Stack>
        {!operationId && <Tabs variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile value={tab}
          aria-label="Approval status" onChange={(_, next) => { setOffset(0); setTab(next); }}>
          {Object.entries(tabs).map(([key, name]) => <Tab key={key} value={key} disabled={loading || Boolean(busyId)}
            label={key === "pending" ? <Badge color="primary" badgeContent={pendingCount} showZero sx={{ pr: 2 }}>{name}</Badge> : name} />)}
        </Tabs>}
        {grant && visible.includes(grant) && <ActionConfirmation approve option={grant.automatic_option}
          assistant={grant.automatic_option.assistant_name || "this assistant"} busy={Boolean(busyId)}
          onCancel={() => setGrant(null)} onConfirm={() => decide(grant, "approve", true)} />}
        {loading && <Stack direction="row" gap={1} alignItems="center"><CircularProgress size={18} /><Typography variant="body2">{t("common.loading", "Loading...")}</Typography></Stack>}
        {unavailable && (
          <Alert severity="info">
            {t("settings.aiAssistants.approvals.unavailable", "Assistant approvals are not available for this account.")}
          </Alert>
        )}
        {message && <Alert severity={message.severity}>{message.text}</Alert>}
        {!loading && !unavailable && !message && items.length === 0 && (
          <Alert severity="info">{operationId
            ? t("settings.aiAssistants.unknownRequest", "This request is unavailable for this account.")
            : tab === "pending" ? t("settings.aiAssistants.approvals.empty", "Nothing is waiting for approval.") : "No requests in this category."}</Alert>
        )}
        {!loading && assignments.length > 0 && <Box sx={{ p: { xs: 1, sm: 2 }, border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper" }}>
          <AssignmentReview key={assignments.map(item => item.review_hash).join(",")} items={assignments}
            locale={locale} busy={Boolean(busyId)} decide={decideShifts} onGrant={setGrant} heading={heading} diagnostics={diagnostics} />
        </Box>}
        {!loading && visible.filter(item => !assignments.includes(item)).map((item) => {
          const href = employeeOnly ? null : recordHref(item);
          const previewUrl = !employeeOnly && item.target?.type === "website_page" && builderPreview(item.result?.preview_url);
          const draftPages = !employeeOnly && item.tool_name === "website_stage_site" && Array.isArray(item.result?.pages)
            ? item.result.pages.filter(page => builderPreview(page?.preview_url)) : [];
          const checkout = !employeeOnly && httpsUrl(item.result?.checkout_url);
          const hosted = !employeeOnly && httpsUrl(item.result?.url);
          const itemHandoffs = employeeOnly ? [] : handoffs(item.preview);
          const needsTransfer = !employeeOnly && item.state === "pending_approval" && item.preview?.requires_transfer_confirmation === true;
          const permissionChange = item.target?.type === "employee_permissions" && Array.isArray(item.preview?.changes);
          const validPreview = !employeeOnly || (item.preview?.timezone && Array.isArray(item.preview?.changes) && item.preview.changes.length > 0 &&
            item.preview.changes.every(row => Array.isArray(row.after)) && Array.isArray(item.preview.skipped));
          const transferReady = (confirmations[item.id] || "") === "TRANSFER" && Boolean(passwords[item.id]);
          const option = !employeeOnly && !needsTransfer && item.automatic_option?.tool === item.tool_name &&
            item.automatic_option;
          const approvalDisabled = !validPreview || (item.target?.type === "customer_communication" && !item.review_hash) ||
            Boolean(busyId) || (needsTransfer && !transferReady) || (item.review_hash && !reviewed[item.review_hash]);
          return (
            <Box key={item.id} sx={{ border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper", p: { xs: 1.5, sm: 2 } }}>
              <Typography variant="h6" fontWeight={650}>{employeeOnly
                ? t(`settings.aiAssistants.approvalActions.${item.preview?.action}`, "Booking availability")
                : titleFor(item)}</Typography>
              {item.target?.type !== "shift_assignment" && heading(item)}
              {employeeOnly ? (
                validPreview ? <AvailabilityPreview item={item} /> : (
                  <Alert severity="error">{t("settings.aiAssistants.approvals.loadError", "This preview could not be loaded.")}</Alert>
                )
              ) : item.target?.type === "shift_assignment" ? (
                <AssignmentReview items={[item]} locale={locale} heading={heading} diagnostics={diagnostics} />
              ) : item.target?.type === "customer_communication" ? (
                <Stack spacing={1} sx={{ overflowWrap: "anywhere" }}>
                  <Typography variant="subtitle2">{item.preview?.customer}</Typography>
                  {item.preview?.recipient_email && <Typography variant="body2">To {item.preview.recipient_email}</Typography>}
                  {item.preview?.subject && <Typography fontWeight={600}>{item.preview.subject}</Typography>}
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                    {item.preview?.body || item.preview?.note}
                  </Typography>
                  {item.state === "pending_approval" && item.review_hash && item.preview?.customer &&
                    ((item.tool_name === "client_email_send" && item.preview?.recipient_email &&
                      item.preview?.subject && item.preview?.body) ||
                     (item.tool_name === "client_notes_add" && item.preview?.note)) && (
                    <Button onClick={() => setReviewed(current => ({ ...current, [item.review_hash]: true }))}>
                      {item.tool_name === "client_email_send" ? "I reviewed the recipient and message" : "I reviewed the internal note"}
                    </Button>
                  )}
                  {item.result?.delivery_status === "queued" && <Alert severity="info">Email queued for delivery</Alert>}
                </Stack>
              ) : item.review_hash && ["website_page", "website_article", "website", "customer", "product", "estimate"].includes(item.target?.type) ? (
                <Stack spacing={1}>
                  {previewLines(item.preview, locale).map((line, index) => (
                    <Typography key={index} variant="body2" sx={{ overflowWrap: "anywhere" }}>{line}</Typography>
                  ))}
                  {item.state === "pending_approval" && <Button onClick={() => setReviewed(current => ({
                    ...current, [item.review_hash]: true
                  }))}>I reviewed these changes</Button>}
                </Stack>
              ) : item.review_hash || item.target?.type === "shift_run" || item.target?.type === "workforce_availability" ? (
                <WorkforceReview key={item.review_hash || item.id} item={item}
                  onReviewed={complete => setReviewed(current => ({ ...current, [item.review_hash]: complete }))} />
              ) : permissionChange ? <PermissionPreview preview={item.preview} /> : (
                <Stack component="ul" sx={{ m: 0, pl: 2 }}>
                  {previewLines(item.preview, locale).map((line, index) => (
                    <Typography component="li" variant="body2" key={index}>
                      {line}
                    </Typography>
                  ))}
                </Stack>
              )}
              {previewUrl &&
                <Button component="a" href={previewUrl}>Open in Visual Site Builder</Button>}
              {draftPages.map(page => (
                <Button key={page.page_id} component="a" href={builderPreview(page.preview_url)}>
                  Open {page.slug} in Visual Site Builder
                </Button>
              ))}
              {href && !previewUrl && !draftPages.length && <Button component="a" href={href}>Open {label(item.target.type).toLowerCase()}</Button>}
              {checkout && (
                <Button component="a" href={checkout} target="_blank" rel="noopener noreferrer">
                  {t("settings.aiAssistants.approvals.openHostedPage", "Open the Schedulaa checkout page")}
                </Button>
              )}
              {hosted && (
                <Button component="a" href={hosted} target="_blank" rel="noopener noreferrer">
                  {t("settings.aiAssistants.approvals.openResultPage", "Open the hosted page")}
                </Button>
              )}
              {itemHandoffs.map((handoff) => (
                <Button key={handoff.label} component="a" href={handoff.url} variant="outlined" sx={{ mt: 1, mr: 1 }}>
                  {`Open ${handoff.label}`}
                </Button>
              ))}
              {needsTransfer && (
                <Stack spacing={1} sx={{ mt: 1 }}>
                  <TextField
                    label={t("settings.aiAssistants.approvals.transferConfirmation", "Type TRANSFER to confirm ownership")}
                    value={confirmations[item.id] || ""}
                    onChange={(event) => setConfirmations((current) => ({ ...current, [item.id]: event.target.value }))}
                  />
                  <TextField
                    type="password"
                    label={t("settings.aiAssistants.approvals.currentPassword", "Current password")}
                    value={passwords[item.id] || ""}
                    onChange={(event) => setPasswords((current) => ({ ...current, [item.id]: event.target.value }))}
                    autoComplete="current-password"
                  />
                </Stack>
              )}
              {item.state === "pending_approval" && (
                <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
                  <Button variant="contained" disabled={approvalDisabled} onClick={() => decide(item, "approve")}>
                    {option ? "Approve once" : t("settings.aiAssistants.approvals.approve", "Approve")}
                  </Button>
                  {option && <Button variant="outlined" disabled={approvalDisabled} onClick={() => setGrant(item)}>
                    Always allow this assistant to perform this action
                  </Button>}
                  <Button variant="outlined" disabled={Boolean(busyId)} onClick={() => decide(item, "reject")}>
                    {t("settings.aiAssistants.approvals.reject", "Reject")}
                  </Button>
                </Stack>
              )}
              {item.state === "failed" && item.error_code && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {decisionError(item.error_code, t)}
                </Alert>
              )}
              {item.state === "expired" && <Alert severity="info">{decisionError("approval_expired", t)}</Alert>}
              {item.state === "ambiguous" && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  {t("settings.aiAssistants.approvals.ambiguous", "Schedulaa could not confirm whether that action finished.")}
                </Alert>
              )}
              {item.target?.type !== "shift_assignment" && diagnostics(item)}
              {item.state === "rejected" && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  {t("settings.aiAssistants.declined", "You declined this request. Nothing changed.")}
                </Alert>
              )}
            </Box>
          );
        })}
        {!loading && !operationId && (offset > 0 || hasMore) && <Stack direction="row" spacing={1}>
          <Button disabled={!offset || Boolean(busyId)} onClick={() => setOffset(offset - 50)}>Previous requests</Button>
          <Button disabled={!hasMore || Boolean(busyId)} onClick={() => setOffset(offset + 50)}>More requests</Button>
        </Stack>}
      </Stack>
    </Container>
  );
}
