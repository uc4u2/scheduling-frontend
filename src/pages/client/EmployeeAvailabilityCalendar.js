// src/pages/sections/management/EmployeeAvailabilityCalendar.js
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { appointmentPrice } from "../../utils/appointmentCart";
import { formatCurrency } from "../../utils/formatters";
import {
  Box,
  Typography,
  Alert,
  Button,
  CircularProgress,
  IconButton,
  Grid,
  Paper,
  Stack,
  Chip,
  Tooltip,
  SwipeableDrawer,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { ArrowBackIos, ArrowForwardIos, Close as CloseIcon } from "@mui/icons-material";
import { useParams, useNavigate } from "react-router-dom";

import { isEmbeddedTransactionalLocation } from "../../embeddedTransactionalRoutes";
import { api } from "../../utils/api";
import { getUserTimezone } from "../../utils/timezone";
import { isoFromParts } from "../../utils/datetime";
import {
  resolveSeatsLeft,
  slotIsAvailable,
  slotSeatsLabel,
  slotIsFullGroup,
  buildClientBookingKey,
  clientBookedSlot,
  slotSelectionKey,
  slotOccurrenceLabel,
} from "../../utils/bookingSlots";

/* ───────────────── helpers ────────────────── */
const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

const money = (v) => `$${Number(v || 0).toFixed(2)}`;
const AUTO_SELECT_FIRST_TIME = true;
const sheetSafePadding = "calc(env(safe-area-inset-bottom) + 16px)";

const formatYmdForDisplay = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const [year, month, day] = String(dateStr).split("-").map(Number);
    const dt = new Date(year, (month || 1) - 1, day || 1);
    if (Number.isNaN(dt.getTime())) return String(dateStr);
    return dt.toLocaleDateString(undefined, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return String(dateStr);
  }
};

/** Build "cart" JSON for the availability endpoint (filter by date + artist). */
const buildCartPayload = ({ date, artistId = null }) => {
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
        addon_ids: Array.isArray(it.addon_ids) && it.addon_ids.length
          ? it.addon_ids
          : Array.isArray(it.addons)
          ? it.addons.map((a) => a && a.id).filter(Boolean)
          : [],
      }));
    return JSON.stringify(filtered);
  } catch (e) {
    return "[]";
  }
};

