/* eslint-disable react-hooks/exhaustive-deps */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, publicSite } from "../../utils/api";
import { formatCurrency } from "../../utils/formatters";
import { setActiveCurrency, normalizeCurrency, resolveCurrencyForCountry, resolveActiveCurrencyFromCompany, getActiveCurrency } from "../../utils/currency";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Container,
  Typography,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Button,
  Box,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Paper,
  Chip,
  Stack,
  Card,
  CardContent,
  Avatar,
  Collapse,
  useMediaQuery,
  SwipeableDrawer,
  Tooltip,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useTheme, alpha } from "@mui/material/styles";
import { useNavWithEmbed } from "../../embed";
import { AppointmentSelectionActions, AppointmentSelectionSummary, useAppointmentSelection } from "./AppointmentSelectionActions";
import PublicPageShell from "./PublicPageShell";
import { useTenantTransactionalShell } from "./TenantTransactionalShell";
import { getUserTimezone } from "../../utils/timezone";
import { getTenantHostMode } from "../../utils/tenant";
import { isoFromParts as isoFromPartsTz } from "../../utils/datetime";
import {
  resolveSeatsLeft,
  slotIsAvailable,
  slotSeatsLabel,
  slotIsFullGroup,
  buildClientBookingKey,
  clientBookedSlot,
  slotOccurrenceLabel,
  bookingLocalDateTime,
} from "../../utils/bookingSlots";

/* ───────────────── helpers ───────────────── */
/** Build "cart" JSON for the availability endpoint (filter by date and optional artist) */
function buildCartPayload({ date, artistId = null }) {
  try {
    const raw = JSON.parse(sessionStorage.getItem("booking_cart") || "[]");
    const filtered = raw
      .filter(
        (it) =>
          it &&
          it.date === date &&
          (!artistId || String(it.artist_id) === String(artistId))
      )
      .map((it) => ({
        artist_id: it.artist_id,
        service_id: it.service_id,
        date: it.date,
        start_time: it.start_time,
        start_utc: it.start_utc,
        end_utc: it.end_utc,
        availability_id: it.availability_id,
        timezone: it.timezone,
        // normalize to addon_ids array; backend also accepts it.addons with {id}, but we keep compact
        addon_ids:
          Array.isArray(it.addon_ids) && it.addon_ids.length
            ? it.addon_ids
            : Array.isArray(it.addons)
            ? it.addons.map((a) => a && a.id).filter(Boolean)
            : [],
      }));
    // canonical route accepts a raw array
    return JSON.stringify(filtered);
  } catch (e) {
    return "[]";
  }
}

const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

const prettyDate = (yyyyMmDd) =>
  yyyyMmDd
    ? new Date(yyyyMmDd + "T00:00:00").toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

/** Convert canonical instants using the application's IANA timezone data. */
const dateYMDInTZ = (startUtc, tz) => bookingLocalDateTime(startUtc, tz).toISODate();
const timeHMInTZ = (startUtc, tz) => bookingLocalDateTime(startUtc, tz).toFormat("HH:mm");

const normalizeAvailabilityId = (slotLike) =>
  slotLike?.availability_id ?? slotLike?.id ?? null;

export const aggregateAvailabilityByUTC = (
  selectedDateStr,
  results,
  serviceId,
) => {
  const map = new Map(); // key = start_utc
  for (const { emp, slots } of results) {
    for (const s of slots) {
      const tz = s.timezone || "UTC";
      const startUtc =
        s.start_utc ||
        (s.date && s.start_time ? isoFromPartsTz(s.date, s.start_time, tz) : null);
      if (!startUtc) continue;

      const key = startUtc;
      const startLocal = s.start_time || timeHMInTZ(startUtc, tz);
      const profileImage = emp.profile_image_url || s.profile_image_url || "";
      const mode = s.mode || "one_to_one";
      const seatsLeft = resolveSeatsLeft(s);
      const isGroup = mode === "group";
      const isUnavailable = isGroup
        ? (Number.isFinite(seatsLeft) ? seatsLeft <= 0 : s.type === "booked")
        : s.type === "booked";
      const isAvailable = !isUnavailable;
      const providerEntry = {
        id: emp.id,
        full_name: emp.full_name,
        booking_price: emp.booking_price,
        timezone: tz,
        start_time_local: startLocal,
        start_time: s.start_time || startLocal,
        end_time: s.end_time || null,
        start_utc: startUtc,
        end_utc: s.end_utc || null,
        availability_id: normalizeAvailabilityId(s),
        date: s.date || selectedDateStr,
        service_id: s.service_id || serviceId,
        profile_image_url: profileImage,
        mode,
        seats_left: seatsLeft,
        type: isUnavailable ? "booked" : "available",
      };
      if (!map.has(key)) {
        map.set(key, {
          key,
          date: s.date || selectedDateStr,
          start_utc: startUtc,
          end_utc: s.end_utc || null,
          end_time: s.end_time || null,
          availability_id: normalizeAvailabilityId(s),
          timezone: tz,
          type: isUnavailable ? "booked" : "available",
          mode,
          seats_left: Number.isFinite(seatsLeft) ? seatsLeft : null,
          has_available: isAvailable,
          providers: [providerEntry],
        });
      } else {
        const curr = map.get(key);
        if (isGroup) {
          curr.mode = "group";
        }
        if (isAvailable) {
          curr.has_available = true;
        }
        if (Number.isFinite(seatsLeft) && isAvailable) {
          if (!Number.isFinite(curr.seats_left)) {
            curr.seats_left = seatsLeft;
          } else {
            curr.seats_left = Math.max(curr.seats_left, seatsLeft);
          }
        }
        if (!curr.end_utc && s.end_utc) {
          curr.end_utc = s.end_utc;
        }
        if (!curr.end_time && s.end_time) {
          curr.end_time = s.end_time;
        }
        if (curr.availability_id == null) {
          curr.availability_id = normalizeAvailabilityId(s);
        }
        if (!curr.providers.some((p) => p.id === emp.id)) {
          curr.providers.push(providerEntry);
        }
      }
    }
  }
  return Array.from(map.values())
    .map((x) => {
      const anyAvailable = Boolean(x.has_available);
      return { ...x, type: anyAvailable ? "available" : "booked", count: x.providers.length };
    })
    .sort((a, b) => a.start_utc.localeCompare(b.start_utc));
};

export const buildServiceDetailsBookingParams = ({
  slot,
  artist,
  serviceId,
  departmentId,
}) => {
  if (!slot || !artist) return null;

  const providerSlot = Array.isArray(slot.providers)
    ? slot.providers.find((provider) => String(provider.id) === String(artist.id)) || null
    : null;

  const provTz =
    providerSlot?.timezone ||
    artist.timezone ||
    slot.timezone ||
    "UTC";

  const startUtc =
    providerSlot?.start_utc ||
    slot.start_utc ||
    null;

  const provDate =
    providerSlot?.date ||
    (startUtc ? dateYMDInTZ(startUtc, provTz) : slot.date);

  const provTime =
    providerSlot?.start_time ||
    (startUtc ? timeHMInTZ(startUtc, provTz) : slot.start_time);

  const endTime =
    providerSlot?.end_time ||
    slot.end_time ||
    null;

  const endUtc =
    providerSlot?.end_utc ||
    slot.end_utc ||
    null;

  const availabilityId =
    providerSlot?.availability_id ??
    slot.availability_id ??
    (Array.isArray(slot.providers) ? null : slot.id);

  if (!provDate || !provTime) return null;

  const params = new URLSearchParams({
    employee_id: String(artist.id),
    service_id: String(serviceId),
    date: provDate,
    start_time: provTime,
    timezone: provTz,
  });

  if (startUtc) {
    params.set("start_utc", startUtc);
  }
  if (endUtc) {
    params.set("end_utc", endUtc);
  }
  if (endTime) {
    params.set("end_time", endTime);
  }
  if (availabilityId != null) {
    params.set("availability_id", String(availabilityId));
  }
  if (departmentId) {
    params.set("department_id", String(departmentId));
  }

  return params;
};

