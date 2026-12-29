import { DateTime } from "luxon";
import { bookingLocalDateTime, slotOccurrenceLabel } from "../../../utils/bookingSlots";

// API date/time columns are UTC; use returned offset-bearing instants when present.
export function managerAppointmentTimes(booking) {
  const zone = booking.appointment_timezone || booking.timezone || booking.recruiter?.timezone || "UTC";
  const utcDate = booking.date_utc || booking.date;
  const start = booking.start_iso_local
    ? DateTime.fromISO(booking.start_iso_local, { setZone: true })
    : DateTime.fromISO(`${utcDate}T${booking.start_time_utc || booking.start_time}`, { zone: "UTC" });
  let end = booking.end_iso_local
    ? DateTime.fromISO(booking.end_iso_local, { setZone: true })
    : DateTime.fromISO(`${utcDate}T${booking.end_time_utc || booking.end_time}`, { zone: "UTC" });
  if (!booking.end_iso_local && end <= start) end = end.plus({ days: 1 });
  return {
    zone,
    start: bookingLocalDateTime(start.toUTC().toISO(), zone),
    end: bookingLocalDateTime(end.toUTC().toISO(), zone),
  };
}

export function managerWallTimeChoices(date, time, zone) {
  const requested = `${date}T${time}`;
  // A browser with older ICU data may still offer a second Vancouver
  // occurrence. Use the same bundled timezone source as the booking calendar.
  const parsed = bookingLocalDateTime(requested, zone);
  if (!parsed.isValid || parsed.toFormat("yyyy-MM-dd'T'HH:mm") !== requested) return [];
  if (!slotOccurrenceLabel(parsed.toUTC().toISO(), zone)) return [parsed];
  return parsed.getPossibleOffsets().sort((a, b) => a.toMillis() - b.toMillis());
}

export function managerEndTimeChoices(date, startTime, endTime, zone, startChoice) {
  if (endTime > startTime) return managerWallTimeChoices(date, endTime, zone);
  const sameDay = managerWallTimeChoices(date, endTime, zone)
    .filter(end => startChoice && end.toMillis() > startChoice.toMillis());
  if (sameDay.length) return sameDay;
  const nextDay = DateTime.fromISO(date, { zone }).plus({ days: 1 }).toISODate();
  return managerWallTimeChoices(nextDay, endTime, zone);
}
