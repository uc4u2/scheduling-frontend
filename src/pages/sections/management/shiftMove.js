import { DateTime } from "luxon";
import { differenceInCalendarDays, parseISO } from "date-fns";

const localFormat = "yyyy-MM-dd'T'HH:mm";
const canEdit = new Set(["assigned", "accepted", "pending", "scheduled"]);

// The update endpoint does not detach availability or rewrite break plans.
// Keep those shifts on the regular editor path, along with attendance and leave.
export function canMoveShift(shift) {
  const plan = shift?.break_policy;
  const start = DateTime.fromISO(shift?.clock_in || "", { zone: "utc" }).setZone(shift?.timezone);
  const end = DateTime.fromISO(shift?.clock_out || "", { zone: "utc" }).setZone(shift?.timezone);
  return Boolean(shift && canEdit.has(shift.status) && shift.timezone && shift.clock_in && shift.clock_out &&
    start.isValid && end.isValid && start.toISODate() === end.toISODate() && start < end &&
    !shift.is_locked && !shift.approved_at && !shift.approved_by_id && !shift.on_leave && !shift.leave_id &&
    !shift.availability_id && !shift.break_start && !shift.break_end && !shift.break_auto_enforced &&
    !plan?.generated_slot && !plan?.scheduled_clock_in && !plan?.scheduled_clock_out &&
    shift.clock_source !== "clock" && !shift.has_actual_punch && !shift.payroll_ready && !shift.timeOff);
}

function localInstant(value, zone) {
  const local = DateTime.fromISO(value, { zone });
  if (!local.isValid || local.toFormat(localFormat) !== value || local.getPossibleOffsets().length !== 1) {
    return null;
  }
  return local;
}

export function proposedShift(event, { date, delta = 0, edge = "move", employee }) {
  const zone = event.extendedProps.timezone;
  const start = localInstant(event.start, zone);
  const end = localInstant(event.end, zone);
  if (!start || !end || !Number.isInteger(delta) || start.toISODate() !== end.toISODate()) return null;
  const days = date ? differenceInCalendarDays(parseISO(date), parseISO(event.start.slice(0, 10))) : 0;
  const move = time => time.plus({ days, minutes: delta }).toFormat(localFormat);
  if (!Number.isInteger(days)) return null;
  const nextStart = edge === "end" ? event.start : move(start);
  const nextEnd = edge === "start" ? event.end : move(end);
  const targetZone = employee?.timezone || zone;
  const from = localInstant(nextStart, targetZone);
  const to = localInstant(nextEnd, targetZone);
  if (from?.toISODate() !== to?.toISODate() || (delta && from?.toISODate() !== start.toISODate())) return null;
  if (!from || !to || to <= from || (edge === "move" && to - from !== end - start)) return null;
  if (delta && !employee && (from.offset !== start.offset || to.offset !== end.offset)) return null;
  // Reject clock changes that would shift either wall time across a DST gap.
  if (days && (nextStart.slice(11) !== event.start.slice(11) || nextEnd.slice(11) !== event.end.slice(11))) return null;
  return { start: nextStart, end: nextEnd, employee };
}

export function shiftUpdatePayload({ start, end, employee }, original) {
  return {
    date: start.slice(0, 10), clock_in: start, clock_out: end,
    expected_updated_at: original.updated_at, expected_recruiter_id: original.recruiter_id,
    schedule_change: true, target_timezone: employee?.timezone || original.timezone,
    ...(employee && { recruiter_id: employee.id, confirm_reassignment: true }),
  };
}