export const mergeAvailabilityResponse = (data, serviceDurationMinutes = 0) => {
  const slots = Array.isArray(data?.slots)
    ? data.slots
    : (Array.isArray(data?.times) ? data.times : []);
  const booked = Array.isArray(data?.booked) ? data.booked : [];
  const svcMinutes = Number(data?.service_duration || serviceDurationMinutes || 0);
  const markBookedOverlaps = (items) => {
    if (!booked.length) return items;
    return items.map((s) => {
      const mode = s.mode || "one_to_one";
      if (mode === "group" && Number.isFinite(s.seats_left) && s.seats_left > 0) {
        return s;
      }
      const stUtc = s.start_utc
        ? new Date(s.start_utc)
        : (s.date && s.start_time && s.timezone
          ? new Date(isoFromPartsTz(s.date, s.start_time, s.timezone))
          : null);
      if (!stUtc || Number.isNaN(stUtc.getTime())) return s;
      const etUtc = s.end_utc
        ? new Date(s.end_utc)
        : new Date(stUtc.getTime() + Math.max(svcMinutes, 0) * 60000);
      const overlaps = booked.some((b) => {
        const bStart = b.start_utc ? new Date(b.start_utc) : null;
        const bEnd = b.end_utc ? new Date(b.end_utc) : null;
        if (!bStart || !bEnd || Number.isNaN(bStart.getTime()) || Number.isNaN(bEnd.getTime())) {
          return false;
        }
        return stUtc < bEnd && etUtc > bStart;
      });
      return overlaps ? { ...s, type: "booked" } : s;
    });
  };

  const slotsMarked = markBookedOverlaps(slots);
  const byKey = new Map();
  for (const s of slotsMarked) {
    const key = s.start_utc || `${s.date}-${s.start_time}-${s.timezone || ""}`;
    byKey.set(key, s);
  }
  for (const b of booked) {
    const entry = { ...b, type: "booked" };
    const key = entry.start_utc || `${entry.date}-${entry.start_time}-${entry.timezone || ""}`;
    if (!byKey.has(key)) {
      byKey.set(key, entry);
    }
  }
  return Array.from(byKey.values());
};

function ServiceTransactionalShell({ slug, children }) {
  const transactionalShell = useTenantTransactionalShell();
  if (transactionalShell?.brandingContract?.isNextJsTenant) return children;
  return <PublicPageShell activeKey="__services" slugOverride={slug}>{children}</PublicPageShell>;
}

