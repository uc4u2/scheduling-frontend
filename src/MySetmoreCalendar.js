import { useBookingDialog, useBookingSurface, sheet } from "./components/signature/BookingSurfaces";
// src/pages/sections/MySetmoreCalendar.js
// UI decisions:
// - Use theme tokens for all calendar colors and surfaces (no hard-coded hex in renderers).
// - Provide a clear header + unified toolbar for enterprise layout with responsive stacking.
// - Keep all data logic untouched; only UI composition and styling were adjusted.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import luxonPlugin from "@fullcalendar/luxon3";
import AvailabilityEditor from "./components/booking/AvailabilityEditor";
import { durationLabel } from "./components/booking/calendarPresentation";
import BookingCalendar, { SlotActions, EventLabel, useCalendarView } from "./components/booking/BookingCalendar";
import { calendarDateKey } from "./utils/bookingCheckout";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import {
  Box,
  Paper,
  Typography,
  Stack,
  Chip,
  Alert,
  Button,
  Collapse,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  GlobalStyles,
  FormControl,
  Select,
  MenuItem,
  InputLabel,

  Snackbar,
  TextField,
  Menu,
  useMediaQuery,
  Drawer,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import moment from "moment-timezone";
import api from "./utils/api";

// timezone-safe helpers (paths you confirmed)
import { formatSlot } from "./utils/timezone-wrapper";
import { isoFromParts } from "./utils/datetime";
import { availabilityFeedback, postEmployeeAvailabilityAction } from "./utils/availabilityFeedback";
import { useTranslation } from "react-i18next";

/**
 * Enterprise Setmore-style calendar for the CURRENT EMPLOYEE.
 * Data source: /recruiter/calendar?view=fragments (availability fragments only).
 * Adds employee-side actions if manager permitted in /api/employee/permissions.
 */
export default function MySetmoreCalendar({ token, initialDate, permissions = {}, onAddAvailability }) {
  const surface = useBookingSurface();
  const dialog = useBookingDialog();
  const { t } = useTranslation();
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down("sm"));
  const calRef = useRef(null);

  const [events, setEvents] = useState([]);
  const [overlayEvents, setOverlayEvents] = useState([]);
  const [selectedDate, setSelectedDate] = useState(initialDate || moment().format("YYYY-MM-DD"));
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // Pro options
  const [calendarView, setCalendarView] = useCalendarView("personal", permissions, isSmDown);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actionSlot, setActionSlot] = useState(null);
  const [blocking, setBlocking] = useState(false);
  const granularity = "00:30:00";
  const timeFmt12h = isSmDown;
  const showWeekends = true;
  const workHoursOnly = false;
  const compactDensity = false;
  const [statusFilter, setStatusFilter] = useState([]); // [] = both; or ["available"], ["booked"]
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [appointmentAction, setAppointmentAction] = useState(null);
  const [appointmentSaving, setAppointmentSaving] = useState(false);
  const viewerTz =
    localStorage.getItem("timezone") ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "UTC";

  const [zone, setZone] = useState(viewerTz);
  const ui = useMemo(() => {
    const { palette, shape } = theme;
    return {
      radius: shape.borderRadius,
      availability: {
        bg: alpha(palette.success.light, 0.22),
        border: palette.success.main,
        text: palette.success.dark,
      },
      reserved: {
        bg: alpha(palette.error.light, 0.22),
        border: palette.error.main,
        text: palette.error.dark,
      },
      meeting: {
        bg: alpha(palette.info.light, 0.28),
        border: palette.info.main,
        text: palette.info.dark,
      },
      appointment: {
        bg: alpha(palette.primary.light, 0.2),
        border: palette.primary.main,
        text: palette.primary.dark,
      },
      candidate: {
        bg: alpha(palette.secondary.light, 0.22),
        border: palette.secondary.main,
        text: palette.secondary.dark,
      },
      leave: {
        bg: alpha(palette.grey[300], 0.7),
        border: palette.grey[400],
        text: palette.text.primary,
      },
      surface: {
        card: palette.background.paper,
        muted: palette.action.hover,
      },
    };
  }, [theme]);

  // ---------- permissions ----------
  const canCloseSlots = permissions.can_close_slots === true;
  const canEditAvailability = permissions.can_edit_availability === true;
  const isManager = permissions.is_manager === true;
  const isProtected = useCallback(slot => slot.protected || (slot.created_by_manager && !isManager), [isManager]);
  const canChangeSlot = slot => canEditAvailability && slot?.__status === "available" &&
    !isProtected(slot) && Boolean(availabilityIdFromEvent(slot));

  // ---------- normalize event to tz-safe UI slot ----------
  const toUiSlot = (raw) => {
    const tz = raw.timezone || viewerTz;

    // Preserve the API instant through repeated local hours. Keep local parts for writes.
    const startHH = (raw.start_time || "").slice(0, 5);
    const endHH   = (raw.end_time || "").slice(0, 5);

    const startDisp = formatSlot({ date: raw.date, start_time: startHH, timezone: tz });
    const endDisp   = endHH ? formatSlot({ date: raw.date, start_time: endHH, timezone: tz }) : null;

    const startISO = raw.start || startDisp?.iso || isoFromParts(raw.date, startHH, tz);
    const endISO   = raw.end || endDisp?.iso   || (endHH ? isoFromParts(raw.date, endHH, tz) : startISO);

    const startLabel = timeFmt12h
      ? moment.tz(startISO, tz).format("h:mma")
      : moment.tz(startISO, tz).format("HH:mm");
    const endLabel = timeFmt12h
      ? moment.tz(endISO, tz).format("h:mma")
      : moment.tz(endISO, tz).format("HH:mm");

    // 🔒 IMPORTANT: keep day filtering tied to server-local date
    const dateLocal = raw.date; // <— this fixes the “0 slot(s)” issue

    return {
      ...raw,
      tz,
      startISO,
      endISO,
      localDate: raw.date, // send this exact date back to the server
      startHH,
      endHH,
      dateLocal,
      startLabel,
      endLabel,
      __status: raw.booked ? "booked" : "available",
      service_name: raw.service_name || "",
      created_by_manager: !!raw.created_by_manager,
      meeting_title: raw.meeting_title || raw.description || "",
      meeting_link: raw.meeting_link || "",
    };
  };

  // ---------- load events ----------
  const firstLoad = useRef(true);
  const currentRequest = useRef(0);
  const fetchEvents = async () => {
    if (!token) return;
    const request = ++currentRequest.current;
    setLoading(true);
    try {
      const [dataRes, overlayRes] = await Promise.all([
        api.get("/recruiter/calendar", {
          params: { view: "fragments" },
        }),
        api.get("/my-availability"),
      ]);

      if (request !== currentRequest.current) return;
      const data = dataRes?.data || {};
      const overlayData = overlayRes?.data || {};

      const normalized = (data.events || [])
        .filter((e) => e.type === "availability")
        .map(toUiSlot);

      const calendarZone = normalized[0]?.tz || overlayData.appointment_blocks?.[0]?.timezone ||
        overlayData.available_slots?.[0]?.timezone || viewerTz;
      setZone(calendarZone);
      if (firstLoad.current && !initialDate) setSelectedDate(calendarDateKey(new Date(), calendarZone));
      firstLoad.current = false;
      setEvents(normalized);
      const appointments = overlayData.appointment_blocks || [];
      const candidates = overlayData.candidate_blocks || [];
      const leaves = overlayData.leave_blocks || [];

      const overlays = [
        ...appointments.map((a) => ({
          id: `appt-${String(a.id).replace(/^appt-/, "")}`,
          title: a.service_name || a.candidate_name || "Client Booking",
          start: a.start,
          end: a.end,
          backgroundColor: alpha(theme.palette.primary.main, 0.09),
          borderColor: theme.palette.primary.main,
          textColor: ui.appointment.text,
          editable: false,
          classNames: ["overlay-appointment"],
          extendedProps: {
            __kind: "appointment",
            appointment_id: String(a.id).replace(/^appt-/, ""),
            candidate_name: a.candidate_name,
            candidate_email: a.candidate_email,
            meeting_link: a.meeting_link,
            service_name: a.service_name,
            service_duration_minutes: a.service_duration_minutes,
            service_price: a.service_price,
            payment_status: a.payment_status,
            paid_amount: a.paid_amount,
            notes: a.notes,
          },
        })),
        ...candidates.map((c) => ({
          id: `cand-${String(c.id).replace(/^cand-/, "")}`,
          title: c.candidate_name || "Candidate Booking",
          start: c.start,
          end: c.end,
          backgroundColor: ui.candidate.bg,
          borderColor: ui.candidate.border,
          textColor: ui.candidate.text,
          editable: false,
          classNames: ["overlay-candidate"],
          extendedProps: {
            __kind: "candidate",
            candidate_name: c.candidate_name,
            candidate_email: c.candidate_email,
            meeting_link: c.meeting_link,
            candidate_position: c.candidate_position,
            candidate_phone: c.candidate_phone,
            notes: c.notes,
          },
        })),
        ...leaves.map((l) => ({
          id: `leave-${String(l.id).replace(/^leave-/, "")}`,
          title: l.type ? `Leave: ${l.type}` : "Leave",
          start: l.start,
          end: l.end,
          backgroundColor: ui.leave.bg,
          borderColor: ui.leave.border,
          textColor: ui.leave.text,
          editable: false,
          classNames: ["overlay-leave"],
          extendedProps: {
            __kind: "leave",
          },
        })),
      ];

      setOverlayEvents(overlays);
      setErr("");
    } catch (e) {
      if (request !== currentRequest.current) return;
      setErr("Failed to load your availability.");
      setEvents([]);
      setOverlayEvents([]);
    } finally {
      if (request === currentRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    firstLoad.current = true;
    fetchEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ---------- day rail ----------
  const daySlots = useMemo(() => {
    let list = events.filter((e) => e.dateLocal === selectedDate);
    if (statusFilter.length) list = list.filter((e) => statusFilter.includes(e.__status));
    return list.sort((a, b) => a.startISO.localeCompare(b.startISO));
  }, [events, selectedDate, statusFilter]);

  const handleDateClick = (arg) => {
    const date = calendarDateKey(arg.dateStr, zone);
    if (!date) return;
    setSelectedDate(date);
    if (arg.allDay === false && permissions.can_create_availability && onAddAvailability &&
      !mergedCalendarEvents.some(event => Date.parse(event.start) <= +arg.date && +arg.date < Date.parse(event.end))) {
      const start = moment.tz(arg.date, zone);
      setActionSlot({ localDate: date, startHH: start.format("HH:mm"), tz: zone, empty: true });
    }
  };

  const onEventClick = (info) => {
    const xp = info.event.extendedProps || {};
    setSelectedDate(calendarDateKey(info.event.start, zone));
    if (xp.__kind && xp.__kind !== "availability") {
      const nextDetail = {
        kind: xp.__kind,
        title: info.event.title,
        start: info.event.start,
        end: info.event.end,
        appointment_id: xp.appointment_id || null,
        candidate_name: xp.candidate_name,
        candidate_email: xp.candidate_email,
        candidate_position: xp.candidate_position,
        candidate_phone: xp.candidate_phone,
        service_name: xp.service_name,
        service_duration_minutes: xp.service_duration_minutes,
        service_price: xp.service_price,
        payment_status: xp.payment_status,
        paid_amount: xp.paid_amount,
        meeting_link: xp.meeting_link,
        notes: xp.notes,
      };
      setDetail(nextDetail);
      setDetailOpen(true);
      // The calendar feed already applies Artist Visibility. Do not replace masked fields.
      return;
    }
    setActionSlot({ ...xp, protected: isProtected(xp) });
  };

  // --------------------- formatting & event rendering ---------------------
  const eventTimeFormat = useMemo(
    () =>
      timeFmt12h
        ? { hour: "numeric", minute: "2-digit", meridiem: "short" }
        : { hour: "2-digit", minute: "2-digit", meridiem: false },
    [timeFmt12h]
  );

  const slotLabelFormat = useMemo(
    () =>
      timeFmt12h
        ? { hour: "numeric", minute: "2-digit", meridiem: "short" }
        : { hour: "2-digit", minute: "2-digit", meridiem: false },
    [timeFmt12h]
  );

  const renderEventContent = ({ event }) => <EventLabel event={event} zone={zone}/>;

  const eventDidMount = (info) => {
    const xp = info.event.extendedProps || {};
    if (xp.__kind && xp.__kind !== "availability") {
      const start = info.event.start ? moment.tz(info.event.start, zone).format(timeFmt12h ? "h:mma" : "HH:mm") : "";
      const end = info.event.end ? moment.tz(info.event.end, zone).format(timeFmt12h ? "h:mma" : "HH:mm") : "";
      const label =
        xp.__kind === "appointment"
          ? "Client Booking"
          : xp.__kind === "candidate"
          ? "Candidate Booking"
          : "Leave";
      const name = xp.candidate_name ? `\n${xp.candidate_name}` : "";
      info.el.setAttribute("title", `${label}\n${start}–${end}${name}`);
      return;
    }
    const start = info.event.start ? moment.tz(info.event.start, zone).format(timeFmt12h ? "h:mma" : "HH:mm") : "";
    const end = info.event.end ? moment.tz(info.event.end, zone).format(timeFmt12h ? "h:mma" : "HH:mm") : "";
    const svc = xp.service_name ? xp.service_name : "";
    const isMeeting = xp.__status === "booked" && xp.created_by_manager;
    const meetingTitle = xp.meeting_title ? xp.meeting_title : "Meeting";
    const label = xp.__status === "booked"
      ? (isMeeting ? meetingTitle : (svc || ""))
      : "Available";
    const svcLine = svc ? `\nService: ${svc}` : "";
    info.el.setAttribute("title", `${label}\n${start}–${end}${svcLine}`.trim());
  };

  // ---------------------------- calendar events ----------------------------
  const filteredForCalendar = useMemo(() => {
    let list = events;
    if (statusFilter.length) list = list.filter((e) => statusFilter.includes(e.__status));
    return list;
  }, [events, statusFilter]);

    const calendarEvents = filteredForCalendar.map((e) => ({
      id: e.id,
      title: e.booked
        ? (e.created_by_manager ? (e.meeting_title || "Meeting") : (e.service_name || "Reserved"))
        : isProtected(e) ? t("availabilityFeedback.locked") : "Available",
      start: e.startISO,
      end: e.endISO,
    backgroundColor: e.booked
      ? (e.created_by_manager ? ui.meeting.bg : ui.reserved.bg)
      : alpha(theme.palette.success.main, 0.09),
    borderColor: e.booked
      ? (e.created_by_manager ? ui.meeting.border : ui.reserved.border)
      : theme.palette.success.main,
    textColor: theme.palette.text.primary,
    classNames: [
      e.booked ? "slot-booked" : "slot-available",
      e.booked && e.created_by_manager ? "slot-meeting" : "",
    ],
    extendedProps: { ...e, protected: isProtected(e), __kind: "availability" },
  }));

  const visibleOverlays = statusFilter.length === 1 && statusFilter[0] === "available" ? [] : overlayEvents;
  const mergedCalendarEvents = [...calendarEvents, ...visibleOverlays];


  const baseCalProps = {
    plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin, luxonPlugin],
    timeZone: zone,
    events: mergedCalendarEvents,
    slotEventOverlap: false,
    weekends: showWeekends,
    nowIndicator: true,
    expandRows: true,
    dayMaxEvents: 4,
    displayEventEnd: true,
    stickyHeaderDates: true,
    navLinks: true,
    scrollTime: "08:00:00",
    slotDuration: granularity,
    slotLabelInterval: "01:00",
    slotMinTime: workHoursOnly ? "08:00:00" : "00:00:00",
    slotMaxTime: workHoursOnly ? "20:00:00" : "24:00:00",
    eventTimeFormat,
    slotLabelFormat,
    dateClick: handleDateClick,
    eventClick: onEventClick,
    eventContent: renderEventContent,
    eventDidMount,
    titleFormat: { month: "long", year: "numeric" },
  };

  // Employee actions use one authorized endpoint.
  const tryCloseDayBulk = (payload) => postEmployeeAvailabilityAction(api, "close-day", payload);

  const tryCloseBeforeBulk = (payload) => postEmployeeAvailabilityAction(api, "close-before", payload);

  const tryCloseAfterBulk = (payload) => postEmployeeAvailabilityAction(api, "close-after", payload);

  const tryKeepRangeBulk = (payload) => postEmployeeAvailabilityAction(api, "keep-range", payload);

  const availabilityIdFromEvent = (s) => {
    if (s.availability_id) return s.availability_id;
    if (typeof s.id === "number") return s.id;
    if (typeof s.id === "string" && s.id.startsWith("avail-")) {
      const n = parseInt(s.id.split("-")[1], 10);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  };

  const [slotDialog, setSlotDialog] = useState(null);
  const [slotSaving, setSlotSaving] = useState(false);
  const openSlot = (slot, block = false) => {
    if (canChangeSlot(slot)) {
      setActionSlot(null);
      setBlocking(block);
      setSlotDialog(slot);
    }
  };

  const saveSlot = async (slot, values) => {
    const aid = availabilityIdFromEvent(slot);
    if (!aid || !canChangeSlot(slot) || slotSaving) return;
    try {
      setSlotSaving(true);
      const url = `/api/employee/availability/${aid}`;
      if (values) await api.put(url, values);
      else await api.delete(url);
      setSlotDialog(null);
      setActionSlot(null);
      setMsg(t(values ? "availabilityFeedback.updated" : "availabilityFeedback.deleted"));
      await fetchEvents();
    } catch (error) {
      setErr(error?.response?.data?.error || t("settings.common.saveError"));
      setSlotDialog(null);
    } finally {
      setSlotSaving(false);

    }
  };

  // ====== Day Actions (employee) ======
  const [dayMenuEl, setDayMenuEl] = useState(null);
  const [daySaving, setDaySaving] = useState(false);
  const [dayDialogOpen, setDayDialogOpen] = useState(false);
  const [dayMode, setDayMode] = useState("keep-range"); // "close-day" | "close-before" | "close-after" | "keep-range"
  const [dayTimeA, setDayTimeA] = useState("09:00");
  const [dayTimeB, setDayTimeB] = useState("17:00");

  // Detect default window from FREE slots (local HH:MM)
  useEffect(() => {
    const free = daySlots.filter((s) => s.__status === "available" && !isProtected(s));
    if (!free.length) return;
    let earliest = "23:59";
    let latest = "00:00";
    for (const s of free) {
      if (s.startHH && s.startHH < earliest) earliest = s.startHH;
      if (s.endHH && s.endHH > latest) latest = s.endHH;
    }
    setDayTimeA(earliest);
    setDayTimeB(latest);
  }, [daySlots, isProtected]);

  const applyDayAction = async () => {
    if (daySaving) return;
    if (!canCloseSlots) {
      setErr("You don’t have permission to change availability.");
      return;
    }

    const localDate = (daySlots[0]?.localDate) || selectedDate;

    try {
      setDaySaving(true);
      let result;
      if (dayMode === "close-day") {
        result = await tryCloseDayBulk({ date: localDate, recruiter_id: daySlots[0]?.recruiter_id });
      } else if (dayMode === "close-before") {
        result = await tryCloseBeforeBulk({
          date: localDate,
          recruiter_id: daySlots[0]?.recruiter_id,
          until_time: dayTimeA,
        });
      } else if (dayMode === "close-after") {
        result = await tryCloseAfterBulk({
          date: localDate,
          recruiter_id: daySlots[0]?.recruiter_id,
          from_time: dayTimeA,
        });
      } else if (dayMode === "keep-range") {
        if (!(dayTimeA && dayTimeB && dayTimeA < dayTimeB)) {
          setErr("Start must be earlier than end.");
          return;
        }
        result = await tryKeepRangeBulk({
          date: localDate,
          recruiter_id: daySlots[0]?.recruiter_id,
          start_time: dayTimeA,
          end_time: dayTimeB,
        });
      }

      setDayDialogOpen(false);
      setDayMenuEl(null);
      setMsg(availabilityFeedback(result, t));
      fetchEvents();
    } catch (error) {
      setErr(error?.response?.data?.error || "Failed to update availability.");
    } finally {
      setDaySaving(false);
    }
  };

  // Chip menu (per-slot). We keep simple delete-on-× for free slots.
  const handleCopy = async (value, label) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setMsg(`${label} copied`);
    } catch {
      setMsg("Copy failed");
    }
  };

  const applyAppointmentAction = async () => {
    if (appointmentSaving || !detail || !/^\d+$/.test(detail.appointment_id)) return;
    const permitted = appointmentAction === "cancel" ? permissions.can_cancel_bookings :
      appointmentAction === "no-show" && permissions.can_mark_no_show;
    if (!permitted) return;
    setAppointmentSaving(true);
    try {
      await api.post(`/api/employee/bookings/${detail.appointment_id}/${appointmentAction}`, {});
      setDetailOpen(false);
      setMsg(appointmentAction === "cancel" ? "Appointment cancelled" : "Marked as no-show");
      await fetchEvents();
    } catch (error) {
      setErr(error.response?.data?.error || "The appointment could not be updated.");
      setDetailOpen(false);
    } finally {
      setAppointmentAction(null);
      setAppointmentSaving(false);
    }
  };

  const renderDetailBody = () => {
    if (!detail) return null;
    const start = detail.start ? moment.tz(detail.start, zone).format("ddd, MMM D • h:mm A") : "";
    const end = detail.end ? moment.tz(detail.end, zone).format("h:mm A") : "";
    const timeLabel = start && end ? `${start} – ${end}` : start;
    const kindLabel =
      detail.kind === "appointment"
        ? "Client Booking"
        : detail.kind === "candidate"
        ? "Candidate Booking"
        : "Leave";
    const row = (label, value) =>
      value ? (
        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
          <Typography variant="body2" color="text.secondary">{label}</Typography>
          <Typography variant="body2" fontWeight={700}>{value}</Typography>
        </Box>
      ) : null;

    return (
      <Stack spacing={2}>
        <Stack spacing={0.75}>
          <Typography variant="subtitle1" fontWeight={800} sx={{ letterSpacing: 0.2 }}>
            {detail.title || kindLabel}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {timeLabel} · {zone}
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Chip
              size="small"
              label={kindLabel}
              sx={{
                bgcolor: detail.kind === "appointment" ? ui.appointment.bg : detail.kind === "candidate" ? ui.candidate.bg : ui.leave.bg,
                color: theme.palette.text.primary,
                border: `1px solid ${detail.kind === "appointment" ? ui.appointment.border : detail.kind === "candidate" ? ui.candidate.border : ui.leave.border}`,
                "& .MuiChip-label": { fontWeight: 700, color: theme.palette.text.primary },
              }}
            />
            {detail.payment_status && (
              <Chip
                size="small"
                label={String(detail.payment_status).toUpperCase()}
                color={String(detail.payment_status).toLowerCase() === "paid" ? "success" : "warning"}
                variant="outlined"
                sx={{ "& .MuiChip-label": { fontWeight: 700 } }}
              />
            )}
          </Box>
        </Stack>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 1.5,
          }}
        >
          {row("Client", detail.candidate_name)}
          {row("Email", detail.candidate_email)}
          {row("Phone", detail.candidate_phone)}
          {row("Position", detail.candidate_position)}
          {row("Service", detail.service_name)}
          {row("Duration", detail.service_duration_minutes ? durationLabel(detail.service_duration_minutes) : null)}
          {row("Price", detail.service_price != null ? `$${Number(detail.service_price).toFixed(2)}` : null)}
          {row("Payment", detail.payment_status)}
          {row("Paid", detail.paid_amount != null ? `$${Number(detail.paid_amount).toFixed(2)}` : null)}
        </Box>
        {(detail.candidate_email || detail.meeting_link) && (
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            {detail.kind === "appointment" && detail.candidate_email &&
              <Button href={`mailto:${detail.candidate_email}`}>Email customer</Button>}
            {detail.candidate_email && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleCopy(detail.candidate_email, "Email")}
              >
                Copy Email
              </Button>
            )}
            {detail.meeting_link && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleCopy(detail.meeting_link, "Meeting link")}
              >
                Copy Meeting Link
              </Button>
            )}
            {detail.meeting_link && (
              <Button
                size="small"
                variant="contained"
                href={detail.meeting_link}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join Meeting
              </Button>
            )}
          </Stack>
        )}
        {detail.kind === "appointment" && /^\d+$/.test(detail.appointment_id) && (
          <Stack direction="row" flexWrap="wrap" spacing={1}>
            {permissions.can_cancel_bookings === true && <Button color="error" onClick={() => setAppointmentAction("cancel")}>Cancel appointment</Button>}
            {permissions.can_mark_no_show === true && <Button onClick={() => setAppointmentAction("no-show")}>Mark as no-show</Button>}
          </Stack>
        )}
        {detail.notes ? (
          <Box>
            <Typography variant="body2" color="text.secondary">Notes</Typography>
            <Typography variant="body2">{detail.notes}</Typography>
          </Box>
        ) : null}
      </Stack>
    );
  };

  const dayActions = canCloseSlots && (
    <>
      <Button size="small" variant="outlined" onClick={e => setDayMenuEl(e.currentTarget)}>
        Day ▾
      </Button>
      <Menu open={!!dayMenuEl} anchorEl={dayMenuEl} onClose={() => setDayMenuEl(null)}>
        {[
          ["close-day", "Close entire day"],
          ["close-before", "Close BEFORE time…"],
          ["close-after", "Close AFTER time…"],
          ["keep-range", "Edit Available Window… (keep range)"],
        ].map(([mode, label]) => (
          <MenuItem key={mode} onClick={() => {
            setDayMode(mode);
            setDayDialogOpen(true);
            setDayMenuEl(null);
          }}>{label}</MenuItem>
        ))}
      </Menu>
    </>
  );

  return (
    <Box
      sx={{
        ...surface,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        flex: 1,
        pt: { xs: 1, md: 1.5 },
        pb: { xs: 2, md: 3 },
      }}
    >
      {/* Global tweaks for Week/Day readability */}
      <GlobalStyles
        styles={{
          ".fc": {
            "--fc-border-color": theme.palette.divider,
            "--fc-page-bg-color": theme.palette.background.paper,
            "--fc-today-bg-color": theme.palette.background.paper,
            "--fc-event-border-color": "transparent",
            "--fc-button-text-color": theme.palette.text.primary,
            "--fc-button-bg-color": alpha(theme.palette.background.paper, 0.9),
            "--fc-button-border-color": theme.palette.divider,
            "--fc-button-hover-bg-color": alpha(theme.palette.primary.main, 0.08),
            "--fc-button-hover-border-color": alpha(theme.palette.primary.main, 0.3),
            "--fc-button-active-bg-color": alpha(theme.palette.primary.main, 0.18),
            "--fc-button-active-border-color": alpha(theme.palette.primary.main, 0.45),
            "--fc-event-text-color": theme.palette.text.primary,
            "--fc-more-link-text-color": theme.palette.text.primary,
            fontFamily: theme.typography.fontFamily,
          },
          ".fc .fc-timegrid-slot": { height: compactDensity ? 26 : 32 },
          ".fc .fc-timegrid-axis-cushion, .fc .fc-timegrid-slot-label-cushion": {
            fontSize: 12,
            color: theme.palette.text.secondary,
          },
          ".fc .fc-timegrid-event": {
            borderRadius: theme.shape.borderRadius,
            boxShadow: theme.shadows[1],
          },
          ".fc .fc-event, .fc .fc-daygrid-event, .fc .fc-daygrid-dot-event, .fc .fc-daygrid-block-event, .fc .fc-timegrid-event": {
            borderRadius: "6px !important",
          },
          ".fc .fc-event-main, .fc .fc-event-main-frame, .fc .fc-event-title-container": {
            borderRadius: "6px !important",
            overflow: "hidden",
          },
          ".fc .MuiChip-root": {
            borderRadius: "6px !important",
          },
          ".fc .fc-timegrid-event .fc-event-main, .fc .fc-timegrid-event .fc-event-main-frame, .fc .fc-timegrid-event .fc-event-title-container": {
            width: "100%",
            textAlign: "left",
          },
          ".fc .fc-timegrid-event .fc-event-title": {
            display: "block",
            width: "100%",
          },
          ".fc .overlay-leave": {
            background: ui.leave.bg,
            borderColor: ui.leave.border,
            color: ui.leave.text,
          },
          ".fc .overlay-leave .fc-event-title, .fc .overlay-leave .fc-event-time": {
            color: `${ui.leave.text} !important`,
            fontWeight: 700,
          },
          ".fc .overlay-leave .fc-event-main, .fc .overlay-leave .fc-event-title-container, .fc .overlay-leave .fc-event-main-frame": {
            color: `${ui.leave.text} !important`,
          },
          ".fc .overlay-candidate": {
            background: ui.candidate.bg,
            borderColor: ui.candidate.border,
            color: ui.candidate.text,
          },
          ".fc .overlay-candidate .fc-event-title, .fc .overlay-candidate .fc-event-time": {
            color: `${ui.candidate.text} !important`,
            fontWeight: 700,
            textAlign: "left !important",
          },
          ".fc .overlay-candidate .fc-event-main, .fc .overlay-candidate .fc-event-title-container, .fc .overlay-candidate .fc-event-main-frame": {
            color: `${ui.candidate.text} !important`,
            textAlign: "left !important",
            justifyContent: "flex-start !important",
            alignItems: "flex-start !important",
            display: "flex !important",
            flexDirection: "column !important",
            width: "100% !important",
            paddingLeft: "6px !important",
          },
          ".fc .overlay-appointment": {
            background: ui.appointment.bg,
            borderColor: theme.palette.primary.main,
            color: ui.appointment.text,
          },
          ".fc .overlay-appointment .fc-event-title, .fc .overlay-appointment .fc-event-time": {
            color: `${ui.appointment.text} !important`,
            fontWeight: 700,
            textAlign: "left !important",
          },
          ".fc .overlay-leave .fc-daygrid-event-dot, .fc .overlay-candidate .fc-daygrid-event-dot, .fc .overlay-appointment .fc-daygrid-event-dot": {
            borderColor: theme.palette.text.primary,
          },
          ".fc .overlay-leave, .fc .overlay-candidate, .fc .overlay-appointment": {
            color: `${theme.palette.text.primary} !important`,
          },
          ".fc .overlay-appointment .fc-event-main, .fc .overlay-appointment .fc-event-title-container, .fc .overlay-appointment .fc-event-main-frame": {
            color: `${ui.appointment.text} !important`,
            textAlign: "left !important",
            justifyContent: "flex-start !important",
            alignItems: "flex-start !important",
            display: "flex !important",
            flexDirection: "column !important",
            width: "100% !important",
            paddingLeft: "6px !important",
          },
          ".fc .overlay-leave:hover": {
            background: alpha(ui.leave.bg, 0.9),
            boxShadow: theme.shadows[3],
          },
          ".fc .slot-meeting": {
            color: `${ui.meeting.text} !important`,
          },
          ".fc .slot-meeting .fc-event-title, .fc .slot-meeting .fc-event-time": {
            color: `${ui.meeting.text} !important`,
            fontWeight: 700,
          },
          ".fc .fc-timegrid-event .fc-event-time": { fontWeight: 700, fontSize: 11, paddingLeft: 4 },
          ".fc .fc-timegrid-event .fc-event-title": { fontSize: 11 },
          ".fc .fc-toolbar-title": { fontWeight: 700 },
          ".fc .fc-button": {
            color: theme.palette.text.primary,
            backgroundColor: alpha(theme.palette.background.paper, 0.9),
            borderColor: theme.palette.divider,
            boxShadow: "none",
          },
          ".fc .fc-button:hover": {
            backgroundColor: alpha(theme.palette.primary.main, 0.08),
            borderColor: alpha(theme.palette.primary.main, 0.3),
          },
          ".fc .fc-button-primary:not(:disabled).fc-button-active": {
            backgroundColor: alpha(theme.palette.primary.main, 0.18),
            borderColor: alpha(theme.palette.primary.main, 0.45),
            color: theme.palette.primary.main,
          },
          ".fc .fc-button:focus-visible": {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 2,
          },
          ".fc .fc-col-header-cell-cushion": {
            color: theme.palette.text.primary,
            fontWeight: 600,
          },
          ".fc .fc-more-link": {
            color: theme.palette.text.primary,
          },
          ".fc .fc-daygrid-event .fc-event-title": {
            color: `${theme.palette.text.primary} !important`,
          },
          ".fc .fc-daygrid-event .fc-event-time": {
            color: `${theme.palette.text.primary} !important`,
          },
          ".fc .fc-daygrid-event .fc-event-main, .fc .fc-daygrid-event .fc-event-main-frame, .fc .fc-daygrid-event .fc-event-title-container": {
            color: `${theme.palette.text.primary} !important`,
          },
          ".fc .fc-button:focus-visible": {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 2,
          },
          ".fc .fc-scrollgrid, .fc .fc-scrollgrid-section > *": {
            borderColor: theme.palette.divider,
          },
          ".fc-theme-standard td, .fc-theme-standard th": {
            borderColor: theme.palette.divider,
          },


          ".fc .fc-daygrid-day-number": {
            fontSize: 12,
          },
          ".fc-view-harness, .fc-view, .fc-scrollgrid": {
            borderRadius: theme.shape.borderRadius,
            background: `linear-gradient(180deg, ${theme.palette.background.paper} 0%, ${alpha(theme.palette.background.default, 0.6)} 100%)`,
            boxShadow: "none",
          },
          ...(isSmDown
            ? {
                ".fc .fc-timegrid-divider": { display: "none" },
                ".fc .fc-timegrid-col, .fc .fc-timegrid-cols table td, .fc .fc-timegrid-cols table th": {
                  borderLeft: "none",
                  borderRight: "none",
                },
                ".fc .fc-timegrid-cols, .fc .fc-timegrid-col-frame": {
                  background: "transparent",
                },
                ".fc .fc-scrollgrid-section > *": {
                  borderLeft: "none",
                  borderRight: "none",
                },
                ".fc .fc-timegrid-axis": { borderRight: "none" },
              }
            : {}),
        }}
      />

      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      {msg && (
        <Snackbar open onClose={() => setMsg("")} autoHideDuration={6500} message={msg} />
      )}

      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Paper
          sx={{
            p: { xs: 0.75, md: 2 },
            borderRadius: 1,
            border: `1px solid ${theme.palette.divider}`,
            display: "flex",
            flexDirection: "column",
            flex: "1 1 auto",
            minHeight: 0,
            overflow: "hidden",
            width: "100%",
            maxWidth: "100%",
            boxShadow: "none",
          }}
          elevation={0}
        >
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Typography variant="caption" color="text.secondary">{zone}</Typography>
            <Button size="small" aria-expanded={filtersOpen} aria-controls="calendar-options"
              onClick={() => setFiltersOpen(!filtersOpen)}>
              {filtersOpen ? "Hide options" : "Filters & help"}{statusFilter.length ? " •" : ""}
            </Button>
          </Stack>
          <Collapse in={filtersOpen} id="calendar-options">
            <Typography variant="body2" sx={{ mb: 1 }}>{t("permissions.bookingAvailabilityHelp")}</Typography>
          <Stack
            direction={{ xs: "column", md: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "stretch", md: "center" }}
            spacing={2}
            sx={{ mb: 2 }}
          >
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems="center">
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Slot Status</InputLabel>
                <Select
                  multiple
                  value={statusFilter}
                  label="Slot Status"
                  onChange={(e) => setStatusFilter(e.target.value)}
                  renderValue={(vals) =>
                    vals.length
                      ? vals.map((v) => (v === "booked" ? "Reserved" : "Available")).join(", ")
                      : "All"
                  }
                >
                  <MenuItem value="available">
                    <Chip size="small" label="Available" sx={{ bgcolor: ui.availability.bg, color: ui.availability.text }} />
                  </MenuItem>
                  <MenuItem value="booked">
                    <Chip size="small" label="Reserved" sx={{ bgcolor: ui.reserved.bg, color: ui.reserved.text }} />
                  </MenuItem>
                </Select>
              </FormControl>
            </Stack>

            {!isSmDown && (
              <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                <Chip size="small" label="Available" sx={{ bgcolor: ui.availability.bg, color: ui.availability.text }} />
                <Chip size="small" label="Reserved" sx={{ bgcolor: ui.reserved.bg, color: ui.reserved.text }} />
                <Chip size="small" label="Client Booking" sx={{ bgcolor: ui.appointment.bg, color: ui.appointment.text }} />
                <Chip size="small" label="Candidate Booking" sx={{ bgcolor: ui.candidate.bg, color: ui.candidate.text }} />
                <Chip size="small" label="Meeting" sx={{ bgcolor: ui.meeting.bg, color: ui.meeting.text }} />
                <Chip size="small" label="Leave" sx={{ bgcolor: ui.leave.bg, color: ui.leave.text }} />
              </Stack>
            )}
          </Stack>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
              {isSmDown && dayActions}
              <Button size="small" onClick={fetchEvents}>Refresh</Button>

            </Stack>
          </Collapse>
          <BookingCalendar calendarRef={calRef} props={baseCalProps} mobile={isSmDown}
            view={calendarView} changeView={setCalendarView} date={selectedDate}
            selectDate={setSelectedDate} ready={!loading}
            onMismatch={() => setErr("The calendar changed. Select the time again.")} failed={err === "Failed to load your availability."}/>
        </Paper>

        <Paper sx={{ p: 2, flex: "0 0 auto", display: { xs: "none", sm: "block" } }} elevation={1}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ xs: "flex-start", md: "center" }}
          spacing={1}
          sx={{ mb: 1 }}
        >
          <Typography variant="subtitle1" fontWeight={700}>
            {moment(selectedDate).format("ddd, MMM D")} — {daySlots.length} slot(s)
          </Typography>
          {!isSmDown && dayActions}
        </Stack>

        {daySlots.length === 0 ? (
          <Typography color="text.secondary">No availability for this day.</Typography>
        ) : (
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            {daySlots.map((s) => (
              <Tooltip
                key={`${s.startISO}-${s.availability_id || s.id}`}
                title={`${s.startLabel}–${s.endLabel}${s.service_name ? `\nService: ${s.service_name}` : ""}${s.created_by_manager && s.__status === "booked" ? `\nMeeting` : ""}`}
                arrow
              >
                <Chip
                  color={s.__status === "booked" ? "error" : "success"}
                  variant={s.__status === "booked" ? "filled" : "outlined"}
                  label={`${s.startLabel}–${s.endLabel}${s.service_name ? ` • ${s.service_name}` : ""}${s.__status === "available" && isProtected(s) ? ` • ${t("availabilityFeedback.locked")}` : s.created_by_manager && s.__status === "booked" ? " • Meeting" : ""}`}
                  sx={
                    s.created_by_manager && s.__status === "booked"
                      ? { bgcolor: ui.meeting.bg, color: ui.meeting.text, borderColor: ui.meeting.border }
                      : undefined
                  }
                  onClick={canChangeSlot(s) ? () => openSlot(s) : undefined}
                  onDelete={canChangeSlot(s) ? () => openSlot(s) : undefined}
                  deleteIcon={<MoreVertIcon />}
                />
              </Tooltip>
            ))}
          </Stack>
        )}
        </Paper>
      </Box>

      {actionSlot && <SlotActions slot={actionSlot} mobile={isSmDown}
        onClose={() => setActionSlot(null)}
        onAdd={actionSlot.empty ? () => { setActionSlot(null); onAddAvailability(actionSlot); } : undefined}
        onBlock={canCloseSlots && canChangeSlot(actionSlot) ? () => openSlot(actionSlot, true) : undefined}
        onEdit={canChangeSlot(actionSlot) ? () => openSlot(actionSlot) : undefined}
        onDelete={canChangeSlot(actionSlot) ? () => saveSlot(actionSlot) : undefined}/>}
      {slotDialog && <AvailabilityEditor slot={slotDialog} mobile={isSmDown}
        blockUrl={blocking ? `/api/employee/availability/${availabilityIdFromEvent(slotDialog)}/block` : undefined}
        onClose={() => setSlotDialog(null)} onSave={values => saveSlot(slotDialog, values)}
        onDelete={blocking ? undefined : () => saveSlot(slotDialog)}
        onBlocked={() => { setSlotDialog(null); setMsg("Time blocked"); fetchEvents(); }}/>}

      {/* Day Actions dialog */}
      <Dialog sx={dialog} open={dayDialogOpen} onClose={() => setDayDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>
          {dayMode === "close-day" && "Close entire day"}
          {dayMode === "close-before" && "Close BEFORE time"}
          {dayMode === "close-after" && "Close AFTER time"}
          {dayMode === "keep-range" && "Edit Available Window (keep range)"}
        </DialogTitle>
        <DialogContent dividers>
          <Alert severity="info" sx={{ mb: 2 }}>
            Date: <strong>{(daySlots[0]?.localDate) || selectedDate}</strong><br />
            Timezone: <strong>{daySlots[0]?.tz || viewerTz}</strong>
          </Alert>

          {dayMode === "keep-range" ? (
            <Stack direction="row" spacing={2}>
              <TextField
                label="Start"
                type="time"
                value={dayTimeA}
                onChange={(e) => setDayTimeA(e.target.value)}
                inputProps={{ step: 300 }}
                fullWidth
              />
              <TextField
                label="End"
                type="time"
                value={dayTimeB}
                onChange={(e) => setDayTimeB(e.target.value)}
                inputProps={{ step: 300 }}
                fullWidth
              />
            </Stack>
          ) : (
            <TextField
              fullWidth
              label={dayMode === "close-before" ? "Before (HH:MM)" : "After (HH:MM)"}
              type="time"
              value={dayTimeA}
              onChange={(e) => setDayTimeA(e.target.value)}
              inputProps={{ step: 300 }}
            />
          )}
          {dayMode === "keep-range" && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Only eligible free slots outside this window will be removed.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDayDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={daySaving} onClick={applyDayAction}>Apply</Button>
        </DialogActions>
      </Dialog>

      {appointmentAction && <Dialog sx={dialog} open onClose={() => !appointmentSaving && setAppointmentAction(null)}>
        <DialogTitle>{appointmentAction === "cancel" ? "Cancel this appointment?" : "Mark this appointment as a no-show?"}</DialogTitle>
        <DialogContent>{detail?.title} · {moment.tz(detail?.start, zone).format("ddd, MMM D, h:mm A")} · {zone}</DialogContent>
        <DialogActions>
          <Button disabled={appointmentSaving} onClick={() => setAppointmentAction(null)}>Go back</Button>
          <Button disabled={appointmentSaving} color="error" onClick={applyAppointmentAction}>
            {appointmentAction === "cancel" ? "Confirm cancellation" : "Confirm no-show"}
          </Button>
        </DialogActions>
      </Dialog>}
      {/* Booking detail */}
      {isSmDown ? (
        <Drawer
          anchor="bottom"
          open={detailOpen}
          onClose={() => setDetailOpen(false)}
          PaperProps={{
            role: "dialog", "aria-label": "Booking details",
            sx: {
              ...(surface && sheet),
              maxHeight: "85dvh",
              borderTopLeftRadius: theme.shape.borderRadius,
              borderTopRightRadius: theme.shape.borderRadius,
              p: 2.5,
              background: theme.palette.background.paper,
              boxShadow: theme.shadows[6],
            },
          }}
        >
          <Box sx={{ width: "100%", mb: 1 }}>
            <Box sx={{ width: 44, height: 4, bgcolor: theme.palette.divider, borderRadius: 1, mx: "auto", mb: 1 }} />
            {renderDetailBody()}
            <Button sx={{ mt: 2 }} fullWidth variant="contained" onClick={() => setDetailOpen(false)}>
              Close
            </Button>
          </Box>
        </Drawer>
      ) : (
        <Dialog sx={dialog} open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ fontWeight: 800, letterSpacing: 0.2 }}>Booking Details</DialogTitle>
          <DialogContent
            dividers
            sx={{
              background: theme.palette.background.paper,
            }}
          >
            {renderDetailBody()}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button variant="contained" onClick={() => setDetailOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}
