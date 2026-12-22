// ──────────────────────────────────────────────────────────────
//  src/utils/datetime.js
//  Common date / time helpers (no React code here)
// ──────────────────────────────────────────────────────────────
import { DateTime } from "luxon";
import { bookingLocalDateTime } from "./bookingSlots";

/**
 * Build a full ISO‑8601 string (with offset) from
 *   • YYYY‑MM‑DD      date
 *   • HH:MM           time
 *   • IANA zone name  tz  (e.g. "America/Toronto")
 *
 * Example:
 *   isoFromParts("2025-07-16", "09:30", "Europe/Paris")
 *   → "2025-07-16T09:30:00.000+02:00"
 */
export const isoFromParts = (date, time, tz) =>
  bookingLocalDateTime(`${date}T${time}`, tz).toISO();

/**
 * Simple left‑pad utility for double‑digit parts.
 */
export const pad = (n) => String(n).padStart(2, "0");

/**
 * Format a native Date → "YYYY-MM-DD"  (local zone)
 */
export const formatDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Format a native Date → "HH:MM"  (local zone)
 */
export const formatTime = (d) =>
  `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * Format an ISO string into the specified timezone.
 * Falls back to the browser locale string if Luxon fails.
 */
export const formatDateTimeInTz = (isoString, tz, opts = DateTime.DATETIME_MED_WITH_SECONDS) => {
  if (!isoString) return "";
  try {
    const normalized = String(isoString).trim().replace(" ", "T");
    const hasExplicitZone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized);
    const parsed = hasExplicitZone
      ? DateTime.fromISO(normalized, { setZone: true })
      : DateTime.fromISO(normalized, { zone: "utc" });
    const zoned = parsed.setZone(tz || "local");
    if (!zoned.isValid) {
      return new Date(isoString).toLocaleString();
    }
    return zoned.toLocaleString(opts);
  } catch {
    return new Date(isoString).toLocaleString();
  }
};

export const formatLocalDateTimeInTz = (
  localDateTimeString,
  tz,
  opts = DateTime.DATETIME_MED
) => {
  if (!localDateTimeString) return "";
  try {
    const normalized = String(localDateTimeString).trim().replace(" ", "T");
    const parsed = DateTime.fromISO(normalized, { zone: tz || "UTC" });
    if (!parsed.isValid) {
      return String(localDateTimeString);
    }
    return parsed.toLocaleString(opts);
  } catch {
    return String(localDateTimeString);
  }
};

export const formatLocalDateAndTimeInTz = (
  dateValue,
  timeValue,
  tz,
  opts = DateTime.DATETIME_MED
) => {
  if (!dateValue || !timeValue) return "";
  try {
    const normalizedDate = String(dateValue).trim().slice(0, 10);
    const normalizedTime = String(timeValue).trim().slice(0, 8);
    const parsed = DateTime.fromISO(`${normalizedDate}T${normalizedTime}`, {
      zone: tz || "UTC",
    });
    if (!parsed.isValid) {
      return `${normalizedDate} ${normalizedTime}`;
    }
    return parsed.toLocaleString(opts);
  } catch {
    return `${dateValue} ${timeValue}`;
  }
};

export const toInputDateTimeInTz = (value, tz) => {
  if (!value) return "";
  try {
    const normalized = String(value).trim().replace(" ", "T");
    const hasExplicitZone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized);
    const parsed = hasExplicitZone
      ? DateTime.fromISO(normalized, { setZone: true })
      : DateTime.fromISO(normalized, { zone: "utc" });
    const zoned = parsed.setZone(tz || "UTC");
    return zoned.isValid ? zoned.toFormat("yyyy-LL-dd'T'HH:mm") : "";
  } catch {
    return "";
  }
};

export const fromInputDateTimeInTz = (value, tz) => {
  if (!value) return null;
  try {
    const parsed = DateTime.fromFormat(String(value).trim(), "yyyy-LL-dd'T'HH:mm", { zone: tz || "UTC" });
    return parsed.isValid ? parsed.toUTC().toISO() : null;
  } catch {
    return null;
  }
};
