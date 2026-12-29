import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { tenantAssistant } from "../../utils/api";

const scalar = (value) => value !== null && value !== undefined && typeof value !== "object";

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

function duration(minutes, locale) {
  const format = (value, unit) => new Intl.NumberFormat(locale, {
    style: "unit", unit, unitDisplay: "short",
  }).format(value);
  const hours = Math.floor(minutes / 60);
  return [hours && format(hours, "hour"), (!hours || minutes % 60) && format(minutes % 60, "minute")]
    .filter(Boolean).join(" ");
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
              {intervalLabel(before)} · {t(`settings.aiAssistants.approvalReasons.${reason}`, reason)}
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
    value, t(`permissions.${source}`, source), t(enabled ? "permissions.allow" : "permissions.off", enabled ? "Allow" : "Off"),
  ].join(" · ");
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      <Typography variant="subtitle2">{preview.employee}</Typography>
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

const previewLines = (preview) => {
  if (!preview || typeof preview !== "object") return [];
  const lines = [];
  Object.entries(preview).forEach(([key, value]) => {
    if (key === "action" || key === "requires_transfer_confirmation") return;
    const label = key.replace(/_/g, " ");
    if (scalar(value)) {
      lines.push(`${label}: ${value}`);
      return;
    }
    if (Array.isArray(value) && value.every(scalar)) {
      lines.push(`${label}: ${value.join(", ")}`);
      return;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.entries(value).forEach(([child, childValue]) => {
        if (scalar(childValue)) lines.push(`${label} ${child.replace(/_/g, " ")}: ${childValue}`);
      });
    }
  });
  return lines;
};

const reviewPageSize = 20;

function WorkforceReview({ item, onReviewed }) {
  const [seen, setSeen] = useState([0]);
  const [page, setPage] = useState(0);
  const { shifts, employees, dates, preserved, pending_leave_warnings: warnings, ...summary } = item.preview || {};
  const rows = shifts || employees || [];
  const expected = shifts ? summary.count : dates ? summary.total : summary.new_rules;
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
      <Typography variant="subtitle1">{summary.action} · {expected} {summary.new_rules ? "rules" : "shifts"}</Typography>
      <Typography variant="body2">Review every page before approving. Times are local to each employee.</Typography>
      {previewLines(summary).map(line => <Typography key={line} variant="body2">{line}</Typography>)}
      {dates && <Box component="details" open>
        <summary>Dates for each employee ({dates.length})</summary>
        <Typography variant="body2">{dates.join(" · ")}</Typography>
      </Box>}
      {warnings?.length > 0 && <Alert severity="warning">Pending leave · {warnings.join(" · ")}</Alert>}
      {preserved?.length > 0 && <Typography variant="body2">Preserved · {preserved.join(", ")}</Typography>}
      <Box component="ol" start={start + 1} sx={{ pl: 3, my: 0 }}>
        {rows.slice(start, start + reviewPageSize).map((entry, index) => (
          <Typography component="li" key={start + index} variant="body2" sx={{ py: 0.5 }}>{entry}</Typography>
        ))}
      </Box>
      {totalPages > 1 && <Stack direction="row" useFlexGap flexWrap="wrap" gap={1} alignItems="center">
        <Button disabled={!page} onClick={() => move(page - 1)}>Previous</Button>
        <Typography variant="body2" aria-live="polite">Page {page + 1} of {totalPages} · {seen.length} viewed</Typography>
        <Button disabled={page + 1 === totalPages} onClick={() => move(page + 1)}>Next</Button>
      </Stack>}
      {totalPages === 1 && <Button onClick={() => onReviewed(true)}>I reviewed these changes</Button>}
    </Stack>
  );
}

