import { DateTime } from "luxon";

export const AVAILABILITY_BATCH_SIZE = 700;
export const MAX_SUGGEST_RANGE_WEEKS = 52;

export function rangeSpanDays(startDate, endDate) {
  const start = DateTime.fromISO(startDate || "");
  const end = DateTime.fromISO(endDate || "");
  if (!start.isValid || !end.isValid) return null;
  return Math.floor(end.startOf("day").diff(start.startOf("day"), "days").days) + 1;
}

export function endDateForWeeks(startDate, weeks) {
  const start = DateTime.fromISO(startDate || "");
  if (!start.isValid || !Number.isInteger(weeks) || weeks < 1 || weeks > MAX_SUGGEST_RANGE_WEEKS) return null;
  return start.plus({ weeks }).minus({ days: 1 }).toISODate();
}

export function availabilityIndex(rules, exceptions, range) {
  const submitted = new Set();
  const recorded = new Set();
  const weekdays = new Set();
  for (const rule of rules) {
    const id = Number(rule.recruiter_id);
    recorded.add(id);
    weekdays.add(id + ":" + rule.day_of_week);
    if (rule.status === "active") submitted.add(id);
  }
  for (const exception of exceptions) {
    const id = Number(exception.recruiter_id);
    recorded.add(id);
    if (exception.exception_type === "available_window" &&
        exception.date >= range.start_date && exception.date <= range.end_date) {
      submitted.add(id);
    }
  }
  return { submitted, recorded, weekdays };
}

export function plannerSelection(employees, selection, onlyWithAvailability, availability) {
  const ids = employees.map(e => Number(e.id));
  const selected = selection === null ? ids : ids.filter(id => selection.includes(id));
  const eligible = onlyWithAvailability
    ? selected.filter(id => availability?.submitted.has(id))
    : selected;
  return { selected, eligible, excluded: selected.length - eligible.length };
}

export function availabilityPlan(selected, availability, { missingOnly, days, start, end, timezone }) {
  if (!availability || !days.length || !start || !end || end <= start || !timezone) return [];
  const targets = selected.filter(id => !missingOnly || !availability.recorded.has(id));
  return targets.flatMap(id => days.filter(day => !availability.weekdays.has(id + ":" + day))
    .map(day => ({
      recruiter_id: id, day_of_week: day, start_time: start, end_time: end,
      timezone, location_id: null, status: "active",
    })));
}

// Keep each employee's entire week in one transaction. A later batch must
// never mistake rules created by this confirmation for pre-existing records.
export function availabilityBatches({ ids, days, start, end, timezone, missingOnly, plan }) {
  const approved = new Map(ids.map(id => [id, []]));
  for (const rule of plan) approved.get(rule.recruiter_id).push(rule.day_of_week);
  const perBatch = Math.floor(AVAILABILITY_BATCH_SIZE / days.length);
  const batches = [];
  for (let index = 0; index < ids.length; index += perBatch) {
    const recruiter_ids = ids.slice(index, index + perBatch);
    batches.push({
      recruiter_ids, days_of_week: days, start_time: start, end_time: end,
      timezone, missing_only: missingOnly,
      reviewed_days: Object.fromEntries(recruiter_ids.map(id => [id, approved.get(id)])),
    });
  }
  return batches;
}

export async function saveAvailabilityBatches(batches, submit, progress) {
  const affected = new Set();
  const result = { created: 0, existing: 0, conflicts: 0, rejected: 0, confirmed: 0, skipped: [] };
  for (const batch of batches) {
    const expected = batch.recruiter_ids.length * batch.days_of_week.length;
    try {
      const { data } = await submit(batch);
      const counts = [data.created, data.existing_skipped, data.conflicts, data.rejected];
      if (!counts.every(n => Number.isInteger(n) && n >= 0) || data.requested !== expected ||
          counts.reduce((sum, n) => sum + n, 0) !== expected ||
          data.skipped.length !== expected - data.created || !Array.isArray(data.affected_employee_ids)) {
        throw new Error("Incomplete availability response");
      }
      result.created += data.created;
      result.existing += data.existing_skipped;
      result.conflicts += data.conflicts;
      result.rejected += data.rejected;
      result.skipped.push(...data.skipped);
      data.affected_employee_ids.forEach(id => affected.add(id));
      result.confirmed += expected;
      progress(result.confirmed);
    } catch (error) {
      result.stopped = true;
      result.failureStatus = error.response?.status;
      break;
    }
  }
  return { ...result, affected: affected.size };
}

const reasons = {
  not_available: "No availability covers the requested hours. Review working times or adjust coverage.",
  blocked_by_exception: "An availability exception blocks this time. Review the affected dates.",
  blocked_by_leave: "Approved leave overlaps the shift. Choose another employee or date.",
  pending_leave_blocked: "Pending leave blocks the shift under your leave policy.",
  approved_leave_warning: "Approved leave overlaps a proposed shift. Review before applying.",
  pending_leave_warning: "Pending leave overlaps a proposed shift. Review before applying.",
  leave_warning: "A leave record needs review.",
  existing_overlap: "An existing or proposed shift overlaps this time. Review the schedule.",
  max_hours_exceeded: "The shift would exceed the weekly hours limit. Review coverage or staffing.",
  no_candidate: "No candidate matched the requested coverage. Review the team and hours.",
};

export function explainWarnings(warnings, requestedIds, availability) {
  const grouped = new Map();
  for (const warning of warnings) {
    if (String(warning.message || "").toLowerCase().includes("max_suggestions reached")) continue;
    const reason = warning.reason || "other";
    const key = Object.prototype.hasOwnProperty.call(reasons, reason) ? reason : "other";
    if (!grouped.has(key)) grouped.set(key, new Set());
    // One slot can have both a per-employee leave warning and a final rejection.
    const slot = [warning.coverage_id, warning.date, warning.start_time, warning.end_time, warning.slot_index].join(":");
    grouped.get(key).add(slot);
  }
  return Array.from(grouped, ([reason, slots]) => {
    let explanation = reasons[reason] || "A scheduling constraint prevented a match. Review availability and coverage.";
    if (reason === "not_available" && availability && requestedIds.length &&
        requestedIds.every(id => !availability.submitted.has(id))) {
      explanation = `${requestedIds.length} selected ${requestedIds.length === 1 ? "employee has" : "employees have"} no active availability rule or available exception in this period. Set team availability or review the dates.`;
    }
    return `${slots.size} coverage ${slots.size === 1 ? "seat" : "seats"} · ${explanation}`;
  });
}

export function canApplySuggestion(suggestion) {
  // New previews omit status. Saved runs include their current status.
  return Boolean(suggestion.suggestion_id && (!suggestion.status || suggestion.status === "suggested"));
}