export default function ServiceDetails({ slugOverride, companySlug, serviceId: serviceIdProp }) {
  const { slug: routeSlug, serviceId: routeServiceId } = useParams();
  const slug = slugOverride || companySlug || routeSlug;
  const serviceId = serviceIdProp || routeServiceId;
  const isCustomDomain = getTenantHostMode() === "custom";
  const basePath = useMemo(() => (isCustomDomain ? "" : `/${slug}`), [isCustomDomain, slug]);
  const [searchParams] = useSearchParams();
  // The listing already displayed service details. Only its explicit iframe
  // handoff may skip this step; Classic modals and direct links retain it.
  const calendarEntry = searchParams.get("mode") === "calendar" &&
    searchParams.get("embed") === "1" && searchParams.get("dialog") === "1" &&
    typeof window !== "undefined" && window.self !== window.top;
  const departmentId = searchParams.get("department_id") || "";
  const initialArtistId =
    searchParams.get("employee_id") ||
    searchParams.get("artist_id") ||
    "";
  const navigate = useNavWithEmbed();
  const theme = useTheme();
  const userTz = getUserTimezone();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const isTabletDown = useMediaQuery(theme.breakpoints.down("md"));
  const buttonPalette = {
    bg: "var(--page-btn-bg, var(--sched-primary))",
    text: "var(--page-btn-color, #ffffff)",
    hover: "var(--page-btn-bg-hover, var(--page-btn-bg, var(--sched-primary)))",
    soft: "var(--page-btn-bg-soft, rgba(15,23,42,0.12))",
  };
  const buttonRadiusVar = "var(--page-btn-radius, 12px)";
  const buttonShadowVar = "var(--page-btn-shadow, 0 16px 32px rgba(15,23,42,0.16))";
  const buttonShadowHoverVar = "var(--page-btn-shadow-hover, 0 20px 40px rgba(15,23,42,0.2))";
  const buttonSoftBg = buttonPalette.soft;
  const calendarAccent = "var(--page-calendar-accent, var(--page-btn-bg, var(--sched-primary)))";
  const calendarAccentContrast = "var(--page-calendar-accent-contrast, var(--page-btn-color, #ffffff))";
  const pageSurface = "var(--page-surface-bg, #ffffff)";
  const calendarSurface = "var(--page-calendar-surface, var(--page-surface-bg, var(--page-card-bg, var(--page-secondary-bg, #ffffff))))";
  const calendarBorder = "var(--page-border-color, rgba(15,23,42,0.12))";
  const calendarFocus = "var(--page-focus-ring, var(--page-btn-bg, var(--sched-primary)))";
  const calendarText = "var(--page-body-color, inherit)";
  const focusRingStyles = {
    outline: `2px solid ${calendarFocus}`,
    outlineOffset: 2,
  };

  const bookingButtonSx = {
    backgroundColor: buttonPalette.bg,
    color: buttonPalette.text,
    borderRadius: buttonRadiusVar,
    fontWeight: 600,
    textTransform: 'none',
    px: 2.5,
    boxShadow: buttonShadowVar,
    '&:hover': {
      backgroundColor: buttonPalette.hover,
      color: buttonPalette.text,
      boxShadow: buttonShadowHoverVar,
    },
    '&:focus-visible': focusRingStyles,
  };

  const bookingButtonOutlinedSx = {
    borderColor: buttonPalette.bg,
    color: buttonPalette.bg,
    borderRadius: buttonRadiusVar,
    fontWeight: 600,
    textTransform: 'none',
    '&:hover': {
      backgroundColor: buttonSoftBg,
      borderColor: buttonPalette.hover,
      color: buttonPalette.text,
    },
    '&:focus-visible': focusRingStyles,
  };

  const dialogContentRef = useRef(null);
  const timesRef = useRef(null);
  const providersRef = useRef(null);
  const autoScrolledRef = useRef(false);
  const autoOpenedTimeDateRef = useRef(null);
  const focusTimeoutRef = useRef(null);
  const closeGuardTimerRef = useRef(null);
  const fetchVersionRef = useRef(0);
  const availCacheRef = useRef(new Map());
  const availInFlightRef = useRef(new Map());
  const [providerSheetOpen, setProviderSheetOpen] = useState(false);
  const [timeSheetOpen, setTimeSheetOpen] = useState(false);
  const [providerAnnounce, setProviderAnnounce] = useState("");
  const [timeAnnounce, setTimeAnnounce] = useState("");
  const AUTO_SELECT_FIRST_TIME = true;
  const [selectionLock, setSelectionLock] = useState(null); // 'auto' | 'user' | null
  const [flowStage, setFlowStage] = useState("idle");
  const [closeGuardActive, setCloseGuardActive] = useState(false);
  const [clientBookedSet, setClientBookedSet] = useState(new Set());
  const [activeArtistId, setActiveArtistId] = useState(initialArtistId);
  /* base data */
  const [service, setService] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /* calendar modal + view state */
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [monthView, setMonthView] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [debouncedDate, setDebouncedDate] = useState(null);

  /**
   * daySlots: array of time-grouped slots keyed by start_utc, e.g.
   * {
   *   key: start_utc,
   *   date: selectedDate,
   *   start_utc: "...Z",
   *   providers: [{ id, full_name, timezone, start_time_local }...],
   *   count: n
   * }
   */
  const [daySlots, setDaySlots] = useState([]);
  const [isFetchingSlots, setIsFetchingSlots] = useState(false);

  /* inline provider picker under time */
  const appointmentSelection = useAppointmentSelection(slug);
  const selectionCartKey = JSON.stringify(appointmentSelection.items);
  const [chosenProvider, setChosenProvider] = useState(null);
  const [selectedTimeKey, setSelectedTimeKey] = useState(""); // start_utc key
  const selectedSlot = daySlots.find((s) => s.key === selectedTimeKey);
  const hasCurrentSelection = selectionLock === "user" && selectedDate === debouncedDate && Boolean(selectedSlot);
  const explicitProvider = hasCurrentSelection
    ? selectedSlot?.providers?.find(p => slotIsAvailable(p) && chosenProvider?.key === selectedSlot.key && String(p.id) === String(chosenProvider.id))
    : null;
  const explicitParams = explicitProvider && buildServiceDetailsBookingParams({ slot: selectedSlot, artist: explicitProvider, serviceId, departmentId });
  const explicitSlot = explicitParams ? Object.fromEntries(explicitParams) : null;

  /* month availability dots cache: { 'YYYY-MM-DD': true|false } */
  const [availableMap, setAvailableMap] = useState({});
  const [prefetchingMonth, setPrefetchingMonth] = useState(false);
  const monthCacheRef = useRef(new Map());

  const [displayCurrency, setDisplayCurrency] = useState(() => getActiveCurrency());
  const money = (value, currencyCode) => formatCurrency(value, currencyCode || displayCurrency);
  const scrollMarginValue = useMemo(
    () => `calc(16px + env(safe-area-inset-bottom))`,
    []
  );

  const armCloseGuard = useCallback(() => {
    if (typeof window === "undefined") return;
    setCloseGuardActive(true);
    if (closeGuardTimerRef.current) {
      clearTimeout(closeGuardTimerRef.current);
    }
    closeGuardTimerRef.current = window.setTimeout(() => {
      setCloseGuardActive(false);
      closeGuardTimerRef.current = null;
    }, 600);
  }, []);

  const scrollSectionIntoView = useCallback(
    (target) => {
      if (isMobile || typeof window === "undefined") return;
      if (!target) return;
      armCloseGuard();
      target.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
    [armCloseGuard, isMobile]
  );

  const scrollProvidersIntoView = useCallback(() => {
    if (typeof window === "undefined" || isMobile) return;
    const target = providersRef.current;
    if (!target) return;
    scrollSectionIntoView(target);

    if (focusTimeoutRef.current) {
      clearTimeout(focusTimeoutRef.current);
    }
    focusTimeoutRef.current = window.setTimeout(() => {
      target.focus({ preventScroll: true });
      const firstFocusable = target.querySelector(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
      );
      firstFocusable?.focus({ preventScroll: true });
    }, 250);
  }, [armCloseGuard, isMobile, scrollSectionIntoView]);

  const slotTimezone = useCallback(
    (slot) =>
      slot?.providers?.find((p) => p?.timezone)?.timezone ||
      slot?.timezone ||
      userTz ||
      "UTC",
    [userTz]
  );

  const slotDateLabel = useCallback(
    (slot, zone = slotTimezone(slot)) => {
      if (!slot?.start_utc) return prettyDate(slot?.date);
      try {
        return bookingLocalDateTime(slot.start_utc, zone).toLocaleString({
          weekday: "long",
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      } catch {
        return prettyDate(slot?.date);
      }
    },
    [slotTimezone]
  );

  const slotTimeLabel = useCallback(
    (slot, zone = slotTimezone(slot)) => {
      if (!slot?.start_utc) return "";
      try {
        return bookingLocalDateTime(slot.start_utc, zone).toLocaleString({
          hour: "numeric",
          minute: "2-digit",
        }) + slotOccurrenceLabel(slot.start_utc, zone) + ` · ${zone.replace(/_/g, " ")}`;
      } catch {
        return "";
      }
    },
    [slotTimezone]
  );

  useEffect(() => {
    return () => {
      if (focusTimeoutRef.current) {
        clearTimeout(focusTimeoutRef.current);
      }
      if (closeGuardTimerRef.current) {
        clearTimeout(closeGuardTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!calendarOpen) {
      setTimeSheetOpen(false);
      setProviderSheetOpen(false);
      setSelectionLock(null);
      setFlowStage("idle");
      setCloseGuardActive(false);
      if (closeGuardTimerRef.current) {
        clearTimeout(closeGuardTimerRef.current);
        closeGuardTimerRef.current = null;
      }
    } else {
      setFlowStage("date-select");
    }
  }, [calendarOpen]);

  /* ───────── load service + employees ───────── */
  useEffect(() => {
    if (!slug || !serviceId) {
      setError("Invalid URL parameters.");
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    setCalendarOpen(false);
    Promise.all([
      publicSite.getService(slug, serviceId, departmentId),
      publicSite.getServiceEmployees(slug, serviceId, departmentId),
    ])
      .then(([svc, emps]) => {
        if (!active) return;
        setService(svc || null);
        setEmployees(emps || []);
        setCalendarOpen(Boolean(calendarEntry && svc && emps?.length));
      })
      .catch(() => { if (active) setError("Failed to load service information."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug, serviceId, departmentId, calendarEntry]);

  useEffect(() => {
    if (!employees.length) return;
    const preferred =
      initialArtistId &&
      employees.find((e) => String(e.id) === String(initialArtistId))
        ? String(initialArtistId)
        : String(employees[0].id);
    setActiveArtistId(preferred);
  }, [employees, initialArtistId]);

  /* open modal → default to today */
  useEffect(() => {
    if (!calendarOpen) return;
    const today = ymd(new Date());
    setMonthView(new Date());
    setSelectedDate(today);
    setDebouncedDate(today);
    setSelectedTimeKey("");
    setChosenProvider(null);
    setSelectionLock(null);
    setProviderSheetOpen(false);
    setTimeSheetOpen(false);
  }, [calendarOpen]);

  useEffect(() => {
    if (!selectedDate) return;
    const handle = setTimeout(() => setDebouncedDate(selectedDate), 300);
    return () => clearTimeout(handle);
  }, [selectedDate]);

  useEffect(() => {
    setClientBookedSet(new Set());
  }, []);

  /* helper: fetch availability for one employee + one date (canonical route, with safe fallback) */
  const fetchAvail = async (empId, dateStr, signal) => {
    const cacheKey = `${slug}|${serviceId}|${empId}|${dateStr}|${selectionCartKey}`;
    const now = Date.now();
    const cached = availCacheRef.current.get(cacheKey);
    if (cached && cached.expiresAt > now) return cached.data;
    const inflight = availInFlightRef.current.get(cacheKey);
    if (inflight) return inflight;

    const tz = userTz || "UTC";
    const cartJSON = buildCartPayload({ date: dateStr, artistId: empId });

    // 1) canonical route (supports explicit + shift fallback; returns start_utc)
    const qs = new URLSearchParams({
      artist_id: empId,
      service_id: serviceId,
      date: dateStr,
      timezone: tz,
      explicit_only: 1,   // <- ONLY use explicit manager rows
      respect_rows: 1,    // <- DO NOT subdivide; one slot per manager row
    });
    if (departmentId) qs.set("department_id", departmentId);
    if (cartJSON) qs.set("cart", cartJSON);
    const requestCanonical = async (cartParam) => {
      const req = new URLSearchParams({
        artist_id: empId,
        service_id: serviceId,
        date: dateStr,
        timezone: tz,
        explicit_only: 1,
        respect_rows: 1,
      });
      if (departmentId) req.set("department_id", departmentId);
      if (cartParam) req.set("cart", cartParam);
      const { data } = await api.get(
        `/public/${slug}/availability?${req.toString()}`,
        { noCompanyHeader: true, noAuth: true, signal }
      );
      return mergeAvailabilityResponse(data, service?.duration || 0);
    };

    const requestArtistFallback = async (cartParam) => {
      const alt = new URLSearchParams({
        service_id: serviceId,
        date: dateStr,
        timezone: tz,
        explicit_only: 1,
        respect_rows: 1,
        ...(departmentId ? { department_id: departmentId } : {}),
      });
      if (cartParam) alt.set("cart", cartParam);
      const { data } = await api.get(
        `/public/${slug}/artists/${empId}/availability?${alt.toString()}`,
        { noCompanyHeader: true, noAuth: true, signal }
      );
      return mergeAvailabilityResponse(data, service?.duration || 0);
    };

    const load = (async () => {
      try {
        const merged = await requestCanonical(cartJSON);
        if (merged.length) return merged;
        if (cartJSON && cartJSON !== "[]") {
          const retry = await requestCanonical("");
          if (retry.length) return retry;
        }
      } catch {
        /* ignore and try fallback */
      }

      // 2) per-artist wrapper (if present)
      try {
        const merged = await requestArtistFallback(cartJSON);
        if (merged.length) return merged;
        if (cartJSON && cartJSON !== "[]") {
          return await requestArtistFallback("");
        }
        return [];
      } catch {
        return [];
      }
    })();

    availInFlightRef.current.set(cacheKey, load);
    try {
      const data = await load;
      availCacheRef.current.set(cacheKey, {
        data,
        expiresAt: Date.now() + 60_000,
      });
      return data;
    } finally {
      availInFlightRef.current.delete(cacheKey);
    }
  };

  const buildMonthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

  const prefetchMonthAvailability = useCallback(async (monthDate) => {
    if (!slug || !serviceId) return;
    const monthKey = buildMonthKey(monthDate);
    if (monthCacheRef.current.has(monthKey)) {
      const cached = monthCacheRef.current.get(monthKey);
      if (cached && typeof cached === "object") {
        setAvailableMap((prev) => ({ ...prev, ...cached }));
      }
      return;
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    setPrefetchingMonth(true);
    try {
      const { data } = await api.get(
        `/public/${slug}/availability-by-service/${serviceId}`,
        { noCompanyHeader: true, noAuth: true, signal: controller?.signal }
      );
      const slots = Array.isArray(data?.slots) ? data.slots : [];
      const monthMap = {};
      const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
      const startKey = ymd(monthStart);
      const endKey = ymd(monthEnd);
      for (const s of slots) {
        const dateKey = s.date || (s.start_time ? s.date : null);
        if (!dateKey) continue;
        if (dateKey < startKey || dateKey > endKey) continue;
        const mode = s.mode || "one_to_one";
        const seatsLeft = resolveSeatsLeft(s);
        const available = mode === "group"
          ? (Number.isFinite(seatsLeft) ? seatsLeft > 0 : s.type !== "booked")
          : (s.type !== "booked");
        if (available) monthMap[dateKey] = true;
      }
      monthCacheRef.current.set(monthKey, monthMap);
      setAvailableMap((prev) => ({ ...prev, ...monthMap }));
    } catch {
      // ignore
    } finally {
      setPrefetchingMonth(false);
    }
  }, [slug, serviceId]);

  /* helper: aggregate by start_utc (so TZ display is always correct) */
  /* prefetch availability only for the currently selected date (avoid request spam) */
  useEffect(() => {
    if (!calendarOpen || !debouncedDate || !activeArtistId) return;
    let cancelled = false;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    setPrefetchingMonth(true);
    (async () => {
      try {
        let hasAny = false;
        for (const emp of employees) {
          if (!emp) continue;
          const slots = await fetchAvail(emp.id, debouncedDate, controller?.signal);
          if ((slots?.length || 0) > 0) {
            hasAny = true;
            break;
          }
        }
        if (!cancelled) {
          setAvailableMap((prev) => ({ ...prev, [debouncedDate]: hasAny }));
        }
      } finally {
        if (!cancelled) setPrefetchingMonth(false);
      }
    })();
    return () => {
      cancelled = true;
      if (controller) controller.abort();
    };
  }, [calendarOpen, debouncedDate, activeArtistId, employees]);

  /* prefetch month dots for calendar view */
  useEffect(() => {
    if (!calendarOpen) return;
    prefetchMonthAvailability(monthView);
  }, [calendarOpen, monthView, prefetchMonthAvailability]);

  /* fetch per-day availability across ALL providers */
  useEffect(() => {
    if (!calendarOpen || !debouncedDate || !activeArtistId) {
      setDaySlots([]);
      setSelectedTimeKey("");
      autoScrolledRef.current = false;
      return;
    }

    let cancelled = false;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const version = ++fetchVersionRef.current;
    setFlowStage("slots-loading");
    (async () => {
      setIsFetchingSlots(true);
      try {
        const results = await Promise.all(
          employees.map(async (emp) => ({
            emp,
            slots: await fetchAvail(emp.id, debouncedDate, controller?.signal),
          }))
        );
        const unique = aggregateAvailabilityByUTC(debouncedDate, results, serviceId);

        if (!cancelled && fetchVersionRef.current === version) {
          setDaySlots(unique || []);
          setAvailableMap((prev) => ({
            ...prev,
            [debouncedDate]: (unique?.length || 0) > 0,
          }));
          if (selectedTimeKey && !unique?.some((s) => s.key === selectedTimeKey)) {
            setSelectedTimeKey("");
            if (selectionLock !== "user") {
              setSelectionLock(null);
            }
          }
          setFlowStage((unique?.length || 0) > 0 ? "slots-ready" : "slots-empty");
        }
      } finally {
        if (!cancelled && fetchVersionRef.current === version) {
          setIsFetchingSlots(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (controller) controller.abort();
    };
  }, [calendarOpen, debouncedDate, activeArtistId, employees, slug, serviceId, departmentId, selectedTimeKey, selectionLock, selectionCartKey]);

  const navigateToSlot = useCallback(
    (slot, artist) => {
      const params = buildServiceDetailsBookingParams({
        slot,
        artist,
        serviceId,
        departmentId,
      });
      if (!params) return false;

      setProviderSheetOpen(false);
      navigate({
        pathname: `${basePath || ""}/book`,
        search: `?${params.toString()}`,
      });
      setCalendarOpen(false);
      return true;
    },
    [departmentId, navigate, serviceId, basePath]
  );

  const handleArtistSelect = useCallback(
    (artist, slotOverride = null) => {
      const slot = slotOverride || selectedSlot;
      if (!slot) return;
      setChosenProvider({ id: artist.id, key: slot.key });
      setSelectionLock("user");
    },
    [selectedSlot]
  );

  /* time click → open/close inline provider picker */
  const selectTimeSlot = useCallback(
    (slot, { source = "user" } = {}) => {
      if (!slot) return;
      if (source === "auto" && selectionLock === "user") return;
      const key = slot.key;
      setSelectedTimeKey(key);
      if (source === "user") {
        if (isMobile) {
          setTimeSheetOpen(false);
          setProviderSheetOpen(true);
        } else {
          scrollProvidersIntoView();
        }
        setChosenProvider(null);
        setSelectionLock("user");
        setFlowStage("time-user-picked");

        if (slot.providers?.length === 1) {
          setChosenProvider({ id: slot.providers[0].id, key: slot.key });
          return;
        }
      } else if (source === "auto") {
        setSelectionLock("auto");
        setFlowStage("time-auto-picked");
      }
    },
    [isMobile, scrollProvidersIntoView, selectionLock]
  );

  const timeDrawerOpen = Boolean(isMobile && timeSheetOpen && calendarOpen);
  const providerDrawerOpen = Boolean(isMobile && providerSheetOpen && selectedSlot);
  const handleTimeSheetClose = () => setTimeSheetOpen(false);
  const handleProviderSheetClose = () => setProviderSheetOpen(false);
  const handleCalendarClose = useCallback(
    (event, reason) => {
      if (
        closeGuardActive &&
        (reason === "backdropClick" || reason === "escapeKeyDown")
      ) {
        event?.preventDefault?.();
        return;
      }
      setCalendarOpen(false);
    },
    [closeGuardActive]
  );

  const buildTimeChipSx = (selected, variant = "inline") => ({
    borderRadius: 999,
    textTransform: "none",
    fontWeight: 700,
    border: `1px solid ${selected ? calendarAccent : calendarBorder}`,
    backgroundColor: selected ? calendarAccent : "transparent",
    color: selected ? calendarAccentContrast : calendarText,
    px: 2,
    boxShadow: selected ? buttonShadowVar : "none",
    transition: "all .2s ease",
    width: variant === "drawer" ? "100%" : "auto",
    "&:hover": {
      backgroundColor: selected ? calendarAccent : buttonSoftBg,
      borderColor: calendarAccent,
      color: selected ? calendarAccentContrast : calendarText,
    },
    "&:focus-visible": focusRingStyles,
    pointerEvents: "auto",
  });

  // Render the provider panel in its existing tree so asynchronous availability
  // and iframe readiness updates preserve the active recurring form controls.
  const renderProviderListContent = ({ variant = "inline" } = {}) => {
    if (!selectedSlot) {
      return (
        <Typography color="text.secondary" sx={{ p: 1 }}>
          Choose a time to see available providers.
        </Typography>
      );
    }

    const providerCount = selectedSlot.providers?.length || 0;
    const list = selectedSlot.providers || [];
    const headerBg = "var(--page-card-bg, var(--page-surface-bg, #ffffff))";

    return (
      <Paper
        elevation={0}
        sx={{
          p: variant === "inline" ? 2 : 0,
          borderRadius: 2,
          width: "100%",
          border: variant === "inline" ? `1px solid ${calendarBorder}` : "none",
          backgroundColor:
            variant === "inline"
              ? "var(--page-secondary-bg, var(--page-card-bg, var(--page-surface-bg, #ffffff)))"
              : calendarSurface,
          overflowY: "visible",
          overflowX: "visible",
          boxSizing: "border-box",
          maxWidth: "100%",
        }}
      >
        {!explicitProvider && <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          spacing={1.5}
          sx={{
            mb: 1.5,
            borderRadius: 2,
            border: `1px solid ${calendarBorder}`,
            backgroundColor: headerBg,
            px: 1.5,
            py: 1,
          }}
        >
          <Box minWidth={0}>
            {variant === "inline" && (
              <Typography variant="subtitle1" fontWeight={700} color={calendarText}>
                Choose a provider
              </Typography>
            )}
            <Typography variant="body2" fontWeight={600} color={calendarText} sx={{ overflowWrap: "anywhere" }}>
              {service?.name} · {slotDateLabel(selectedSlot)}
            </Typography>
          </Box>
          <Chip
            size="small"
            label={
              providerCount === 1
                ? "1 provider available"
                : `${providerCount} providers available`
            }
            sx={{
              borderRadius: 999,
              fontWeight: 600,
              backgroundColor: "var(--page-btn-bg-soft, rgba(15,23,42,0.12))",
              color: calendarText,
            }}
          />
        </Stack>}

        {!explicitProvider && (providerCount === 0 ? (
          <Alert severity="info">No providers available at this time. Please choose another slot.</Alert>
        ) : (
          <Stack spacing={1.25}>
            {list.map((p) => (
              <Stack
                key={p.id}
                direction="row"
                spacing={1.25}
                alignItems="center"
                justifyContent="space-between"
              >
                <Stack direction="row" spacing={1} alignItems="center" minWidth={0} flex={1}>
                  <Avatar
                    src={p.profile_image_url || undefined}
                    alt={p.full_name || "Provider"}
                    sx={{ width: 44, height: 44, bgcolor: calendarAccent, flexShrink: 0 }}
                  >
                    {p.full_name?.[0] || "•"}
                  </Avatar>
                  <Box minWidth={0}>
                    <Typography fontWeight={700} sx={{ overflowWrap: "anywhere" }}>
                      {p.full_name}{p.booking_price != null && " · " + money(p.booking_price)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ overflowWrap: "anywhere" }}>
                      {p.date !== selectedSlot.date && `${slotDateLabel(p, p.timezone)} · `}
                      {slotTimeLabel(p, p.timezone || slotTimezone(selectedSlot))}
                    </Typography>
                    {p.mode === "group" && Number.isFinite(p.seats_left) && (
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {p.seats_left > 0 ? `Seats left: ${p.seats_left}` : "Full"}
                      </Typography>
                    )}
                  </Box>
                </Stack>
                <Button
                  variant="contained"
                  size="small"
                  disabled={
                    (selectedSlot && !slotIsAvailable(selectedSlot)) ||
                    !slotIsAvailable(p) ||
                    clientBookedSlot(
                      clientBookedSet,
                      p.service_id || serviceId,
                      p.id,
                      p.date || selectedDate,
                      p.start_time,
                      p.start_utc
                    )
                  }
                  onClick={() => handleArtistSelect(p)}
                  sx={{
                    ...bookingButtonSx,
                    px: 1.75,
                    py: 0.75,
                    minWidth: 0,
                    width: "auto",
                    flexShrink: 0,
                  }}
                >
                  Select
                </Button>
              </Stack>
            ))}
          </Stack>
        ))}
        {explicitSlot && explicitProvider && <AppointmentSelectionActions
          selection={appointmentSelection}
          preferredPackageId={searchParams.get("client_package_id")}
          service={service}
          artist={explicitProvider}
          slot={explicitSlot}
          onReview={() => navigateToSlot(selectedSlot, explicitProvider)}
          onSaved={() => {
            setChosenProvider(null);
            setSelectedTimeKey("");
            setSelectionLock(null);
            setProviderSheetOpen(false);
          }}
        />}
        {explicitProvider && providerCount > 1 && <Button
          onClick={() => setChosenProvider(null)}
          sx={{ color: calendarAccent, textTransform: "none", mt: 0.5 }}
        >Change provider</Button>}
        {variant === "drawer" && <AppointmentSelectionSummary selection={appointmentSelection} hasCurrentSelection={hasCurrentSelection} />}
      </Paper>
    );
  };

  const TimeListContent = ({ variant = "inline" }) => {
    if (!selectedDate) {
      return (
        <Typography color="text.secondary" sx={{ p: 1 }}>
          Select a date to view available times.
        </Typography>
      );
    }
    if (selectedDate !== debouncedDate || isFetchingSlots) {
      return <Typography color="text.secondary" sx={{ p: 1 }}>Checking this day…</Typography>;
    }

    if (daySlots.length === 0) {
      return (
        <Alert severity="info" sx={{ mb: variant === "drawer" ? 2 : 0 }}>
          No available times for this date. Choose another day.
        </Alert>
      );
    }

    return (
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 1.2,
          pb: variant === "drawer" ? 1 : 0,
          width: "100%",
          overflowX: "visible",
          maxWidth: "100%",
          boxSizing: "border-box",
        }}
      >
        {daySlots.map((s) => {
          const selected = s.key === selectedTimeKey;
          const alreadyBooked = Array.isArray(s.providers)
            ? s.providers.some((p) =>
                clientBookedSlot(
                  clientBookedSet,
                  p.service_id || serviceId,
                  p.id,
                  p.date || selectedDate,
                  p.start_time,
                  p.start_utc
                )
              )
            : false;
          const isAvailable = slotIsAvailable(s);
          const isBooked = !isAvailable;
          const groupSeats = s.mode === "group" ? resolveSeatsLeft(s) : null;
          const isFullGroup = s.mode === "group" && Number.isFinite(groupSeats) && groupSeats <= 0;
          return (
            <Button
              key={s.key}
              size="small"
              onClick={() => selectTimeSlot(s)}
              disabled={alreadyBooked || isBooked}
              sx={buildTimeChipSx(selected, variant)}
              title={
                isBooked
                  ? (isFullGroup ? "This slot is full" : "This slot is already booked")
                  : alreadyBooked
                  ? "You already booked this slot"
                  : s.count > 1
                  ? `${s.count} providers available at this time`
                  : "1 provider available at this time"
              }
            >
              {slotTimeLabel(s)}
              {s.count > 1 ? ` • ${s.count}` : ""}
              {(alreadyBooked || isBooked)
                ? (isFullGroup ? " • Full" : " • booked")
                : ""}
              {selected && s.mode === "group" && slotSeatsLabel(s) ? (
                <>
                  {slotSeatsLabel(s)}
                  {s.count > 1 && (
                    <Tooltip title="Seats left may vary by provider.">
                      <Box
                        component="span"
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          ml: 0.75,
                          width: 16,
                          height: 16,
                          borderRadius: "50%",
                          border: `1px solid ${calendarText}`,
                          fontSize: "0.7rem",
                          lineHeight: 1,
                          fontWeight: 700,
                        }}
                        aria-label="Seats left are per provider."
                      >
                        i
                      </Box>
                    </Tooltip>
                  )}
                </>
              ) : null}
            </Button>
          );
        })}
      </Box>
    );
  };

  /* month grid helpers */
  const weekdays = ["S", "M", "T", "W", "T", "F", "S"];
  const daysInMonth = (view) =>
    new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const firstWeekday = (view) =>
    new Date(view.getFullYear(), view.getMonth(), 1).getDay();

  const handleDateSelect = useCallback(
    (newDate) => {
      if (!newDate) return;
      autoOpenedTimeDateRef.current = null;
      setSelectedDate((prev) => (prev === newDate ? prev : newDate));
      setSelectedTimeKey("");
      setChosenProvider(null);
      setSelectionLock(null);
      setProviderSheetOpen(false);
      setTimeSheetOpen(false);
      setFlowStage("date-select");
    },
    []
  );

  const dayCell = (dNum) => {
    const d = new Date(monthView.getFullYear(), monthView.getMonth(), dNum);
    const ymdStr = ymd(d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isPast = d < today;
    const isSelected = selectedDate === ymdStr;
    const hasAvail = availableMap[ymdStr] === true;

    const slotBg = "var(--page-btn-bg-soft, rgba(15,23,42,0.12))";
    const dotColor = calendarAccent;

    return (
      <Box
        key={dNum}
        onClick={() => {
          if (!isPast) {
            handleDateSelect(ymdStr); // triggers fetch for that day
          }
        }}
        sx={{
          position: "relative",
          aspectRatio: "1 / 1",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 1.2,
          cursor: isPast ? "default" : "pointer",
          border: `1px solid ${calendarBorder}`,
          bgcolor: isSelected ? calendarAccent : "transparent",
          color: isSelected ? calendarAccentContrast : isPast ? "text.disabled" : calendarText,
          "&:hover": {
            bgcolor: isPast
              ? "transparent"
              : slotBg,
          },
          transition: "background-color .15s ease, color .15s ease, border-color .15s ease",
        }}
      >
        <Typography variant="body2" sx={{ fontWeight: isSelected ? 700 : 500 }}>
          {dNum}
        </Typography>

        {/* Green dot for days with any availability */}
        {hasAvail && !isPast && (
          <Box
            sx={{
              position: "absolute",
              left: "50%",
              bottom: 6,
              transform: "translateX(-50%)",
              width: 6,
              height: 6,
              borderRadius: "50%",
              bgcolor: dotColor,
            }}
          />
        )}
      </Box>
    );
  };

  useEffect(() => {
    if (!selectedSlot || !calendarOpen) {
      setProviderSheetOpen(false);
      setProviderAnnounce("");
      return;
    }
    const count = selectedSlot.providers?.length || 0;
    if (!count) {
      setProviderAnnounce("No providers available for this time.");
    } else {
      setProviderAnnounce(count === 1 ? "1 provider available" : `${count} providers available`);
    }
  }, [selectedSlot, calendarOpen]);

  useEffect(() => {
    if (!calendarOpen || isMobile) return;
    if (selectedSlot?.providers?.length) {
      scrollProvidersIntoView();
    }
  }, [selectedSlot, calendarOpen, isMobile, scrollProvidersIntoView]);

  useEffect(() => {
    if (!calendarOpen || flowStage === "slots-loading") return;
    if (!daySlots.length) {
      if (selectionLock !== null) setSelectionLock(null);
      return;
    }
    if (selectionLock === "user") {
      const stillExists = daySlots.some((s) => s.key === selectedTimeKey);
      if (!stillExists) {
        setSelectionLock(null);
        setSelectedTimeKey("");
      }
      return;
    }
    if (!selectedTimeKey || !daySlots.some((s) => s.key === selectedTimeKey)) {
      const first = daySlots[0];
      if (first) {
        selectTimeSlot(first, { source: "auto" });
      }
    }
  }, [calendarOpen, daySlots, selectedTimeKey, selectionLock, selectTimeSlot, flowStage]);

  useEffect(() => {
    if (!calendarOpen || !selectedDate) {
      setTimeAnnounce("");
      return;
    }
    const count = daySlots.length;
    setTimeAnnounce(
      count ? `${count} time${count === 1 ? "" : "s"} available` : "No times available for this date"
    );

    if (!count) {
      if (isMobile) {
        setTimeSheetOpen(false);
      }
      return;
    }

    if (isMobile) {
      // Open once for the selected date. Refreshes and manual dismissal must
      // leave the active provider picker or calendar in control.
      if (selectionLock !== "user" && autoOpenedTimeDateRef.current !== selectedDate &&
          !isFetchingSlots && daySlots[0]?.date === selectedDate) {
        autoOpenedTimeDateRef.current = selectedDate;
        setTimeSheetOpen(true);
      }
      return;
    }

    const target = timesRef.current;
    if (!target) return;
    // Only auto-scroll once per open cycle to avoid rubber-banding on desktop
    if (!autoScrolledRef.current) {
      scrollSectionIntoView(target);
      autoScrolledRef.current = true;
    }

    let focusTimer = typeof window !== "undefined" ? window.setTimeout(() => {
      const firstChip = target.querySelector(
        'button[role="radio"],button,[tabindex]:not([tabindex="-1"])'
      );
      firstChip?.focus({ preventScroll: true });
      if (AUTO_SELECT_FIRST_TIME && !selectedTimeKey && daySlots[0]) {
        selectTimeSlot(daySlots[0], { source: "auto" });
      }
    }, 220) : null;

    return () => {
      if (focusTimer && typeof window !== "undefined") {
        window.clearTimeout(focusTimer);
      }
    };
  }, [daySlots, calendarOpen, selectedDate, isMobile, isFetchingSlots, selectTimeSlot, selectedTimeKey, selectionLock, scrollSectionIntoView, armCloseGuard]);

  useEffect(() => {
    if (!calendarOpen) {
      autoScrolledRef.current = false;
      autoOpenedTimeDateRef.current = null;
    }
  }, [calendarOpen, selectedDate]);

  /* guards */
  if (loading) {
    return (
      <ServiceTransactionalShell slug={slug}>
        <Container sx={{ textAlign: "center", mt: 5, color: buttonPalette.bg }}>
          <CircularProgress sx={{ color: "currentColor" }} />
        </Container>
      </ServiceTransactionalShell>
    );
  }
  if (error) {
    return (
      <ServiceTransactionalShell slug={slug}>
        <Container sx={{ mt: 5 }}>
          <Alert severity="error">{error}</Alert>
        </Container>
      </ServiceTransactionalShell>
    );
  }
  if (!service) {
    return (
      <ServiceTransactionalShell slug={slug}>
        <Container sx={{ mt: 5 }}>
          <Typography variant="h6" color="text.secondary">
            Service not found.
          </Typography>
        </Container>
      </ServiceTransactionalShell>
    );
  }

  if (calendarEntry && !employees.length) {
    return (
      <ServiceTransactionalShell slug={slug}>
        <Container sx={{ mt: 3 }}>
          <Alert severity="info">No providers available for this service.</Alert>
        </Container>
      </ServiceTransactionalShell>
    );
  }

  /* UI */
  const details = !calendarEntry && (
    <Container maxWidth="md" sx={{ my: { xs: 3, md: 6 } }}>
      {/* Service header */}
      <Paper
        elevation={0}
        sx={{
          borderRadius: 3,
          border: `1px solid ${calendarBorder}`,
          overflow: "hidden",
          mb: 3,
          backgroundColor: calendarSurface,
        }}
      >
        <Box
          sx={{
            px: 3,
            py: 2.25,
            backgroundColor: "var(--page-secondary-bg, var(--page-card-bg, var(--page-surface-bg, #ffffff)))",
          }}
        >
          <Typography variant="h4" fontWeight={800}>
            {service.name}
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1.25, flexWrap: "wrap" }}>
            <Chip
              label={`Duration: ${service.duration} min`}
              sx={{
                borderRadius: 999,
                fontWeight: 600,
                backgroundColor: "var(--page-btn-bg-soft, rgba(15,23,42,0.12))",
                color: calendarText,
              }}
            />
            <Chip
              label={service.starting_price != null ? "From " + money(service.starting_price) : "Price: " + money(service.base_price)}
              sx={{
                borderRadius: 999,
                fontWeight: 600,
                backgroundColor: calendarAccent,
                color: calendarAccentContrast,
              }}
            />
          </Stack>
        </Box>
        <Box sx={{ px: 3, py: 2 }}>
          <Typography variant="body1" sx={{ whiteSpace: "pre-line" }}>
            {service.description || "No description available."}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            You’ll be able to add extras during checkout.
          </Typography>
        </Box>
      </Paper>

      {/* Providers list */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h6" gutterBottom fontWeight="bold">
          Choose a Provider
        </Typography>
        {employees.length === 0 ? (
          <Typography>No providers available for this service.</Typography>
        ) : (
          <List disablePadding>
            {employees.map((emp) => (
              <ListItem
                key={emp.id}
                sx={{
                  borderRadius: 2,
                  border: `1px solid ${calendarBorder}`,
                  mb: 1.5,
                  alignItems: "flex-start",
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  gap: { xs: 1.5, sm: 0 },
                  backgroundColor: "var(--page-card-bg, transparent)",
                  transition: "background-color .2s ease, border-color .2s ease",
                  "&:hover": {
                    backgroundColor: "var(--page-btn-bg-soft, rgba(15,23,42,0.08))",
                    borderColor: calendarAccent,
                  },
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, width: "100%" }}>
                  <Avatar
                    src={emp.profile_image_url || undefined}
                    alt={emp.full_name || "Provider"}
                    sx={{ width: 48, height: 48, bgcolor: calendarAccent, flexShrink: 0 }}
                  >
                    {emp.full_name?.[0] || "•"}
                  </Avatar>
                  <ListItemText
                    primaryTypographyProps={{ fontWeight: 600 }}
                    primary={emp.booking_price != null ? emp.full_name + " · " + money(emp.booking_price) : emp.full_name}
                    secondary={emp.bio || "No bio available."}
                  />
                </Stack>
                <Box sx={{ width: { xs: "100%", sm: "auto" } }}>
                  <Button
                    fullWidth={isMobile}
                    variant="outlined"
                    sx={bookingButtonOutlinedSx}
                      onClick={() =>
                        navigate({
                        pathname: `${basePath || ""}/services/${serviceId}/employees/${emp.id}`,
                        search: departmentId ? `?department_id=${departmentId}` : "",
                      })
                    }
                  >
                    View & Book
                  </Button>
                </Box>
              </ListItem>
            ))}
          </List>
        )}
      </Box>

      {/* CTA */}
      <Box sx={{ textAlign: "center" }}>
        <Button
          variant="contained"
          size="large"
          sx={{ ...bookingButtonSx, px: 4, py: 1.5, fontSize: '1.05rem' }}
          onClick={() => setCalendarOpen(true)}
          disabled={employees.length === 0}
        >
          📅 Check Availability
        </Button>
      </Box>

    </Container>
  );
  const calendar = (
      <Dialog
        fullWidth
        maxWidth="md"
        scroll="paper"
        fullScreen={calendarEntry || isTabletDown}
        hideBackdrop={calendarEntry}
        open={calendarOpen}
        onClose={calendarEntry ? undefined : handleCalendarClose}
        disableEscapeKeyDown={calendarEntry || closeGuardActive}
        PaperProps={{
          sx: {
            borderRadius: isTabletDown ? 0 : 3,
            backgroundColor: pageSurface,
            backgroundImage: "none",
            display: "flex",
            flexDirection: "column",
            maxHeight: calendarEntry || isTabletDown ? "100dvh" : "calc(100dvh - 64px)",
          },
        }}
        BackdropProps={{
          sx: { backgroundColor: alpha(theme.palette.common.black, 0.6) },
        }}
      >
        <DialogTitle
          sx={{
            fontWeight: 800,
            pr: calendarEntry ? 2 : 6,
            backgroundColor: pageSurface,
          }}
        >
          Select a Time Slot
          {!calendarEntry && <IconButton
            aria-label="Close calendar"
            onClick={() => setCalendarOpen(false)}
            sx={{ position: "absolute", right: 8, top: 8, color: calendarAccent }}
          >
            <CloseIcon />
          </IconButton>}
        </DialogTitle>

        <DialogContent
          ref={dialogContentRef}
          dividers
          sx={{
            backgroundColor: pageSurface,
            px: 0,
            pb: scrollMarginValue,
            overflowX: "hidden",
            overflowY: "auto",
            maxHeight: calendarEntry ? "none" : "min(82dvh, 880px)",
            boxSizing: "border-box",
            position: "relative",
            flex: calendarEntry || isTabletDown ? "1 1 auto" : "0 1 auto",
            minHeight: 0,
            scrollPaddingTop: "16px",
            "&&": {
              width: "100%",
            },
            "& *": { boxSizing: "border-box", maxWidth: "100%" },
          }}
        >
          <Box
            sx={{
              maxWidth: 960,
              mx: "auto",
              px: { xs: 2, md: 3 },
              py: 2,
              backgroundColor: pageSurface,
              borderRadius: { xs: 0, sm: 2.5 },
              border: `1px solid ${calendarBorder}`,
              boxShadow: "var(--page-card-shadow, 0 18px 45px rgba(15,23,42,0.08))",
              width: "100%",
              overflow: "hidden",
              boxSizing: "border-box",
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "flex-start", sm: "center" }}
              justifyContent="space-between"
              spacing={1.5}
              sx={{ mb: 2 }}
            >
              <Box>
                <Typography
                  variant={isMobile ? "h5" : "h4"}
                  fontWeight={800}
                  sx={{ lineHeight: 1.2 }}
                >
                  {service?.name || "Selected service"}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
                  <Typography variant="body2" color={calendarText}>
                    Times show the listed provider timezone.
                  </Typography>
                  <Chip
                    size="small"
                    label={`${employees.length} provider${employees.length === 1 ? "" : "s"}`}
                    sx={{
                      borderRadius: 999,
                      fontWeight: 600,
                      backgroundColor: calendarAccent,
                      color: calendarAccentContrast,
                    }}
                  />
                </Stack>
              </Box>
            </Stack>

          {!providerDrawerOpen && <AppointmentSelectionSummary selection={appointmentSelection} hasCurrentSelection={hasCurrentSelection} />}

          <Paper
            sx={{
              p: 2,
              mb: 3,
              borderRadius: 2.5,
              border: `1px solid ${calendarBorder}`,
              backgroundColor: calendarSurface,
              backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0) 100%)",
              boxShadow: "0 18px 45px rgba(15,23,42,0.10)",
              width: "100%",
              overflow: "hidden",
              boxSizing: "border-box",
            }}
          >
          {/* Month navigator */}
            <Box
              display="flex"
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 1 }}
            >
              <Button
                onClick={() =>
                  setMonthView(
                    new Date(
                      monthView.getFullYear(),
                      monthView.getMonth() - 1,
                      1
                    )
                  )
                }
                sx={{
                  color: calendarAccent,
                  textTransform: "none",
                  fontWeight: 600,
                  "&:focus-visible": focusRingStyles,
                }}
              >
                ◀
              </Button>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {monthView.toLocaleString("default", {
                  month: "long",
                  year: "numeric",
                })}
              </Typography>
              <Button
                onClick={() =>
                  setMonthView(
                    new Date(
                      monthView.getFullYear(),
                      monthView.getMonth() + 1,
                      1
                    )
                  )
                }
                sx={{
                  color: calendarAccent,
                  textTransform: "none",
                  fontWeight: 600,
                  "&:focus-visible": focusRingStyles,
                }}
              >
                ▶
              </Button>
            </Box>

            {/* Weekdays */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: 0.5,
                mb: 0.5,
              }}
            >
              {["S", "M", "T", "W", "T", "F", "S"].map((d, idx) => (
                <Box key={`${d}-${idx}`} sx={{ textAlign: "center" }}>
                  <Typography variant="caption" color="text.secondary">
                    {d}
                  </Typography>
                </Box>
              ))}
            </Box>

            {/* Month grid with green dots */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: 0.5,
              }}
            >
              {Array.from({ length: firstWeekday(monthView) }).map((_, i) => (
                <Box key={`blank-${i}`} />
              ))}
              {Array.from({ length: daysInMonth(monthView) }).map((_, i) => {
                const dNum = i + 1;
                return dayCell(dNum);
              })}
            </Box>
          </Paper>

          <Box
            ref={timesRef}
            id="times-section"
            role="region"
            aria-label="Available times"
            sx={{
              position: "relative",
              mb: 2,
              width: "100%",
              scrollMarginBottom: scrollMarginValue,
            }}
          >
            <Box
              className="section-header"
              sx={{
                mb: 2,
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 1,
                backgroundColor: calendarSurface,
                border: `1px solid ${calendarBorder}`,
                borderRadius: 999,
                px: 2,
                py: 1,
              }}
            >
              <Typography variant="body2" fontWeight={600} color={calendarText}>
                Showing: {prettyDate(selectedDate) || "—"}
              </Typography>
              <Box
                sx={{
                  height: 4,
                  width: 4,
                  borderRadius: "50%",
                  backgroundColor: alpha(theme.palette.primary.main, 0.6),
                }}
              />
              <Typography variant="body2" fontWeight={700} color={calendarAccent}>
                {isFetchingSlots
                  ? "Loading…"
                  : `${daySlots.length} time${daySlots.length === 1 ? "" : "s"} available`}
              </Typography>
            </Box>

            <TimeListContent />

            <Box
              sx={{
                position: "absolute",
                width: 1,
                height: 1,
                margin: -1,
                padding: 0,
                overflow: "hidden",
                clip: "rect(0 0 0 0)",
                border: 0,
              }}
              aria-live="polite"
            >
              {timeAnnounce}
            </Box>
          </Box>

          <Box
            sx={{
              position: "absolute",
              width: 1,
              height: 1,
              margin: -1,
              padding: 0,
              overflow: "hidden",
              clip: "rect(0 0 0 0)",
              border: 0,
            }}
            aria-live="polite"
          >
            {providerAnnounce}
          </Box>

          {/* Keep the mobile sheets above the calendar dialog. */}
          <SwipeableDrawer
            anchor="bottom"
            open={timeDrawerOpen}
            onOpen={() => { setProviderSheetOpen(false); setTimeSheetOpen(true); }}
            onClose={handleTimeSheetClose}
            disableSwipeToOpen={false}
            keepMounted
            sx={{ zIndex: theme.zIndex.modal + 2 }}
            PaperProps={{
              sx: {
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                maxHeight: "80dvh",
                height: "auto",
                display: "flex",
                flexDirection: "column",
                backgroundColor: pageSurface,
              },
            }}
          >
            <Box
              sx={{
                p: 2,
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
                boxSizing: "border-box",
              }}
              role="dialog"
              aria-label="Choose a time"
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5} flexShrink={0}>
                <Typography variant="h6" fontWeight={800} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  Available times
                </Typography>
                <IconButton aria-label="Close available times" onClick={handleTimeSheetClose} sx={{ color: calendarAccent }}>
                  <CloseIcon />
                </IconButton>
              </Stack>
              <Box
                sx={{
                  flex: "0 1 auto",
                  overflowY: "auto",
                  minHeight: 0,
                  overscrollBehavior: "contain",
                  pb: scrollMarginValue,
                }}
              >
                <TimeListContent variant="drawer" />
              </Box>
            </Box>
          </SwipeableDrawer>

          {/* Inline provider picker */}
          <Collapse in={!!selectedSlot && (!isMobile || (!providerDrawerOpen && Boolean(explicitProvider)))} unmountOnExit>
            <Box
              ref={providersRef}
              tabIndex={-1}
              id="providers-section"
              sx={{
                outline: "none",
                scrollMarginBottom: scrollMarginValue,
              }}
            >
              {renderProviderListContent()}
            </Box>
          </Collapse>

          <SwipeableDrawer
            anchor="bottom"
            open={providerDrawerOpen}
            onOpen={() => { setTimeSheetOpen(false); setProviderSheetOpen(true); }}
            onClose={handleProviderSheetClose}
            disableSwipeToOpen={false}
            keepMounted
            sx={{ zIndex: theme.zIndex.modal + 1 }}
            PaperProps={{
              sx: {
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                maxHeight: "85dvh",
                height: "auto",
                display: "flex",
                flexDirection: "column",
                backgroundColor: pageSurface,
              },
            }}
          >
            <Box
              sx={{
                p: 2,
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
                boxSizing: "border-box",
              }}
              role="dialog"
              aria-label={explicitProvider ? "Selected appointment" : "Choose a provider"}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5} flexShrink={0}>
                <Typography variant="h6" fontWeight={800} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  {explicitProvider ? "Selected appointment" : "Choose a provider"}
                </Typography>
                <IconButton aria-label="Close provider selection" onClick={handleProviderSheetClose} sx={{ color: calendarAccent }}>
                  <CloseIcon />
                </IconButton>
              </Stack>
              <Box
                sx={{
                  flex: "0 1 auto",
                  overflowY: "auto",
                  minHeight: 0,
                  overscrollBehavior: "contain",
                  pb: scrollMarginValue,
                }}
              >
                {providerDrawerOpen && renderProviderListContent({ variant: "drawer" })}
              </Box>
            </Box>
          </SwipeableDrawer>
          </Box>
        </DialogContent>
        {(!calendarEntry || (isMobile && !explicitProvider)) && <DialogActions
          sx={{
            backgroundColor: pageSurface,
            borderTop: `1px solid ${calendarBorder}`,
            py: 2,
            px: { xs: 2, md: 3 },
            gap: 1,
            flexWrap: { xs: "wrap", sm: "nowrap" },
            flex: "0 0 auto",
          }}
        >
          {isMobile && !explicitProvider && <Button
            variant="outlined"
            onClick={() => { setProviderSheetOpen(false); setTimeSheetOpen(true); }}
            sx={{ color: calendarAccent, borderColor: calendarAccent, textTransform: "none" }}
          >
            Select a time
          </Button>}
          {!calendarEntry && <Button onClick={() => setCalendarOpen(false)} sx={{ color: calendarAccent, textTransform: "none" }}>Back</Button>}
        </DialogActions>}
      </Dialog>
  );

  return (
    <ServiceTransactionalShell slug={slug}>
      {details}
      {calendar}
    </ServiceTransactionalShell>
  );
}