/* ───────────────── component ───────────────── */
export default function EmployeeAvailabilityCalendar({
  companySlug: companySlugProp,
  artistId: artistIdProp,
  serviceId: serviceIdProp,
  departmentId: departmentIdProp,
  serviceName,
  providerTimezone,
  onSlotSelect, // optional callback({ date, start_time, timezone })
  managerDraftItems = null, // local manager draft, never the customer basket
  initialManagerSlot = null,
  validateSlotOnly = false,
  renderSelectionActions,
  renderSelectionSummary,
  selectionCartKey = "",
  autoSelectFirstTime = AUTO_SELECT_FIRST_TIME,
  autoScrollToTimes = false,
}) {
  const params = useParams();
  const navigate = useNavigate();
  const userTz = getUserTimezone();

  const companySlug = companySlugProp || params.slug;
  const artistId = artistIdProp || params.employeeId || params.artistId;
  const serviceId = serviceIdProp || params.serviceId;
  const departmentId = departmentIdProp || params.departmentId || "";

  /* ------------ state ------------ */
  const preferred = managerDraftItems && initialManagerSlot;
  const [monthView, setMonthView] = useState(() => {
    if (preferred) return new Date(preferred.localDate + "T12:00:00");
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => preferred?.localDate || ymd(new Date()));
  const [debouncedDate, setDebouncedDate] = useState(selectedDate);
  const initialChoice = useRef(preferred);
  const [slots, setSlots] = useState([]); // availability for selected day
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [err, setErr] = useState("");
  const [slotWarning, setSlotWarning] = useState("");
  const [availableMap, setAvailableMap] = useState({});
  const cacheRef = useRef(new Map());
  const inflightRef = useRef(new Map());
  const monthCacheRef = useRef(new Map());
  const [explicitTime, setExplicitTime] = useState("");
  const [selectedTime, setSelectedTime] = useState(""); // canonical slot identity
  const [saving, setSaving] = useState(false);
  const [loadedPrice, setPriceInfo] = useState(null);
  const priceKey = [companySlug, artistId, serviceId].join("/");
  const priceInfo = loadedPrice?.key === priceKey ? loadedPrice : null;
  const [timeSheetOpen, setTimeSheetOpen] = useState(false);
  const [timeAnnounce, setTimeAnnounce] = useState("");
  const [clientBookedSet, setClientBookedSet] = useState(new Set());
  const dayLoading = loading || selectedDate !== debouncedDate;
  const timesRef = useRef(null);
  const openedTimeDateRef = useRef(null);
  const actionsRef = useRef(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  // A fixed drawer in a full-height booking frame can open below the host viewport.
  const inlineTimes = isMobile && !managerDraftItems && isEmbeddedTransactionalLocation(window.location);
  const accentColor = managerDraftItems ? theme.palette.primary.main : "var(--page-calendar-accent, var(--page-btn-bg, var(--sched-primary)))";
  const accentContrast = managerDraftItems ? theme.palette.primary.contrastText : "var(--page-calendar-accent-contrast, var(--page-btn-color, #ffffff))";
  const borderColor = "var(--page-border-color, rgba(15,23,42,0.12))";
  const focusColor = "var(--page-focus-ring, var(--page-btn-bg, var(--sched-primary)))";
  const softBg = "var(--page-btn-bg-soft, rgba(15,23,42,0.12))";
  const bodyColor = "var(--page-body-color, inherit)";
  const surfaceColor = "var(--page-calendar-surface, var(--page-surface-bg, var(--page-card-bg, var(--page-secondary-bg, #ffffff))))";
  const buttonShadow = "var(--page-btn-shadow, 0 16px 32px rgba(15,23,42,0.16))";
  const buttonShadowHover = "var(--page-btn-shadow-hover, 0 20px 40px rgba(15,23,42,0.2))";
  const focusRing = {
    outline: `2px solid ${focusColor}`,
    outlineOffset: 2,
  };
  const primaryButtonSx = {
    backgroundColor: accentColor,
    color: accentContrast,
    textTransform: "none",
    fontWeight: 700,
    borderRadius: "var(--page-btn-radius, 6px)",
    boxShadow: buttonShadow,
    "&:hover": {
      backgroundColor: `var(--page-btn-bg-hover, ${accentColor})`,
      color: accentContrast,
      boxShadow: buttonShadowHover,
    },
    "&:focus-visible": focusRing,
  };
  const linkButtonSx = {
    color: accentColor,
    textTransform: "none",
    fontWeight: 600,
    "&:focus-visible": focusRing,
  };
  const infoAlertSx = {
    backgroundColor: surfaceColor,
    color: bodyColor,
    border: `1px solid ${borderColor}`,
    "& .MuiAlert-icon": { color: accentColor },
  };
  const timeChipSx = (selected, variant = "inline") => ({
    borderRadius: 1,
    textTransform: "none",
    fontWeight: 700,
    border: `1px solid ${selected ? accentColor : borderColor}`,
    backgroundColor: selected ? accentColor : "transparent",
    color: selected ? accentContrast : bodyColor,
    px: 2,
    width: variant === "drawer" ? "100%" : "auto",
    justifyContent: variant === "drawer" ? "center" : "flex-start",
    boxShadow: selected ? buttonShadow : "none",
    transition: "all .2s ease",
    "&:hover": {
      backgroundColor: selected ? accentColor : softBg,
      borderColor: accentColor,
    },
    "&:focus-visible": focusRing,
  });
  const displayTimezone =
    slots.find((s) => s?.timezone)?.timezone ||
    providerTimezone ||
    priceInfo?.timezone ||
    userTz ||
    "UTC";

  /* ------------ load day slots when selection changes ------------ */
  useEffect(() => {
    if (!selectedDate) return;
    const handle = setTimeout(() => setDebouncedDate(selectedDate), 300);
    return () => clearTimeout(handle);
  }, [selectedDate]);

  useEffect(() => {
    if (!companySlug || !artistId || !serviceId || !debouncedDate) return;
    let active = true;

    const cacheKey = `${companySlug}|${serviceId}|${artistId}|${debouncedDate}|${selectionCartKey}`;
    const now = Date.now();
    const cached = cacheRef.current.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      setSlots(cached.data || []);
      setSelectedTime((prev) =>
        (cached.data || []).some((s) => slotSelectionKey(s) === prev) ? prev : ""
      );
      setLoading(false);
      setHasLoadedOnce(true);
      return;
    }

    const inflight = inflightRef.current.get(cacheKey);
    if (inflight) {
      setLoading(true);
      inflight
        .then((data) => {
          if (!active) return;
          setSlots(data || []);
          setSelectedTime((prev) =>
            (data || []).some((s) => slotSelectionKey(s) === prev) ? prev : ""
          );
        })
        .catch(() => {
          if (!active) return;
          setErr("Unable to load availability.");
          setSlots([]);
        })
        .finally(() => {
          if (!active) return;
          setLoading(false);
          setHasLoadedOnce(true);
        });
      return () => { active = false; };
    }

    const run = (async () => {
      try {
        setLoading(true);
        setErr("");
        setSlots([]);

        // Fetch day availability for this artist/service/date
        const cartJSON = managerDraftItems
          ? JSON.stringify(managerDraftItems.filter(item => item.date === debouncedDate && String(item.artist_id) === String(artistId)))
          : buildCartPayload({ date: debouncedDate, artistId });
        const { data } = await api.get(`/public/${companySlug}/availability`, {
          params: {
            artist_id: artistId,
            service_id: serviceId,
            date: debouncedDate,
            timezone: userTz,
            explicit_only: 1,
            respect_rows: 1,
            cart: cartJSON || undefined,
            department_id: departmentId || undefined,
          },
          noCompanyHeader: true,
          noAuth: true,
        });

        const sourceSlots = Array.isArray(data?.slots) ? data.slots : [];
        const daySlots = sourceSlots.filter((slot) => slotIsAvailable(slot));

        // Optional: pull simple pricing from your public service endpoint if you have it
        if (!priceInfo && !validateSlotOnly) {
          try {
            const svc = await api.get(`/public/${companySlug}/service/${serviceId}`, {
              noCompanyHeader: true,
              noAuth: true,
            });
            if (active) setPriceInfo({
              key: priceKey,
              name: svc.data?.name,
              base_price: managerDraftItems ? svc.data?.base_price : appointmentPrice(svc.data, { id: artistId }),
              providerPricing: !managerDraftItems && !!svc.data?.provider_prices,
            });
          } catch {
            // ignore
          }
        }

        return daySlots;
      } catch {
        return null;
      }
    })();

    inflightRef.current.set(cacheKey, run);
    run
      .then((data) => {
        if (!active) return;
        if (data === null) {
          setErr("Unable to load availability.");
          setSlots([]);
          return;
        }
        setSlots(data);
        setSelectedTime((prev) =>
          data.some((s) => slotSelectionKey(s) === prev) ? prev : ""
        );
        setAvailableMap((prev) => ({
          ...prev,
          [debouncedDate]: data.length > 0,
        }));
        cacheRef.current.set(cacheKey, {
          data,
          expiresAt: Date.now() + 60_000,
        });
      })
      .finally(() => {
        inflightRef.current.delete(cacheKey);
        if (!active) return;
        setLoading(false);
        setHasLoadedOnce(true);
      });
    return () => { active = false; };
  }, [companySlug, artistId, serviceId, departmentId, debouncedDate, userTz, selectionCartKey, priceKey, validateSlotOnly]);

  useEffect(() => {
    if (managerDraftItems) return;
    const token = localStorage.getItem("token");
    if (!token) {
      setClientBookedSet(new Set());
      return;
    }
    api
      .get("/api/client/bookings", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        const list = res.data?.bookings || res.data || [];
        const next = new Set();
        list.forEach((b) => {
          if (!b?.service_id || !b?.recruiter_id || !b?.date || !b?.start_time) return;
          next.add(
            buildClientBookingKey(b.service_id, b.recruiter_id, b.date, b.start_time, b.start_utc)
          );
        });
        setClientBookedSet(next);
      })
      .catch(() => setClientBookedSet(new Set()));
  }, []);

  useEffect(() => {
    const label = formatYmdForDisplay(slots[0]?.date || selectedDate);
    setTimeAnnounce(
      slots.length
        ? `${slots.length} slot${slots.length === 1 ? "" : "s"} available${
            label && label !== "—" ? ` on ${label}` : ""
          }`
        : "No slots for this day"
    );

    if (loading || selectedDate !== debouncedDate) return;

    if (initialChoice.current && typeof onSlotSelect === "function") {
      const hint = initialChoice.current;
      initialChoice.current = null;
      const match = slots.find(slot => String(slot.availability_id ?? slot.id) === String(hint.availability_id) &&
        Date.parse(slot.start_utc) === Date.parse(hint.startISO) && slot.timezone === hint.tz &&
        slot.date === hint.localDate && !slotIsFullGroup(slot));
      if (match) {
        const key = slotSelectionKey(match);
        setSelectedTime(key);
        setExplicitTime(key);
        openedTimeDateRef.current = selectedDate;
        onSlotSelect(choiceFromSlot(match));
        return;
      }
      setSlotWarning("The selected time is no longer available for this service. Choose another time.");
    }
    if (validateSlotOnly || !slots.length) return;
    if (autoSelectFirstTime && !selectedTime) {
      setSelectedTime(slotSelectionKey(slots[0]));
    }

    if (isMobile && !inlineTimes) {
      if (openedTimeDateRef.current !== selectedDate) {
        openedTimeDateRef.current = selectedDate;
        setTimeSheetOpen(true);
      }
      return;
    }

    if ((autoScrollToTimes || inlineTimes) && timesRef.current) {
      window.requestAnimationFrame(() => {
        timesRef.current.scrollIntoView({ behavior: inlineTimes ? "auto" : "smooth", block: inlineTimes ? "nearest" : "start" });
        const firstBtn = timesRef.current.querySelector(
          "button[data-time-chip='1']"
        );
        firstBtn?.focus({ preventScroll: true });
      });
    }
  }, [slots, selectedDate, debouncedDate, loading, isMobile, inlineTimes, selectedTime, autoSelectFirstTime, autoScrollToTimes, validateSlotOnly]);

  /* ------------ handlers ------------ */
  const goPrevMonth = () =>
    setMonthView(new Date(monthView.getFullYear(), monthView.getMonth() - 1, 1));
  const goNextMonth = () =>
    setMonthView(new Date(monthView.getFullYear(), monthView.getMonth() + 1, 1));

  const handleDateSelect = useCallback(
    (ymdValue) => {
      initialChoice.current = null;
      setSlotWarning("");
      setSelectedDate(ymdValue);
      setSelectedTime("");
      setExplicitTime("");
      if (isMobile && !inlineTimes) {
        openedTimeDateRef.current = ymdValue;
        setTimeSheetOpen(true);
      }
    },
    [isMobile, inlineTimes]
  );

  const daysInMonth = (view) =>
    new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

  const firstWeekday = (view) =>
    new Date(view.getFullYear(), view.getMonth(), 1).getDay(); // 0-Sun

  const buildMonthKey = (d) =>
    `${companySlug || "?"}|${artistId || "?"}|${serviceId || "all"}|${d.getFullYear()}-${String(
      d.getMonth() + 1
    ).padStart(2, "0")}`;

  const prefetchMonthAvailability = useCallback(
    async (monthDate) => {
      if (!companySlug || !artistId) return;
      const monthKey = buildMonthKey(monthDate);
      if (monthCacheRef.current.has(monthKey)) {
        const cached = monthCacheRef.current.get(monthKey);
        if (cached && typeof cached === "object") {
          setAvailableMap((prev) => ({ ...prev, ...cached }));
        }
        return;
      }

      try {
        const { data } = await api.get(
          `/public/${companySlug}/availability-by-artist/${artistId}`,
          { params: { service_id: serviceId }, noCompanyHeader: true, noAuth: true }
        );
        const slotsRaw = Array.isArray(data?.slots)
          ? data.slots
          : Array.isArray(data)
          ? data
          : [];
        const monthMap = {};
        const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
        const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
        const startKey = ymd(monthStart);
        const endKey = ymd(monthEnd);

        for (const s of slotsRaw) {
          const slotServiceId = s.service_id ?? s.serviceId ?? null;
          if (serviceId && slotServiceId && String(slotServiceId) !== String(serviceId)) continue;
          const dateKey = s.date;
          if (!dateKey || dateKey < startKey || dateKey > endKey) continue;
          const mode = (s.mode || "one_to_one").toString().toLowerCase();
          const seatsLeft = resolveSeatsLeft(s);
          const available =
            mode === "group"
              ? Number.isFinite(seatsLeft)
                ? seatsLeft > 0
                : s.type !== "booked"
              : s.type !== "booked";
          if (available) monthMap[dateKey] = true;
        }

        monthCacheRef.current.set(monthKey, monthMap);
        setAvailableMap((prev) => ({ ...prev, ...monthMap }));
      } catch {
        // ignore
      }
    },
    [companySlug, artistId, serviceId]
  );

  useEffect(() => {
    if (!monthView || validateSlotOnly) return;
    prefetchMonthAvailability(monthView);
  }, [monthView, prefetchMonthAvailability, validateSlotOnly]);

  useEffect(() => {
    monthCacheRef.current.clear();
    setAvailableMap({});
  }, [companySlug, artistId, serviceId]);

  const dayCell = (dNum) => {
    const d = new Date(monthView.getFullYear(), monthView.getMonth(), dNum);
    const ymdStr = ymd(d);
    const isPast = d < new Date(new Date().setHours(0, 0, 0, 0));
    const isSelected = selectedDate === ymdStr;
    const hasAvail = availableMap[ymdStr] === true;

    return (
      <Box
        component="button"
        type="button"
        disabled={isPast}
        aria-label={`${d.toLocaleDateString(undefined, {
          month: "long",
          day: "numeric",
          year: "numeric",
        })}${hasAvail ? ", availability available" : ""}`}
        aria-pressed={isSelected}
        key={dNum}
        sx={{
          width: "100%",
          minWidth: 0,
          appearance: "none",
          font: "inherit",
          p: 0.75,
          textAlign: "center",
          cursor: isPast ? "default" : "pointer",
          borderRadius: 1,
          border: "1px solid",
          borderColor: isSelected ? accentColor : borderColor,
          bgcolor: isSelected ? accentColor : hasAvail ? softBg : "transparent",
          color: isSelected ? accentContrast : isPast ? "text.disabled" : bodyColor,
          transition: "all .15s ease",
          "&:hover": {
            bgcolor: isPast ? "transparent" : isSelected ? accentColor : softBg,
          },
          "&:focus-visible": focusRing,
        }}
        onClick={() => handleDateSelect(ymdStr)}
      >
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5 }}>
          <span>{dNum}</span>
          {hasAvail && (
            <Box
              sx={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                backgroundColor: accentColor,
              }}
            />
          )}
        </Box>
      </Box>
    );
  };

  const choiceFromSlot = (matchedSlot) => {
    if (!matchedSlot || !slotIsAvailable(matchedSlot)) return null;
    return {
      date: matchedSlot.date || selectedDate,
      start_time: matchedSlot.start_time,
      end_time: matchedSlot?.end_time || null,
      start_utc: matchedSlot?.start_utc || null,
      end_utc: matchedSlot?.end_utc || null,
      availability_id:
        matchedSlot?.availability_id ??
        matchedSlot?.id ??
        null,
      timezone:
        matchedSlot?.timezone ||
        displayTimezone ||
        userTz,
    };
  };

  const selectedChoice = () => selectedDate && selectedTime
    ? choiceFromSlot(slots.find(s => slotSelectionKey(s) === selectedTime)) : null;

  const confirmSelection = async () => {
    const chosen = selectedChoice();
    if (!chosen) return;
    if (typeof onSlotSelect === "function") {
      onSlotSelect(chosen);
      return;
    }

    // Default navigation to public booking page (manager-side preview flows can override via onSlotSelect)
    setSaving(true);
    try {
      const params = new URLSearchParams({
        employee_id: String(artistId),
        service_id: String(serviceId),
        date: chosen.date,
        start_time: chosen.start_time,
      });
      if (chosen.end_time) params.set("end_time", chosen.end_time);
      if (chosen.start_utc) params.set("start_utc", chosen.start_utc);
      if (chosen.end_utc) params.set("end_utc", chosen.end_utc);
      if (chosen.availability_id) params.set("availability_id", String(chosen.availability_id));
      if (chosen.timezone) params.set("timezone", chosen.timezone);
      navigate(
        `/${companySlug}/book?${params.toString()}`
      );
    } finally {
      setSaving(false);
    }
  };

  /* ------------ UI guards ------------ */
  if (validateSlotOnly) {
    if (err || slotWarning) return <Alert severity="warning">{err || slotWarning}</Alert>;
    return loading ? <Typography role="status" variant="body2">Checking availability…</Typography> : null;
  }
  if (loading && !hasLoadedOnce)
    return (
      <Box p={3} textAlign="center">
        <CircularProgress />
      </Box>
    );

  if (err)
    return (
      <Box p={3}>
        <Alert severity="error">{err}</Alert>
      </Box>
    );

  /* ------------ header / context ------------ */

  const handleTimeSheetClose = () => {
    openedTimeDateRef.current = selectedDate;
    setTimeSheetOpen(false);
  };

  const renderTimeButtons = (variant = "inline") => (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        gap: 1,
        mb: variant === "inline" ? 3 : 0,
        justifyContent: variant === "inline" ? "center" : "flex-start",
      }}
    >
      {slots.map((s, idx) => {
        const slotKey = slotSelectionKey(s);
        const label = (s.start_time || "") + slotOccurrenceLabel(s.start_utc, s.timezone || displayTimezone);
        const seatsLeft = resolveSeatsLeft(s);
        const isFullGroup = slotIsFullGroup(s);
        const seatsLabel = slotSeatsLabel(s);
        const alreadyBooked = clientBookedSlot(
          clientBookedSet,
          serviceId,
          artistId,
          selectedDate,
          s.start_time,
          s.start_utc
        );

        return (
          <Button
            key={slotKey}
            variant={selectedTime === slotKey ? "contained" : "outlined"}
            size="small"
            onClick={() => {
              if (isFullGroup || alreadyBooked) return;
              setSelectedTime(slotKey);
              setExplicitTime(slotKey);
              if (isMobile || managerDraftItems) {
                handleTimeSheetClose();
              }
              if (managerDraftItems && typeof onSlotSelect === "function") {
                const choice = choiceFromSlot(s);
                if (choice) onSlotSelect(choice);
              }
            }}
            disabled={isFullGroup || alreadyBooked}
            data-time-chip={idx === 0 ? "1" : undefined}
            fullWidth={variant === "drawer"}
            sx={{
              textTransform: "none",
              fontWeight: 600,
              borderRadius: 1,
              border: `1px solid ${selectedTime === slotKey ? accentColor : borderColor}`,
              backgroundColor: selectedTime === slotKey ? accentColor : "transparent",
              color: selectedTime === slotKey ? accentContrast : bodyColor,
              px: 2,
              justifyContent: variant === "drawer" ? "center" : "flex-start",
              boxShadow: selectedTime === slotKey ? buttonShadow : "none",
              transition: "all .2s ease",
              "&:hover": {
                backgroundColor: selectedTime === slotKey ? accentColor : softBg,
                borderColor: accentColor,
              },
              "&:focus-visible": focusRing,
            }}
          >
            {label}
            {s.mode === "group" && seatsLabel ? seatsLabel : ""}
            {alreadyBooked ? " • booked" : ""}
          </Button>
        );
      })}
    </Box>
  );

  const disp = { date: formatYmdForDisplay(slots[0]?.date || selectedDate) };
  const svcName = serviceName || priceInfo?.name || "Selected Service";
  const currentChoice = !dayLoading && explicitTime === selectedTime ? selectedChoice() : null;

  /* ------------ JSX ------------ */
  return (
    <Box
      p={{ xs: 0, md: 1 }}
      sx={{ width: "100%", minWidth: 0, boxSizing: "border-box", overflowX: "clip" }}
    >
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2, md: 3 },
          borderRadius: 1,
          border: `1px solid ${borderColor}`,
          background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(255,246,248,0.98) 100%)",
          boxShadow: "var(--page-card-shadow, 0 20px 48px rgba(124,72,92,0.08))",
          maxWidth: 860,
          width: "100%",
          minWidth: 0,
          boxSizing: "border-box",
          overflow: "hidden",
          mx: "auto",
        }}
      >
        <Stack
          direction="column"
          alignItems="center"
          justifyContent="center"
          spacing={1.5}
          sx={{ mb: 2, textAlign: "center" }}
        >
          <Box>
            <Typography variant="h5" fontWeight={800} gutterBottom>
              Choose a time — {svcName}
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent="center"
              flexWrap="wrap"
            >
              <Chip
                size="small"
                label={`TZ: ${displayTimezone}`}
                sx={{
                  borderRadius: 1,
                  fontWeight: 500,
                  backgroundColor: softBg,
                  color: bodyColor,
                  px: 0.5,
                }}
              />
              {priceInfo?.base_price != null && (
                <Chip
                  size="small"
                  label={priceInfo.providerPricing ? formatCurrency(priceInfo.base_price) : "Base " + money(priceInfo.base_price)}
                  sx={{
                    borderRadius: 1,
                    fontWeight: 600,
                    backgroundColor: accentColor,
                    color: accentContrast,
                  }}
                />
              )}
              {dayLoading ? (
                <Chip
                  size="small"
                  label="Checking selected day…"
                  sx={{
                    borderRadius: 1,
                    fontWeight: 500,
                    backgroundColor: softBg,
                    color: bodyColor,
                  }}
                />
              ) : slots.length > 0 ? (
                <Chip
                  size="small"
                  label={`${slots.length} slot(s) today`}
                  sx={{
                    borderRadius: 1,
                    fontWeight: 500,
                    backgroundColor: softBg,
                    color: bodyColor,
                  }}
                />
              ) : (
                <Chip
                  size="small"
                  label="No slots for selected day"
                  sx={{
                    borderRadius: 1,
                    fontWeight: 500,
                    backgroundColor: softBg,
                    color: bodyColor,
                  }}
                />
              )}
            </Stack>
          </Box>

        </Stack>

      {/* ── Month navigation & grid ─────────────────────────── */}
      <Paper
        sx={{
          p: 2,
          mb: 2.5,
          borderRadius: 1,
          border: `1px solid ${borderColor}`,
          backgroundColor: surfaceColor,
          backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 100%)",
          boxShadow: "0 18px 45px rgba(15,23,42,0.10)",
        }}
      >
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <IconButton
            onClick={goPrevMonth}
            aria-label="Previous month"
            sx={{ color: accentColor, "&:focus-visible": focusRing }}
          >
            <ArrowBackIos fontSize="small" />
          </IconButton>
          <Typography variant="subtitle1" fontWeight={700}>
            {monthView.toLocaleString("default", { month: "long", year: "numeric" })}
          </Typography>
          <IconButton
            onClick={goNextMonth}
            aria-label="Next month"
            sx={{ color: accentColor, "&:focus-visible": focusRing }}
          >
            <ArrowForwardIos fontSize="small" />
          </IconButton>
        </Box>

        <Grid container spacing={0.75} sx={{ mt: 1, maxWidth: 680, mx: "auto" }}>
          {["S", "M", "T", "W", "T", "F", "S"].map((d, idx) => (
            <Grid item xs={12 / 7} key={`${d}-${idx}`} sx={{ textAlign: "center" }}>
              <Typography variant="caption" color="text.secondary">
                {d}
              </Typography>
            </Grid>
          ))}

          {/* blank cells before 1st */}
          {[...Array(firstWeekday(monthView)).keys()].map((i) => (
            <Grid item xs={12 / 7} key={`blank-${i}`} />
          ))}

          {/* days */}
          {[...Array(daysInMonth(monthView)).keys()].map((i) => (
            <Grid item xs={12 / 7} key={i + 1}>
              {dayCell(i + 1)}
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* ── time slots ─────────────────────────── */}
      <Typography variant="subtitle1" gutterBottom sx={{ textAlign: "center", fontWeight: 700 }}>
        {disp.date !== "—" ? `Available times for ${disp.date}` : "Select a date above"}
      </Typography>

      {dayLoading ? (
        <Box
          role="status"
          aria-live="polite"
          sx={{ minHeight: 72, display: "grid", placeItems: "center", mb: 2 }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <CircularProgress size={20} />
            <Typography variant="body2">Checking this day…</Typography>
          </Stack>
        </Box>
      ) : slots.length === 0 && (
        <Alert severity="info" sx={{ mb: 2, ...infoAlertSx, maxWidth: 520, mx: "auto" }}>
          No free slots for this day.
        </Alert>
      )}

      {slotWarning && <Alert severity="warning">{slotWarning}</Alert>}
      <Box ref={timesRef} sx={{ display: dayLoading ? "none" : "flex", justifyContent: "center" }}>
        <Box sx={{ maxWidth: 680 }}>{renderTimeButtons()}</Box>
      </Box>

      <Box
        sx={{
          position: "absolute",
          width: "1px",
          height: "1px",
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

        {!inlineTimes && <SwipeableDrawer
          anchor="bottom"
          open={timeSheetOpen && (!managerDraftItems || isMobile)}
          onOpen={() => { if (!managerDraftItems || isMobile) setTimeSheetOpen(true); }}
          onClose={handleTimeSheetClose}
          disableSwipeToOpen={Boolean(managerDraftItems && !isMobile)}
          keepMounted
          SlideProps={{
            onExited: () => {
              if (actionsRef.current) actionsRef.current.scrollIntoView({ block: "nearest" });
            },
          }}
          PaperProps={{
            sx: {
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              maxHeight: "80dvh",
              height: "auto",
              minWidth: 0,
              backgroundColor: surfaceColor,
              display: "flex",
              flexDirection: "column",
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
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              mb={1.5}
              flexShrink={0}
            >
              <Typography variant="h6" fontWeight={800} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                Select a time
              </Typography>
              <IconButton
                aria-label="Close available times"
                onClick={handleTimeSheetClose}
                sx={{ color: accentColor, "&:focus-visible": focusRing }}
              >
                <CloseIcon />
              </IconButton>
            </Stack>
            <Box
              sx={{
                flex: 1,
                overflowY: "auto",
                minHeight: 0,
                overscrollBehavior: "contain",
                pb: sheetSafePadding,
              }}
            >
              {dayLoading ? <Typography>Checking this day…</Typography> :
                slots.length ? renderTimeButtons("drawer") : <Typography>No free slots for this day.</Typography>}
            </Box>
          </Box>
        </SwipeableDrawer>}

        {renderSelectionActions && currentChoice && <Box ref={actionsRef}>
          {renderSelectionActions(currentChoice, () => { setExplicitTime(""); setSelectedTime(""); setTimeSheetOpen(false); })}
        </Box>}
        {renderSelectionSummary?.(Boolean(currentChoice))}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems="center" justifyContent="center">
          {!managerDraftItems && !renderSelectionActions && <Button
            variant="contained"
            disabled={saving || dayLoading || !selectedTime}
            onClick={confirmSelection}
            fullWidth={isMobile}
            sx={primaryButtonSx}
          >
            {saving ? "Opening…" : "Continue"}
          </Button>}
          {!managerDraftItems && <Button
            onClick={() => navigate(-1)}
            variant="text"
            fullWidth={isMobile}
            sx={linkButtonSx}
          >
            Back
          </Button>}
        </Stack>
      </Paper>
    </Box>
  );
}
