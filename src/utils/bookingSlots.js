import { DateTime, FixedOffsetZone } from "luxon";
import moment from "moment-timezone";

export const resolveSeatsLeft = (slot) => {
  if (!slot) return null;
  if (Number.isFinite(slot.seats_left)) return slot.seats_left;
  const capacity = Number(slot.capacity);
  const bookedCount = Number(slot.booked_count);
  if (!Number.isNaN(capacity) && !Number.isNaN(bookedCount)) {
    return Math.max(capacity - bookedCount, 0);
  }
  return null;
};

export const slotIsAvailable = (slot) => {
  if (!slot) return false;
  if (slot.type && slot.type !== "available") return false;
  if (slot.status === "unavailable") return false;
  if (slot.origin === "shift") return false;
  if (slot.mode === "group") {
    const seatsLeft = resolveSeatsLeft(slot);
    return seatsLeft === null ? !slot.booked : seatsLeft > 0;
  }
  return !slot.booked;
};

export const slotSeatsLabel = (slot) => {
  if (!slot || slot.mode !== "group") return "";
  const seatsLeft = resolveSeatsLeft(slot);
  return Number.isFinite(seatsLeft) ? ` • ${seatsLeft} left` : "";
};

export const slotIsFullGroup = (slot) => {
  if (!slot || slot.mode !== "group") return false;
  const seatsLeft = resolveSeatsLeft(slot);
  return Number.isFinite(seatsLeft) && seatsLeft <= 0;
};

export const slotSelectionKey = (slot) =>
  slot.start_utc || [slot.date, slot.start_time, slot.availability_id].join("|");

// Booking display uses the bundled IANA rules because browser ICU may lag
// provider timezone changes. Preserve the original UTC instant.
export const bookingLocalDateTime = (value, zone) => {
  const rules = zone && moment.tz.zone(zone);
  if (!rules) return DateTime.fromISO(value, { zone });
  const instant = moment.tz(value, zone);
  if (!instant.isValid()) return DateTime.invalid("invalid booking time");
  const millis = instant.valueOf();
  const offset = -rules.utcOffset(millis);
  const native = DateTime.fromMillis(millis, { zone });
  return native.isValid && native.offset === offset
    ? native
    : DateTime.fromMillis(millis, { zone: FixedOffsetZone.instance(offset) });
};

// Only ambiguous wall times need an offset label.
export const slotOccurrenceLabel = (startUtc, zone) => {
  if (!startUtc || !zone) return "";
  const local = bookingLocalDateTime(startUtc, zone);
  const rules = moment.tz.zone(zone);
  if (!local.isValid || !rules) return "";
  const instant = local.toMillis();
  const wall = instant + local.offset * 60000;
  const offsets = new Set([rules.utcOffset(instant - 86400000), rules.utcOffset(instant + 86400000)]);
  const occurrences = [...offsets].filter(offset => rules.utcOffset(wall + offset * 60000) === offset);
  return occurrences.length > 1 ? ` (UTC${local.toFormat("ZZ")})` : "";
};

export const buildClientBookingKey = (serviceId, recruiterId, date, startTime, startUtc) =>
  startUtc
    ? [serviceId, recruiterId, startUtc].join("|")
    : [serviceId, recruiterId, date, startTime].join("|");

export const clientBookedSlot = (bookingSet, serviceId, recruiterId, date, startTime, startUtc) => {
  if (!bookingSet || !bookingSet.size) return false;
  return bookingSet.has(buildClientBookingKey(serviceId, recruiterId, date, startTime, startUtc)) ||
    bookingSet.has(buildClientBookingKey(serviceId, recruiterId, date, startTime));
};
