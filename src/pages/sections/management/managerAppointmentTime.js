import { DateTime } from "luxon";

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
  return { zone, start: start.setZone(zone), end: end.setZone(zone) };
}

export function managerWallTimeChoices(date, time, zone) {
  const requested = `${date}T${time}`;
  const parsed = DateTime.fromISO(requested, { zone });
  if (!parsed.isValid || parsed.toFormat("yyyy-MM-dd'T'HH:mm") !== requested) return [];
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
