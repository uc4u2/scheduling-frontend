export const cleanText = value => String(value ?? "")
  .replace(/\s*·\s*#\d+/g, "").replace(/\s*\(#\d+\)/g, "").replace(/#(?:null|undefined|\d+)\b/gi, "")
  .replace(/\b(?:null|undefined)\b/gi, "").trim();

const names = {
  shift_assignment: "Shift assignment", shift_run: "Smart Shift", scheduled_shift: "Shift",
  employee_permissions: "Employee permissions", employee_availability: "Booking availability",
  workforce_availability: "Working hours", time_entry: "Time entry", company_profile: "Business settings",
  employee: "Employee profile", booking: "Booking", booking_payment: "Booking payment",
  website_page: "Website page", featureStory: "Feature", richText: "Text", primaryCta: "Main button", customer: "Customer", leave: "Leave request",
  estimate: "Estimate", invoice: "Invoice", attendance_review: "Attendance", shift_swap: "Shift swap",
  current: "Current", before: "Current", after: "After approval", proposed: "Proposed",
  date: "Date", start_date: "From", end_date: "Through", start_time: "Starts", end_time: "Ends",
  local_time: "Local time", time: "Working hours", employee_count: "Employees", days: "Days",
  new_rules: "New working hours", amount: "Amount", total: "Total", service_refund_cents: "Service refund",
  can_manage_shifts: "Manage team schedules", can_manage_payroll: "Manage payroll",
  can_manage_onboarding: "Manage HR", can_manage_onboarding_limited: "Limited HR access",
  can_collect_payments_self: "Collect personal payments", can_manage_team_checkout: "Team checkout",
  can_use_employee_ai: "Employee AI", allow_view_clients: "View clients",
  allow_cancel_bookings: "Cancel appointments", allow_mark_no_show: "Mark no-shows",
  allow_public_booking: "Allow public booking", gaps: "Coverage gaps",
  employee_names: "Employees", pending_leave_warnings: "Pending leave", reason: "Reason",
  effect: "What happens", status: "Status", decision: "Decision", target_name: "New owner",
  approved: "Approve", rejected: "Reject", recruiter: "Employee", manager: "Manager",
};

export function label(key) {
  if (names[key]) return names[key];
  const text = cleanText(key).replace(/_/g, " ").replace(/\s+/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function dateText(value, locale) {
  const local = /^\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?)?$/.test(value);
  const date = new Date(local ? value.replace(" ", "T") + "Z" : value);
  if (!Number.isFinite(date.valueOf())) return cleanText(value);
  return date.toLocaleString(locale, {
    dateStyle: "medium", ...(String(value).length > 10 ? { timeStyle: "short" } : {}),
    ...(local ? { timeZone: "UTC" } : {}),
  });
}

export function timeText(value, locale) {
  if (!/^\d\d:\d\d$/.test(value)) return cleanText(value);
  return new Date("2000-01-01T" + value + ":00Z").toLocaleTimeString(locale, {
    hour: "numeric", minute: "2-digit", timeZone: "UTC",
  });
}

export function hours(minutes, locale) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const unit = (number, key) => new Intl.NumberFormat(locale, { style: "unit", unit: key, unitDisplay: "short" }).format(number);
  return [h && unit(h, "hour"), (m || !h) && unit(m, "minute")].filter(Boolean).join(" ");
}

export function titleFor(item) {
  const preview = item.preview || {};
  if (item.target?.type === "shift_assignment") return preview.action === "Assign recurring shifts" ? "Recurring shifts" : "Shift assignments";
  if (item.tool_name === "leave_review") return preview.decision === "approved" ? "Approve leave" : "Decline leave";
  if (item.tool_name === "shift_swap_review") return preview.decision === "approved" ? "Approve shift swap" : "Decline shift swap";
  if (preview.action && !/^[a-z0-9_]+$/i.test(preview.action)) return cleanText(preview.action);
  const [subject, ...action] = (item.tool_name || "").split("_");
  return action.length ? label(action.join("_")) + " · " + label(subject) : label(item.target?.type || "Request");
}

// Show the exact copy and destinations a manager is authorizing, including
// punctuation and literal words that general-purpose summaries abbreviate.
function websiteDraftLines(preview) {
  const lines = [preview.effect, preview.theme].filter(Boolean);
  function append(value, name) {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => append(entry, name + " " + (index + 1)));
    } else if (value && typeof value === "object") {
      Object.entries(value).forEach(([key, child]) => {
        const field = label(key);
        append(child, name ? name + " · " + field : field);
      });
    } else if (value != null && value !== "") {
      lines.push(name + " · " + value);
    }
  }
  if (preview.settings) append(preview.settings, "");
  if (preview.booking_destination) lines.push("Booking · " + preview.booking_destination);
  preview.pages.forEach(page => {
    lines.push(page.action + " · " + page.title + " · /" + page.slug);
    const { title, action, slug, ...changes } = page;
    append(changes, "");
  });
  return lines;
}

const hidden = /(^|_)(id|ids|uuid|hash|revision|fingerprint|version|token|secret|password|key|ref|json|url|path|utc|handoff|handoffs|run_id|internal|correlation|signature|digest|metadata|requires_transfer_confirmation|action|target_version|updated_at)$/i;

export function previewLines(preview, locale) {
  if (preview?.action === "Prepare private website drafts" && Array.isArray(preview.pages)) {
    return websiteDraftLines(preview);
  }
  const lines = [];
  function visit(value, key, prefix) {
    if (value == null || value === "" || hidden.test(key)) return;
    const field = label(key);
    if (Array.isArray(value)) {
      value.forEach((child, index) => visit(child, "", [prefix, field, value.length > 1 ? index + 1 : ""].filter(Boolean).join(" · ")));
      return;
    }
    if (typeof value === "object") {
      Object.entries(value).forEach(([name, child]) => visit(child, name, [prefix, field].filter(Boolean).join(" · ")));
      return;
    }
    let text = /^#[0-9a-f]{6}$/i.test(value) ? value : cleanText(value);
    if (!text || /^[a-f0-9]{32,}$/i.test(text) || /^ta_op_/.test(text)) return;
    if (typeof value === "boolean") text = value ? "Yes" : "No";
    else if (/^\d{4}-\d\d-\d\d/.test(text)) text = dateText(text, locale);
    else if (key === "" && prefix.startsWith("Shifts")) {
      text = text.replace(/\d{4}-\d{2}-\d{2}/g, day => dateText(day, locale))
        .replace(/\d{2}:\d{2}(?::\d{2})?/g, time => timeText(time.slice(0, 5), locale));
    }
    else if (/^\d\d:\d\d$/.test(text)) text = timeText(text, locale);
    else if (key.endsWith("_cents") && Number.isFinite(Number(value))) {
      text = (Number(value) / 100).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else if (["role", "current_role", "decision", "status"].includes(key)) text = label(text);
    else if (/^[a-z]+(_[a-z]+)+$/i.test(text)) text = label(text);
    const heading = [prefix, field].filter(Boolean).join(" · ");
    lines.push(key === "effect" ? text : [heading, text].filter(Boolean).join(" · "));
  }
  visit(preview, "", "");
  return lines;
}
