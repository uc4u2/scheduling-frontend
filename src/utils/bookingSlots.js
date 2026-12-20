import { DateTime } from "luxon";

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

// Only ambiguous wall times need an offset label. The UTC instant always remains
// the selected value, independent of the browser timezone.
export const slotOccurrenceLabel = (startUtc, zone) => {
  if (!startUtc || !zone) return "";
  const local = DateTime.fromISO(startUtc, { setZone: true }).setZone(zone);
  return local.isValid && local.getPossibleOffsets().length > 1
    ? ` (UTC${local.toFormat("ZZ")})`
    : "";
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