const recordHref = (item) => {
  const type = item?.target?.type;
  const id = item?.target?.id;
  if (!type) return null;
  if (type === "customer" && id) return `/manager/clients/${id}`;
  if (type === "booking" || type === "booking_payment") return "/manager/payments";
  if (type === "invoice" || type === "estimate" || type === "tax_profile") return "/manager/finance-invoices";
  if (type === "service" || type === "package") return "/manager/service-management";
  if (type === "website_page" || type === "website" || type === "media" || type === "domain") return "/manager/website";
  if (type === "employee") {
    return item.tool_name === "employees_invite" ? "/manager/add-recruiter" : `/manager/employee-profiles${id ? `?employee_id=${encodeURIComponent(id)}` : ""}`;
  }
  if (type === "employee_permissions") return `/manager/employee-profiles${id ? `?employee_id=${encodeURIComponent(id)}` : ""}`;
  if (type === "company_profile") return "/manager/dashboard?view=settings";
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

const handoffs = (preview) => Object.entries(preview?.handoffs || (preview?.handoff ? { manager_setup: preview.handoff } : {}))
  .map(([label, url]) => ({ label: label.replace(/_/g, " "), url: managerHref(url) }))
  .filter((item) => item.url);

function decisionError(code, t) {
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
  const { t } = useTranslation();
  const operationId = new URLSearchParams(window.location.search).get("operation");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [confirmations, setConfirmations] = useState({});
  const [passwords, setPasswords] = useState({});
  const [reviewed, setReviewed] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const payload = operationId
        ? { items: [await tenantAssistant.operation(operationId)] }
        : await tenantAssistant.operations();
      setUnavailable(false);
      setItems((payload.items || []).filter(item =>
        employeeTools.has(item.tool_name) === employeeOnly && (!operationId || item.id === operationId)
      ));
    } catch (error) {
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
      setLoading(false);
    }
  }, [t, employeeOnly, operationId]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (item, decision) => {
    const operationId = item.id;
    setBusyId(operationId);
    setMessage(null);
    const payload = { decision };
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
      setItems((current) => current.map((row) => (row.id === operationId ? updated : row)));
      if (updated.state === "succeeded" && !employeeOnly) {
        setMessage({ severity: "success", text: t("settings.aiAssistants.approvals.done", "Schedulaa finished that action.") });
      }
    } catch (error) {
      setMessage({
        severity: "error",
        text: decisionError(error?.response?.data?.error, t),
      });
    } finally {
      setPasswords((current) => ({ ...current, [operationId]: "" }));
      setConfirmations((current) => ({ ...current, [operationId]: "" }));
      setBusyId("");
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h5">{t("settings.aiAssistants.approvals.title", "Assistant approvals")}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t(
            "settings.aiAssistants.approvals.intro",
            "These actions were prepared by a connected assistant. Approving uses your Schedulaa sign-in. The assistant cannot approve them for you."
          )}
        </Typography>
        <Button component="a" href={employeeOnly ? "/employee/ai-assistant" : "/manager/settings?tab=ai-assistants"} variant="text">
          {t("settings.aiAssistants.approvals.back", "Back to AI assistants")}
        </Button>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button disabled={loading || Boolean(busyId)} onClick={load}>
            {t("settings.aiAssistants.refreshStatus", "Refresh status")}
          </Button>
          {operationId && <Button component="a" href={employeeOnly ? "/employee/ai-assistant-approvals" : "/manager/ai-assistant-approvals"}>
            {t("settings.aiAssistants.allRequests", "All requests")}
          </Button>}
        </Stack>
        {loading && <Typography variant="body2">{t("common.loading", "Loading...")}</Typography>}
        {unavailable && (
          <Alert severity="info">
            {t("settings.aiAssistants.approvals.unavailable", "Assistant approvals are not available for this account.")}
          </Alert>
        )}
        {message && <Alert severity={message.severity}>{message.text}</Alert>}
        {!loading && !unavailable && items.length === 0 && (
          <Alert severity="info">{operationId
            ? t("settings.aiAssistants.unknownRequest", "This request is unavailable for this account.")
            : t("settings.aiAssistants.approvals.empty", "Nothing is waiting for approval.")}</Alert>
        )}
        {items.map((item) => {
          const href = employeeOnly ? null : recordHref(item);
          const checkout = !employeeOnly && httpsUrl(item.result?.checkout_url);
          const hosted = !employeeOnly && httpsUrl(item.result?.url);
          const itemHandoffs = employeeOnly ? [] : handoffs(item.preview);
          const needsTransfer = !employeeOnly && item.state === "pending_approval" && item.preview?.requires_transfer_confirmation === true;
          const permissionChange = item.target?.type === "employee_permissions" && Array.isArray(item.preview?.changes);
          const validPreview = !employeeOnly || (item.preview?.timezone && Array.isArray(item.preview?.changes) && item.preview.changes.length > 0 &&
            item.preview.changes.every(row => Array.isArray(row.after)) && Array.isArray(item.preview.skipped));
          const transferReady = (confirmations[item.id] || "") === "TRANSFER" && Boolean(passwords[item.id]);
          return (
            <Box key={item.id} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 2 }}>
              <Typography variant="subtitle1">{employeeOnly
                ? t(`settings.aiAssistants.approvalActions.${item.preview?.action}`, "Booking availability")
                : item.preview?.action || item.tool_name}</Typography>
              {item.state !== "rejected" && (
                <Typography variant="body2">
                  {t("settings.aiAssistants.approvals.state", "Status")} · {t(`settings.aiAssistants.states.${item.state}`, item.state)}
                </Typography>
              )}
              {employeeOnly ? (
                validPreview ? <AvailabilityPreview item={item} /> : (
                  <Alert severity="error">{t("settings.aiAssistants.approvals.loadError", "This preview could not be loaded.")}</Alert>
                )
              ) : item.review_hash ? (
                <WorkforceReview key={item.review_hash} item={item}
                  onReviewed={complete => setReviewed(current => ({ ...current, [item.review_hash]: complete }))} />
              ) : permissionChange ? <PermissionPreview preview={item.preview} /> : (
                <Stack component="ul" sx={{ m: 0, pl: 2 }}>
                  {previewLines(item.preview).map((line) => (
                    <Typography component="li" variant="body2" key={line}>
                      {line}
                    </Typography>
                  ))}
                </Stack>
              )}
              {!employeeOnly && item.target?.type && (
                <Typography variant="body2">
                  {href ? (
                    <a href={href}>
                      {item.target.type} #{item.target.id}
                    </a>
                  ) : (
                    `${item.target.type} #${item.target.id}`
                  )}
                </Typography>
              )}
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
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <Button variant="contained" disabled={!validPreview || busyId === item.id || (needsTransfer && !transferReady) || (item.review_hash && !reviewed[item.review_hash])} onClick={() => decide(item, "approve")}>
                    {t("settings.aiAssistants.approvals.approve", "Approve")}
                  </Button>
                  <Button variant="outlined" disabled={busyId === item.id} onClick={() => decide(item, "reject")}>
                    {t("settings.aiAssistants.approvals.reject", "Reject")}
                  </Button>
                </Stack>
              )}
              {item.state === "failed" && item.error_code && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {item.error_code === "stale_availability" ? decisionError(item.error_code, t) : item.error_code}
                </Alert>
              )}
              {item.state === "expired" && <Alert severity="info">{decisionError("approval_expired", t)}</Alert>}
              {item.state === "ambiguous" && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  {t("settings.aiAssistants.approvals.ambiguous", "Schedulaa could not confirm whether that action finished.")}
                </Alert>
              )}
              {item.state === "rejected" && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  {t("settings.aiAssistants.declined", "You declined this request. Nothing changed.")}
                </Alert>
              )}
            </Box>
          );
        })}
      </Stack>
    </Container>
  );
}
