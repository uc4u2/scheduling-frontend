import { bookingLocalDateTime, slotOccurrenceLabel } from "../../utils/bookingSlots";
import { useSignature } from "../../components/signature/Signature";
import { useBookingDialog, useBookingSurface, summaryPanel } from "../../components/signature/BookingSurfaces";
// src/pages/sections/management/AllEmployeeSlotsCalendar.js
import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { durationLabel, individualAppointments } from "../../components/booking/calendarPresentation";
import EmployeePicker from "../../components/manager/EmployeePicker";
import AvailabilityEditor from "../../components/booking/AvailabilityEditor";
import ClientBookingView from "./management/ClientBookingView";
import ReassignBookingDialog from "./management/ReassignBookingDialog";
import BookingCalendar, { SlotActions, DeleteSlotDialog, EventLabel, useCalendarView } from "../../components/booking/BookingCalendar";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import luxonPlugin from "@fullcalendar/luxon3";
import {
  Box,
  Typography,
  Alert,
  Snackbar,
  FormControlLabel,
  Checkbox,
  FormControl,
  Select,
  MenuItem,
  InputLabel,
  Button,
  Modal,
  TextField,
  Stack,
  Tooltip,
  IconButton,
  useTheme,
  useMediaQuery,
  Paper,
  Chip,
  Dialog,
  alpha,
  Menu,
  DialogTitle,
  DialogContent,
  DialogActions,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from "@mui/material";
import GlobalStyles from "@mui/material/GlobalStyles";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import api from "../../utils/api";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import "jspdf-autotable";
import moment from "moment-timezone";

import { useRecruiterMeetingHandler } from "./SecondMasterCalendar";
import "./manager-calendar.css";

// Timezone-safe utilities (use these for the TZ rules)
import { isoFromParts } from "../../utils/datetime";
import { formatSlotWithTZ } from "../../utils/timezone-wrapper";
import { availabilityFeedback } from "../../utils/availabilityFeedback";
import { useTranslation } from "react-i18next";
import ThemedDateField, { ThemedTimeField } from "../../components/ui/ThemedDateField";
import {
  buildRecruiterNameMap,
  groupSlotsByEmployee,
  recruiterDisplayName,
  resolveSlotEmployeeName,
  resolveTeamAvailabilityTimezone,
} from "../../utils/teamAvailabilityPresentation";
import {
  calendarDateKey,
  formatCalendarDateLabel,
} from "../../utils/bookingCheckout";

  const formatMoney = (amount, currency = "CAD") => {
    const numeric = Number(amount || 0);
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: String(currency || "CAD").toUpperCase(),
        maximumFractionDigits: 2,
      }).format(numeric);
    } catch {
      return `${numeric.toFixed(2)} ${currency || "CAD"}`;
    }
  };

const selectionChanged = "The appointment or employee changed. Refresh the calendar and select it again.";

function matchesAppointment(slot, booking) {
  if (!booking) return true;
  return (booking.id == null || String(booking.id) === String(slot.primaryAppointmentId)) &&
    (booking.recruiter == null || String(booking.recruiter.id) === String(slot.recruiter_id)) &&
    (booking.availability_id == null || String(booking.availability_id) === String(slot.availability_id)) &&
    (!booking.appointment_timezone || booking.appointment_timezone === slot.tz) &&
    (!booking.local_date || booking.local_date === slot.localDate) &&
    (!booking.local_start_time || booking.local_start_time === slot.startHH) &&
    (!booking.local_end_time || booking.local_end_time === slot.endHH) &&
    (!booking.start_iso_local || Date.parse(booking.start_iso_local) === Date.parse(slot.startISO)) &&
    (!booking.end_iso_local || Date.parse(booking.end_iso_local) === Date.parse(slot.endISO));
}

function RescheduleSummary({ slot, artist, form, calendarTimezone }) {
  const booking = slot.bookingMeta || {};
  const zone = booking.appointment_timezone || slot.tz;
  const start = bookingLocalDateTime(slot.startISO, zone);
  const end = bookingLocalDateTime(slot.endISO, zone);
  const proposed = bookingLocalDateTime(`${form.date}T${form.start}`, zone);
  const valid = Boolean(form.end) && proposed.isValid && proposed.toFormat("yyyy-MM-dd'T'HH:mm") === `${form.date}T${form.start}`;
  const ambiguous = valid && slotOccurrenceLabel(proposed.toUTC().toISO(), zone);
  const label = value => value.toFormat("ccc, LLL d, yyyy · h:mm a");
  return <Stack spacing={1} sx={summaryPanel}>
    <Typography fontWeight={700}>{booking.client?.full_name || slot.candidate_name || booking.service?.name || slot.service_name}</Typography>
    <Typography variant="body2">{[booking.client?.full_name || slot.candidate_name ? booking.service?.name || slot.service_name : null, artist].filter(Boolean).join(" · ")}</Typography>
    <Typography variant="body2">Current · {label(start)} – {end.toFormat("h:mm a")} · {durationLabel(end.diff(start, "minutes").minutes)}</Typography>
    <Typography fontWeight={700}>Edit in {zone}</Typography>
    {valid && <Typography variant="body2">Proposed · {label(proposed)} – {moment(form.end, "HH:mm").format("h:mm A")}</Typography>}
    {valid && !ambiguous && calendarTimezone !== zone && <Typography variant="body2" color="text.secondary">
      Calendar · {label(bookingLocalDateTime(proposed.toUTC().toISO(), calendarTimezone))} · {calendarTimezone}
    </Typography>}
    {ambiguous && <Typography variant="body2">This local time occurs twice. Check the exact occurrence in Client Bookings.</Typography>}
  </Stack>;
}

const BookingDetails = ({ slot, artist }) => {
  const { active } = useSignature();
  const booking = slot.bookingMeta || {};
  const name = booking.client?.full_name || slot.candidate_name;
  const zone = booking.appointment_timezone || slot.tz;
  const start = moment.tz(booking.start_iso_local || slot.startISO, zone);
  const end = moment.tz(booking.end_iso_local || slot.endISO, zone);
  const payments = booking.payments || [];
  const status = booking.payment_status || "";
  const captured = payments.some(item => ["paid", "captured", "succeeded", "completed"].includes(item.status) &&
    item.type !== "refund" && item.type !== "tip" && item.provider !== "package" && Number(item.amount) > 0);
  const paid = status !== "refunded" && (captured || ["paid", "deposit", "partial_payment", "partially_paid", "partial", "partially_refunded"].includes(status));
  const startLabel = start.format("ddd, MMM D, YYYY · h:mm A");
  const endLabel = end.format(start.isSame(end, "day") ? "h:mm A" : "MMM D, h:mm A");
  return (
    <Stack spacing={1.25} sx={active ? summaryPanel : undefined}>
      {name && <Typography variant="h6" fontWeight={700}>{name}</Typography>}
      <Typography fontWeight={600}>{booking.service?.name || slot.service_name || slot.meeting_title || "Reserved time"}</Typography>
      <Typography variant="body2">{artist}</Typography>
      <Box>
        <Typography fontWeight={600}>{startLabel} – {endLabel}</Typography>
        <Typography variant="body2" color="text.secondary">{zone} · {durationLabel(end.diff(start, "minutes"))}</Typography>
      </Box>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        <Chip label={`Booking · ${(booking.status || "booked").replaceAll("_", " ")}`} />
        {slot.primaryAppointmentId && <Chip label={`Payment · ${status ? status.replaceAll("_", " ") : "Unavailable"}`} />}
      </Stack>
      {slot.primaryAppointmentId && (!booking.status || booking.status === "booked") && paid &&
        <Alert severity="warning">Cancelling does not issue a refund. Review payments separately.</Alert>}
      {!slot.primaryAppointmentId && <Typography variant="body2">Closing availability preserves this booking.</Typography>}
      <Box component="details" sx={{ "& summary": { cursor: "pointer", py: 1, color: "primary.main" } }}>
        <summary>More details</summary>
        <Stack spacing={1} sx={{ overflowWrap: "anywhere" }}>
          {slot.primaryAppointmentId && <Typography variant="body2">Booking ID: {slot.primaryAppointmentId}</Typography>}
          {booking.client?.email && <a href={`mailto:${booking.client.email}`}>{booking.client.email}</a>}
          {booking.client?.phone && <a href={`tel:${booking.client.phone}`}>{booking.client.phone}</a>}
          {payments.map((p, i) => <Typography key={i} variant="body2">
            {p.status || p.type} {p.amount != null && (p.currency || booking.currency)
              ? formatMoney(p.amount, p.currency || booking.currency) : ""}
          </Typography>)}
          {booking.manager_note && <Typography variant="body2">{booking.manager_note}</Typography>}
          {(booking.meeting_link || slot.meeting_link) && <Typography variant="body2">{booking.meeting_link || slot.meeting_link}</Typography>}
        </Stack>
      </Box>
    </Stack>
  );
};

function bookingPaymentAction(booking, permissions) {
  if (!permissions?.can_manage_team_checkout || !booking?.id) return null;
  const status = booking.payment_status;
  const due = booking.amount_contract;
  const canCollect = booking.status === "completed" && booking.client?.id && due?.status === "resolved" &&
    booking.currency_contract?.status === "resolved" && due.remaining_cents > 0;
  if (canCollect && ["unpaid", "partial_payment", "partially_paid", "partial", "deposit"].includes(status)) {
    const partial = status !== "unpaid" || due.net_service_paid_cents > 0;
    return { intent: "collect", label: partial ? "Collect remaining balance" : "Proceed to checkout" };
  }
  if (["paid", "partially_refunded", "refunded", "partial_payment", "partially_paid", "partial", "deposit"].includes(status) ||
      due?.net_service_paid_cents > 0) {
    return { intent: "view", label: "Manage payments", refundable: ["paid", "partially_refunded"].includes(status) };
  }
  return null;
}

const AllEmployeeSlotsCalendar = ({ token, timezone: propTimezone, expanded, onExpand, initialDate, permissions }) => {
  const surface = useBookingSurface();
  const dialog = useBookingDialog();
  const { t } = useTranslation();
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down("sm"));
  const calRef = useRef(null);
  const touchTarget = useRef(null);
  const daySlotsRef = useRef(null);
  const focusedDaySlotsRef = useRef(false);
  const isRecruiter = window.location.pathname.includes("recruiter");
  const slotQuery = useMemo(
    () => new URLSearchParams(typeof window !== "undefined" ? window.location.search || "" : ""),
    []
  );
  const requestedRecruiterId = slotQuery.get("recruiterId") || "";
  const requestedDate = /^\d{4}-\d{2}-\d{2}$/.test(slotQuery.get("date") || "")
    ? slotQuery.get("date")
    : "";
  const focusDaySlots = slotQuery.get("focus") === "day-slots";
  const viewerTimezone =
    propTimezone ||
    localStorage.getItem("timezone") ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "UTC";

  const accentPalette = useMemo(
    () => [
      theme.palette.primary.main,
      theme.palette.success.main,
      theme.palette.info.main,
      theme.palette.warning.main,
      theme.palette.error.main,
      theme.palette.secondary.main,
    ],
    [theme]
  );
  const getEmpAccent = useMemo(
    () => (id) => accentPalette[Math.abs(parseInt(id, 10) || 0) % accentPalette.length],
    [accentPalette]
  );
  const ui = useMemo(
    () => ({
      available: {
        bg: alpha(theme.palette.success.light, 0.25),
        border: alpha(theme.palette.success.main, 0.55),
        text: theme.palette.mode === "dark" ? theme.palette.success.light : theme.palette.success.dark,
      },
      booked: {
        bg: alpha(theme.palette.error.light, 0.25),
        border: alpha(theme.palette.error.main, 0.55),
        text: theme.palette.mode === "dark" ? theme.palette.error.light : theme.palette.error.dark,
      },
      chips: {
        mutedBg: alpha(theme.palette.background.paper, 0.9),
      },
    }),
    [theme]
  );

  // theme CSS vars used by manager-calendar.css
  const vars = {
    "--grid-bg": theme.palette.background.default,
    "--grid-axis-bg": alpha(theme.palette.background.paper, 0.9),
    "--grid-axis-color": theme.palette.text.primary,
    "--grid-border": alpha(theme.palette.text.primary, 0.12),
    "--fc-border-color": theme.palette.divider,
    "--fc-page-bg-color": theme.palette.background.paper,
    "--fc-today-bg-color": theme.palette.background.paper,
    "--fc-button-text-color": theme.palette.text.primary,
    "--fc-button-bg-color": alpha(theme.palette.background.paper, 0.9),
    "--fc-button-border-color": theme.palette.divider,
    "--fc-button-hover-bg-color": alpha(theme.palette.primary.main, 0.08),
    "--fc-button-active-bg-color": alpha(theme.palette.primary.main, 0.18),
    "--fc-event-text-color": theme.palette.text.primary,
    "--fc-more-link-text-color": theme.palette.text.primary,
    "--team-calendar-event-text": theme.palette.text.primary,
  };

  /* ------------------------------ state ------------------------------ */
  const [reassignFor, setReassignFor] = useState(null);
  const [bookingSlot, setBookingSlot] = useState(null);
  const [createdAppointment, setCreatedAppointment] = useState(null);

  const [departments, setDepartments] = useState([]);
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [includeArchived, setIncludeArchived] = useState(false);

  const [recruiters, setRecruiters] = useState([]);
  const [selectedRecruiter, setSelectedRecruiter] = useState("all");
  const appliedRequest = useRef(null);
  const [teamIds, setTeamIds] = useState([]);
  const [teamSearch, setTeamSearch] = useState("");
  const rosterRequest = useRef(0);
  const [rosterPending, setRosterPending] = useState(true);

  const [events, setEvents] = useState([]); // normalized events (available + booked)
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // “Setmore-style” day rail: which day is selected in the grid?
  const [selectedDate, setSelectedDate] = useState(() =>
    requestedDate || initialDate || calendarDateKey(new Date(), viewerTimezone)
  );

  // modal + form for creating/editing meetings (unchanged)
  const [openModal, setOpenModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    date: "",
    start: "",
    end: "",
    recruiter_id: "",
    recruiter_ids: [],
    location: "",
    invite_link: "",
    description: "",
    attendees: [],
    candidate_name: "",
    candidate_email: ""
  });

  // enterprise calendar options
  const [eventsReady, setEventsReady] = useState(false);
  const currentRequest = useRef(0);
  const [actionSlot, setActionSlot] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const showWeekends = true;
  const workHoursOnly = false;
  const compactDensity = false;
  const granularity = "00:30:00"; // 15/30/60
  const timeFmt12h = isSmDown;
  // statusFilter: "available" and/or "booked" (empty = both)
  const [statusFilter, setStatusFilter] = useState([]);

  // Team management is distinct from workspace grants for an employee's own slots.
  const [calendarView, setCalendarView] = useCalendarView("team", permissions, isSmDown);
  const isManagerUser = permissions?.is_manager === true;
  const canManageTeam = permissions?.can_manage_team_availability === true;
  const deniedForSelf = (id, action) => String(id) === String(permissions?.employee_id) &&
    permissions?.denied_availability_actions?.includes(action);
  const canCloseSlots = canManageTeam && !deniedForSelf(selectedRecruiter, "can_close_slots");

  // slot chip menu / edit dialog
  const [chipMenuAnchor, setChipMenuAnchor] = useState(null);
  const [chipSlot, setChipSlot] = useState(null);
  const [slotEditOpen, setSlotEditOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);

  // Day menu/actions
  const [dayMenuAnchor, setDayMenuAnchor] = useState(null);
  const [dayDialogOpen, setDayDialogOpen] = useState(false);
  const [dayMode, setDayMode] = useState("close-day"); // "close-day" | "close-after" | "close-before" | "keep-range"
  const [dayTimeA, setDayTimeA] = useState("13:00");
  const [dayTimeB, setDayTimeB] = useState("16:00");

  // Day window (bulk edit)
  const [dayWindowOpen, setDayWindowOpen] = useState(false);
  const [dayWindow, setDayWindow] = useState({
    start: "09:00", // HH:mm in employee tz
    end: "17:00",
  });
  const [availabilityMutationPending, setAvailabilityMutationPending] = useState(false);
  const availabilityMutationContextRef = useRef(0);
  const [bookingCatalog, setBookingCatalog] = useState([]);
  const [bookedSlotOpen, setBookedSlotOpen] = useState(false);
  const [confirmCancellation, setConfirmCancellation] = useState(false);
  const [bookingOptions, setBookingOptions] = useState(null);
  const [bookedSlotLoading, setBookedSlotLoading] = useState(false);
  const [selectedBookedSlot, setSelectedBookedSlot] = useState(null);
  const pendingBookingDetails = useRef(null);
  const [bookingRescheduleOpen, setBookingRescheduleOpen] = useState(false);
  const [bookingRescheduleForm, setBookingRescheduleForm] = useState({
    date: "",
    start: "",
    end: "",
  });

  // A delayed detail response belongs only to the selection that requested it.
  useLayoutEffect(() => () => {
    pendingBookingDetails.current = null;
  }, [token, calendarView, selectedRecruiter, departmentFilter, statusFilter, includeArchived]);

  const selectCalendarDate = date => {
    pendingBookingDetails.current = null;
    setSelectedDate(date);
  };

  /* ------------------------- data-fetch helpers ------------------------ */
  const fetchDepartments = async () => {
    try {
      const { data } = await api.get(`/api/departments`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDepartments(data || []);
    } catch {
      setError("Failed to fetch departments");
      setDepartments([]);
    }
  };

  const fetchRecruiters = async () => {
    const request = ++rosterRequest.current;
    setRosterPending(true);
    try {
      const params = {
        ...(departmentFilter !== "all" ? { department_id: departmentFilter } : {}),
        ...(includeArchived ? { include_archived: 1 } : {}),
      };
      const { data } = await api.get(`/manager/recruiters`, {
        headers: { Authorization: `Bearer ${token}` },
        params
      });
      if (request !== rosterRequest.current) return;
      const list = data.recruiters ?? data ?? [];
      setRecruiters(list);
      setTeamIds(ids => ids.filter(id => list.some(row => String(row.id) === String(id))));
      setSelectedRecruiter(id => id === "all" || list.some(row => String(row.id) === String(id)) ? id : "all");
    } catch {
      if (request !== rosterRequest.current) return;
      setError("Failed to fetch employees");
      setRecruiters([]);
    } finally {
      if (request === rosterRequest.current) setRosterPending(false);
    }
  };

  const fetchBookingCatalog = async () => {
    if (!token || isRecruiter) {
      setBookingCatalog([]);
      return;
    }
    try {
      const { data } = await api.get(`/api/manager/bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBookingCatalog(Array.isArray(data) ? data : []);
    } catch {
      setBookingCatalog([]);
    }
  };

  const fetchEvents = async () => {
    const request = ++currentRequest.current;
    try {
      const url = isRecruiter
        ? `/recruiter/calendar`
        : `/manager/calendar`;
      const { data } = await api.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Preserve the API's offset-bearing instants. FullCalendar renders them in
      // the selected calendar timezone; converting them to UTC strings here
      // caused day grouping and employee-local mutations to disagree.
      const normalized = (data.events || []).map((ev) => {
        const eventTimezone = ev.timezone || viewerTimezone;
        return {
          ...ev,
          start: ev.start || isoFromParts(ev.date, ev.start_time, eventTimezone),
          end: ev.end || isoFromParts(ev.date, ev.end_time, eventTimezone),
          __status: ev.booked ? "booked" : "available",
        };
      });

      if (request === currentRequest.current) {
        setEvents(normalized);
        setError(previous => previous === "Failed to fetch events" ? "" : previous);
      }
    } catch {
      if (request === currentRequest.current) setError("Failed to fetch events");
    } finally {
      if (request === currentRequest.current) setEventsReady(true);
    }
  };

  const refreshAll = async () => {
    await Promise.all([fetchEvents(), fetchBookingCatalog()]);
  };

  /*  saving/direct-booking (as in your current file) */
  const { handleRecruiterSaveMeeting, handleRecruiterDirectBooking } =
    useRecruiterMeetingHandler(
      token,
      () => resetForm(),
      fetchEvents,
      setIsSubmitting,
      setSuccessMessage,
      setError,
      setOpenModal
    );

  /* ------------------------------ effects ------------------------------ */
  useEffect(() => {
    if (!token) return;
    fetchDepartments();
    fetchEvents();
    fetchBookingCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // listen for global refresh events fired by ManagerBookings (one-time)
  useEffect(() => {
    const onRefresh = () => refreshAll();
    window.addEventListener("slots:refresh", onRefresh);
    return () => window.removeEventListener("slots:refresh", onRefresh);
  }, []);

  useEffect(() => {
    if (!token) return;
    fetchRecruiters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, departmentFilter, includeArchived]);

  useEffect(() => {
    if (
      requestedRecruiterId && appliedRequest.current !== requestedRecruiterId &&
      recruiters.some((row) => String(row.id) === String(requestedRecruiterId))
    ) {
      appliedRequest.current = requestedRecruiterId;
      setSelectedRecruiter(requestedRecruiterId);
    }
    focusedDaySlotsRef.current = false;
  }, [recruiters, requestedRecruiterId]);

  /* --------------------------- derived & helpers --------------------------- */

  // filter by dept/employee + status dropdowns
  const filteredEvents = useMemo(() => {
    let ev = events;
    if (departmentFilter !== "all") {
      ev = ev.filter((e) => String(e.department_id) === String(departmentFilter));
    }
    if (selectedRecruiter !== "all") {
      ev = ev.filter((e) => String(e.recruiter_id) === String(selectedRecruiter));
    }
    if (statusFilter.length) {
      ev = ev.filter((e) => statusFilter.includes(e.__status));
    }
    return ev;
  }, [events, departmentFilter, selectedRecruiter, statusFilter]);

  const recruiterNames = useMemo(() => buildRecruiterNameMap(recruiters), [recruiters]);
  const getEmployeeName = (slot) => resolveSlotEmployeeName(slot, recruiterNames);

  const activeFilterSummary = useMemo(() => {
    const department = departments.find((row) => String(row.id) === String(departmentFilter));
    const recruiter = recruiters.find((row) => String(row.id) === String(selectedRecruiter));
    const statuses = statusFilter.length
      ? statusFilter.map((status) => status === "booked" ? "Booked" : "Available").join(" + ")
      : "All statuses";
    return [
      departmentFilter === "all" ? "All departments" : department?.name || "Department",
      calendarView === "team" && teamIds.length > 1 ? `${teamIds.length} employees selected` :
        selectedRecruiter === "all" ? "All employees" : recruiterDisplayName(recruiter) || "Employee",
      statuses,
    ].join(" • ");
  }, [departmentFilter, departments, recruiters, selectedRecruiter, statusFilter, teamIds, calendarView]);

  const selectedEmployee = useMemo(
    () => recruiters.find((row) => String(row.id) === String(selectedRecruiter)) || null,
    [recruiters, selectedRecruiter]
  );
  const calendarTimezone = selectedRecruiter === "all"
    ? viewerTimezone
    : resolveTeamAvailabilityTimezone(selectedEmployee, viewerTimezone);
  const tzLabel = calendarTimezone;

  useEffect(() => {
    availabilityMutationContextRef.current += 1;
    setAvailabilityMutationPending(false);
  }, [calendarTimezone, selectedDate, selectedRecruiter]);

  const bookingCatalogById = useMemo(() => {
    const map = new Map();
    bookingCatalog.forEach((item) => map.set(String(item.id), item));
    return map;
  }, [bookingCatalog]);

  const getSlotKind = (raw) => {
    if (raw.blocked) return "blocked";
    if (!raw.booked) return "available";
    if (Array.isArray(raw.appointment_ids) && raw.appointment_ids.length) return "client_booking";
    if (Array.isArray(raw.booking_ids) && raw.booking_ids.length) return "candidate_booking";
    return "meeting";
  };

  const getSlotKindLabel = (slot) => {
    switch (slot.slotKind) {
      case "client_booking":
        return "Client Booking";
      case "candidate_booking":
        return "Candidate Booking";
      case "meeting":
        return "Meeting";
      default:
        return "Available";
    }
  };



  const getSlotVisuals = (slotLike) => {
    switch (getSlotKind(slotLike)) {
      case "client_booking":
        return {
          label: "Client Booking",
          bg: alpha(theme.palette.info.main, 0.18),
          border: alpha(theme.palette.info.main, 0.9),
          text: theme.palette.mode === "dark" ? theme.palette.info.light : theme.palette.info.dark,
          chipColor: "info",
        };
      case "candidate_booking":
        return {
          label: "Candidate Booking",
          bg: alpha(theme.palette.warning.main, 0.18),
          border: alpha(theme.palette.warning.main, 0.9),
          text: theme.palette.mode === "dark" ? theme.palette.warning.light : theme.palette.warning.dark,
          chipColor: "warning",
        };
      case "meeting":
        return {
          label: "Meeting",
          bg: alpha(theme.palette.secondary.main, 0.16),
          border: alpha(theme.palette.secondary.main, 0.85),
          text: theme.palette.mode === "dark" ? theme.palette.secondary.light : theme.palette.secondary.dark,
          chipColor: "secondary",
        };
      default:
        return {
          label: "Available",
          bg: ui.available.bg,
          border: ui.available.border,
          text: ui.available.text,
          chipColor: "success",
        };
    }
  };

  // Convert a raw event to a timezone-stable UI slot
  // Show in the active calendar timezone, while writes retain employee-local
  // strings supplied by the backend.
  const toUiSlot = (raw) => {
    const tz = raw.timezone || calendarTimezone;

    // Offset-bearing ISO instants are authoritative for display/grouping.
    const startISO = raw.start || isoFromParts(raw.date, raw.start_time, tz);
    const endISO   = raw.end   || isoFromParts(raw.date, raw.end_time, tz);

    const startLabelHH = moment.parseZone(startISO).tz(calendarTimezone).format("HH:mm");
    const endLabelHH   = moment.parseZone(endISO).tz(calendarTimezone).format("HH:mm");
    const uiDate       = calendarDateKey(startISO, calendarTimezone);

    // What we send back to server (provider-local strings if provided)
    const localDate = raw.date || uiDate;
    const startHH   = raw.start_time || startLabelHH;
    const endHH     = raw.end_time   || endLabelHH;
    const slotKind = getSlotKind(raw);
    const primaryAppointmentId =
      Array.isArray(raw.appointment_ids) && raw.appointment_ids.length
        ? raw.appointment_ids[0]
        : null;
    const bookingMeta = primaryAppointmentId
      ? bookingCatalogById.get(String(primaryAppointmentId)) || null
      : null;

    return {
      ...raw,
      tz,
      startISO,
      endISO,
      localDate,
      startHH,
      endHH,
      slotKind,
      primaryAppointmentId,
      bookingMeta,
    };
  };

  // Build daySlots from ALL events for the selected day (booked + available)
  const daySlots = useMemo(() => {
    const allEventsForSelectedDay = filteredEvents.filter((e) => {
      const day = calendarDateKey(e.start, calendarTimezone);
      return day === selectedDate;
    });
    return allEventsForSelectedDay
      .map(toUiSlot)
      .sort((a, b) => {
        const st = a.startISO.localeCompare(b.startISO);
        if (st !== 0) return st;
        return String(a.recruiter_id || "").localeCompare(String(b.recruiter_id || ""));
      });
  }, [filteredEvents, selectedDate, bookingCatalogById, calendarTimezone]);

  const daySlotGroups = useMemo(
    () => groupSlotsByEmployee(daySlots, recruiterNames),
    [daySlots, recruiterNames]
  );

  useEffect(() => {
    if (!focusDaySlots || !isSmDown || focusedDaySlotsRef.current) return;
    if (requestedRecruiterId && !recruiters.some((row) => String(row.id) === String(requestedRecruiterId))) return;
    focusedDaySlotsRef.current = true;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        daySlotsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }, [daySlots.length, focusDaySlots, isSmDown, recruiters, requestedRecruiterId]);

  const resetForm = () => {
    setForm({
      title: "",
      date: "",
      start: "",
      end: "",
      recruiter_id: "",
      recruiter_ids: [],
      location: "",
      invite_link: "",
      description: "",
      attendees: [],
      candidate_name: "",
      candidate_email: ""
    });
    setEditingEvent(null);
  };

  const closeBookedSlotDialog = () => {
    setConfirmCancellation(false);
    setBookedSlotOpen(false);
    setSelectedBookedSlot(null);
  };

  const hydrateBookedSlotDetails = async (slot) => {
    const apptId = slot?.primaryAppointmentId;
    if (!apptId || slot?.bookingMeta?.meeting_link || slot?.meeting_link) return slot;
    try {
      const { data } = await api.get(`/api/appointments/${apptId}/details`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!matchesAppointment(slot, data)) return null;
      return {
        ...slot,
        meeting_link: data?.meeting_link || slot?.meeting_link || "",
        bookingMeta: {
          ...(slot?.bookingMeta || {}),
          ...data,
          client: data?.client || slot?.bookingMeta?.client || null,
          recruiter: data?.recruiter || slot?.bookingMeta?.recruiter || null,
          service: data?.service || slot?.bookingMeta?.service || null,
          payments: Array.isArray(data?.payments) ? data.payments : (slot?.bookingMeta?.payments || []),
        },
      };
    } catch {
      return slot;
    }
  };

  const openBookingRescheduleDialog = () => {
    if (!selectedBookedSlot) return;
    setBookingRescheduleForm({
      date: selectedBookedSlot.bookingMeta?.local_date || selectedBookedSlot.localDate || selectedDate,
      start: selectedBookedSlot.bookingMeta?.local_start_time || selectedBookedSlot.startHH,
      end: selectedBookedSlot.bookingMeta?.local_end_time || selectedBookedSlot.endHH,
    });
    setBookingRescheduleOpen(true);
  };

  const handleCancelBookedSlot = async () => {
    const apptId = selectedBookedSlot?.primaryAppointmentId;
    if (!apptId) return;
    setBookedSlotLoading(true);
    try {
      await api.post(
        `/api/manager/bookings/${apptId}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      closeBookedSlotDialog();
      setSuccessMessage("Booking cancelled. Check the calendar for remaining availability.");
      window.dispatchEvent(new Event("slots:refresh"));
      await Promise.all([fetchEvents(), fetchBookingCatalog()]);
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to cancel booking.");
    } finally {
      setBookedSlotLoading(false);
    }
  };

  const handleRescheduleBookedSlot = async () => {
    const apptId = selectedBookedSlot?.primaryAppointmentId;
    if (!apptId) return;
    setBookedSlotLoading(true);
    try {
      await api.patch(
        `/api/manager/bookings/${apptId}`,
        {
          date: bookingRescheduleForm.date,
          start_time: bookingRescheduleForm.start,
          end_time: bookingRescheduleForm.end,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBookingRescheduleOpen(false);
      closeBookedSlotDialog();
      setSuccessMessage("Booking rescheduled. The client booking was kept and the calendar has been refreshed.");
      window.dispatchEvent(new Event("slots:refresh"));
      await Promise.all([fetchEvents(), fetchBookingCatalog()]);
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to reschedule booking.");
    } finally {
      setBookedSlotLoading(false);
    }
  };

  const paymentAction = bookingPaymentAction(selectedBookedSlot?.bookingMeta, permissions);
  const openPaymentHub = (intent) => {
    if (!selectedBookedSlot?.primaryAppointmentId) return;
    const params = new URLSearchParams({
      appointmentId: String(selectedBookedSlot.primaryAppointmentId),
      clientId: String(selectedBookedSlot.bookingMeta?.client?.id || ""),
      intent,
    });
    if (intent === "collect") {
      const booking = selectedBookedSlot.bookingMeta;
      params.set("amount", (booking.amount_contract.remaining_cents / 100).toFixed(2));
      params.set("currency", booking.currency_contract.currency);
    }
    window.location.href = `/manager/payments?${params.toString()}`;
  };

  const openMeetingLink = () => {
    const link = selectedBookedSlot?.bookingMeta?.meeting_link || selectedBookedSlot?.meeting_link || "";
    if (!link) return;
    window.open(link, "_blank", "noopener,noreferrer");
  };

  const handleDateClick = (arg) => {
    const dateKey = calendarDateKey(arg.dateStr || arg.date, calendarTimezone);
    if (!dateKey) return;
    selectCalendarDate(dateKey);
    if (arg.allDay === false && arg.dateStr?.includes("T") && canManageTeam && selectedEmployee &&
      !events.some(event => String(event.recruiter_id) === String(selectedEmployee.id) &&
        Date.parse(event.start) <= +arg.date && +arg.date < Date.parse(event.end))) {
      const start = moment.tz(arg.date, calendarTimezone);
      const end = start.clone().add(30, "minutes");
      if (end.isSame(start, "day")) {
        setActionSlot({ empty: true, localDate: dateKey, tz: calendarTimezone,
          recruiter_id: selectedEmployee.id, startHH: start.format("HH:mm"), endHH: end.format("HH:mm") });
      }
    }
  };

  const canEditSlot = slot => !slot.booked && !slot.protected && !slot.blocked &&
    (!slot.created_by_manager || isManagerUser) && canManageTeam &&
    !deniedForSelf(slot.recruiter_id, "can_edit_availability") &&
    Boolean(slot.recruiter_id && availabilityIdFromEvent(slot));

  const onEventClick = ({ event, el, jsEvent }) => {
    pendingBookingDetails.current = null;
    const target = touchTarget.current;
    touchTarget.current = null;
    if (target && jsEvent?.detail && target !== el) {
      setError(selectionChanged);
      return;
    }
    const slot = toUiSlot(event.extendedProps);
    if (+new Date(event.start) !== Date.parse(slot.startISO) ||
        +new Date(event.end) !== Date.parse(slot.endISO)) {
      setError(selectionChanged);
      return;
    }
    if (calendarView !== "team") setSelectedDate(calendarDateKey(event.start, calendarTimezone));
    if (slot.blocked) {
      setActionSlot({ ...slot, protected: true });
      return;
    }
    if (slot.booked) {
      handleChipClick(slot);
      return;
    }
    setActionSlot({ ...slot, protected: slot.protected || (slot.created_by_manager && !isManagerUser) });
  };

  const handleChipClick = async (slot) => {
    pendingBookingDetails.current = null;
    if (slot.booked) {
      if (slot.appointment_ids?.length > 1) {
        setBookingOptions(slot);
        return;
      }
      if (!matchesAppointment(slot, slot.bookingMeta)) {
        setError(selectionChanged);
        return;
      }
      pendingBookingDetails.current = slot;
      const hydrated = await hydrateBookedSlotDetails(slot);
      if (pendingBookingDetails.current !== slot) return;
      pendingBookingDetails.current = null;
      if (!hydrated) {
        setError(selectionChanged);
        return;
      }
      setSelectedBookedSlot(hydrated);
      setBookedSlotOpen(true);
    } else {
      setEditingEvent(null);
      setForm((p) => ({
        ...p,
        title: "New Meeting",
        date: slot.localDate,
        start: slot.startHH,
        end: slot.endHH,
        recruiter_id: slot.recruiter_id,
      }));
      setOpenModal(true);
    }
  };

  const openSlotEditor = (slot, block = false) => {
    if (!slot || !canEditSlot(slot)) return;
    setChipSlot(slot);
    setActionSlot(null);
    setChipMenuAnchor(null);
    setBlocking(block);
    setSlotEditOpen(true);
  };

  const handleFormChange = (e) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleDeleteMeeting = async () => {
  if (!editingEvent) return;
  try {
    const headers = { headers: { Authorization: `Bearer ${token}` } };

    if (editingEvent.booked) {
      // Booked appointment: trigger cancel (fires cancel email)
      await api.post(`/api/manager/bookings/${editingEvent.id}/cancel`, {}, headers);
    } else if (editingEvent.availability_id) {
      // Availability chip case (defensive)
      await tryDeleteAvailability(editingEvent.availability_id);
    } else {
      // Legacy non-booked meeting fallback
      const url = isRecruiter
        ? `/recruiter/meetings/${editingEvent.id}`
        : `/api/meetings/${editingEvent.id}`;
      await api.delete(url, headers);
    }

    setOpenModal(false);
    resetForm();
    window.dispatchEvent(new Event("slots:refresh"));
    refreshAll();
  } catch {
    setError("❌ Failed to delete meeting");
  }
};


  const saveManagerMeeting = async () => {
  setIsSubmitting(true);
  try {
    if (editingEvent) {
      // EDIT EXISTING BOOKING — email-sending manager endpoint
      const payload = {
        date: form.date,            // "YYYY-MM-DD" (local)
        start_time: form.start,     // "HH:MM" (local)
        end_time: form.end,         // "HH:MM" (local)
        recruiter_id: form.recruiter_id || undefined,
        notes: form.description || undefined,
        manager_note: form.description || undefined, // ensure note appears in client email
        service_id: form.service_id || undefined,
        auto_adjust: true,
      };

      await api.patch(
        `/api/manager/bookings/${editingEvent.id}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } else {
    // CREATE NEW MEETING — unchanged, but ensure we have a link
      let link = (form.invite_link || "").trim();
      if (!link) {
        const { data } = await api.get(`/utils/generate-jitsi`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        link = data?.link || "";
      }
      const recruiter_ids = Array.isArray(form.recruiter_ids)
        ? form.recruiter_ids
        : form.recruiter_id
          ? [form.recruiter_id]
          : [];
      const payload = { ...form, recruiter_ids, invite_link: link };

      await api.post(`/manager/add-meeting`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
    }

    setSuccessMessage("✅ Saved. Clients will receive an update email.");
    setOpenModal(false);
    resetForm();
    window.dispatchEvent(new Event("slots:refresh"));
    await refreshAll();
  } catch (e) {
    setError(e?.response?.data?.error || "❌ Failed to save");
  } finally {
    setIsSubmitting(false);
  }
};



  const handleSaveMeeting = () => {
    if (!form.date || !form.start || !form.end) return setError("Please fill date, start & end");
    if (!form.title) return setError("Please enter a title");
    if ((!form.recruiter_id || form.recruiter_id === "") && (!form.recruiter_ids || form.recruiter_ids.length === 0)) {
      return setError("Please select at least one employee");
    }

    if (isRecruiter) {
      const selected = recruiters.find((r) => String(r.id) === String(form.recruiter_id));
      if (selected && (!form.candidate_name || !form.candidate_email)) {
        setForm((p) => ({
          ...p,
          candidate_name: `${selected.first_name ?? ""} ${selected.last_name ?? ""}`.trim(),
          candidate_email: selected.email
        }));
      }
      if (form.candidate_name && form.candidate_email) {
        handleRecruiterDirectBooking(form);
      } else {
        handleRecruiterSaveMeeting(form, editingEvent);
      }
    } else {
      saveManagerMeeting();
    }
  };

  // export helpers
  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredEvents);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Schedule");
    XLSX.writeFile(wb, "schedule.xlsx");
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const rows = filteredEvents.map((e) => [
      e.title || (e.booked ? "Booked" : "Available"),
      calendarDateKey(e.start, calendarTimezone),
      moment.parseZone(e.start).tz(calendarTimezone).format("HH:mm"),
      moment.parseZone(e.end).tz(calendarTimezone).format("HH:mm"),
      getEmployeeName(e),
    ]);
    doc.text("Event Schedule", 14, 16);
    doc.autoTable({
      head: [["Title", "Date", "Start", "End", "Recruiter"]],
      body: rows,
      startY: 20
    });
    doc.save("schedule.pdf");
  };

  /* --------------------- availability helpers & endpoints -------------------- */

  // derive availability id from event
  const availabilityIdFromEvent = (ev) => {
    if (ev?.availability_id) return ev.availability_id;
    if (typeof ev?.id === "string" && ev.id.startsWith("avail-")) {
      const n = parseInt(ev.id.replace("avail-",""), 10);
      if (!Number.isNaN(n)) return n;
    }
    return null;
  };

  // A rejected mutation must not be retried through a legacy alias.
  const tryUpdateAvailability = async (id, payload) => {
    await api.put(`/manager/availability/${id}`, payload, { headers: { Authorization: `Bearer ${token}` } });
    return true;
  };

  const tryDeleteAvailability = async (id) => {
    await api.delete(`/manager/availability/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    return true;
  };

  const postAvailabilityDayAction = async (action, payload) => {
    const { data } = await api.post(
      `/api/manager/availability/${action}`,
      payload,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data || {};
  };

  const beginAvailabilityMutation = () => {
    const requestId = availabilityMutationContextRef.current + 1;
    availabilityMutationContextRef.current = requestId;
    setAvailabilityMutationPending(true);
    return requestId;
  };

  const mutationContextIsCurrent = (requestId) =>
    availabilityMutationContextRef.current === requestId;

  const finishAvailabilityMutation = (requestId) => {
    if (mutationContextIsCurrent(requestId)) setAvailabilityMutationPending(false);
  };

  /* --------------------------- event rendering --------------------------- */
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

  // Pro, readable cells in Week/Day
  const renderEventContent = ({ event }) => (
    <EventLabel event={event} zone={calendarTimezone} artist={getEmployeeName(event.extendedProps)}/>
  );

  const eventDidMount = (info) => {
    const xp = info.event.extendedProps || {};
    const emp = getEmployeeName(xp);
    const status = getSlotVisuals(xp).label;
    const start = info.event.start ? moment(info.event.start).tz(calendarTimezone).format(timeFmt12h ? "h:mma" : "HH:mm") : "";
    const end = info.event.end ? moment(info.event.end).tz(calendarTimezone).format(timeFmt12h ? "h:mma" : "HH:mm") : "";
    const svc = xp.service_name ? `\nService: ${xp.service_name}` : "";
    const client = xp.bookingMeta?.client?.full_name || xp.candidate_name ? `\nClient: ${xp.bookingMeta?.client?.full_name || xp.candidate_name}` : "";
    info.el.setAttribute("title", `${status.toUpperCase()} — ${emp}\n${start}–${end}${svc}${client}`);
  };

  // Calendar events with improved status & employee color accents
  const calendarEvents = filteredEvents.map((e) => {
    const empColor = getEmpAccent(e.recruiter_id);
    const visuals = getSlotVisuals(e);
    const kind = getSlotKind(e);
    const protectedTime = !e.booked && (e.protected || (e.created_by_manager && !isManagerUser));
    const color = kind === "blocked" ? theme.palette.grey[600] :
      protectedTime ? theme.palette.warning.main :
        kind === "meeting" ? theme.palette.secondary.main :
          e.booked ? theme.palette.primary.main : theme.palette.success.main;
    return {
      id: e.id,
      title: kind === "blocked" ? "Blocked time" : protectedTime ? "Protected slot" : visuals.label,
      start: e.start,
      end: e.end,
      backgroundColor: alpha(color, 0.13),
      borderColor: color,
      textColor: visuals.text,
      classNames: [e.booked ? "slot-booked" : "slot-available", `slot-${getSlotKind(e)}`],
      extendedProps: { ...e, protected: e.protected || (e.created_by_manager && !isManagerUser), status: e.__status, _empColor: empColor, slotKind: getSlotKind(e), bookingMeta: e.appointment_ids?.length ? bookingCatalogById.get(String(e.appointment_ids[0])) || null : null },
    };
  });

  // Only open an appointment returned by the authorized calendar and catalog.
  const createdEvent = createdAppointment && individualAppointments(calendarEvents, bookingCatalogById).find(event => {
    const { bookingMeta, recruiter_id, appointment_ids } = event.extendedProps;
    return bookingMeta && appointment_ids?.length === 1 &&
      String(appointment_ids[0]) === String(createdAppointment.id) &&
      String(event.extendedProps.availability_id) === String(createdAppointment.availability_id) &&
      matchesAppointment(toUiSlot(event.extendedProps), bookingMeta) &&
      String(bookingMeta.id) === String(createdAppointment.id) &&
      String(recruiter_id) === String(createdAppointment.artist_id) &&
      Date.parse(event.start) === Date.parse(createdAppointment.start_utc);
  });
  const closeBooking = () => {
    setCreatedAppointment(null);
    setBookingSlot(null);
  };
  const openCreated = () => {
    if (!createdEvent) return;
    closeBooking();
    handleChipClick(toUiSlot(createdEvent.extendedProps));
  };

  // Common props
  const selectTeam = ids => {
    setTeamIds(ids.length > 1 ? ids : []);
    setSelectedRecruiter(ids.length === 1 ? ids[0] : "all");
  };
  const teamView = calendarView === "team" && isManagerUser;
  const team = isManagerUser ? {
    permissions, expanded, showFree: !statusFilter.length,
    artists: recruiters.filter(r => departmentFilter === "all" || String(r.department_id) === String(departmentFilter))
      .map(r => ({ id: r.id, name: recruiterDisplayName(r) })),
    selected: selectedRecruiter,
    selectedIds: teamIds.map(String),
    query: teamSearch,
    clearFilters: () => {
      setTeamSearch("");
      selectTeam([]);
    },
    events: calendarView === "team" ? individualAppointments(calendarEvents, bookingCatalogById) : [],
  } : undefined;

  const departmentControl = (
    <FormControl sx={{ minWidth: 0, flex: "1 1 185px" }}>
      <InputLabel id="team-availability-department-label">Department</InputLabel>
      <Select
        id="team-availability-department"
        labelId="team-availability-department-label"
        size="small"
        value={departmentFilter}
        label="Department"
        sx={{ minHeight: 48 }}
        onChange={(e) => {
          rosterRequest.current += 1;
          setDepartmentFilter(e.target.value);
          setRecruiters([]);
          setRosterPending(true);
          setTeamSearch("");
          selectTeam([]);
        }}
      >
        <MenuItem value="all">All Departments</MenuItem>
        {departments.map((d) => (
          <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
        ))}
      </Select>
    </FormControl>
  );

  const baseCalProps = {
    plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin, luxonPlugin],
    timeZone: calendarTimezone,
    events: calendarEvents,
    weekends: showWeekends,
    nowIndicator: true,
    // Desktop month view uses a compact bounded grid; FullCalendar collapses
    // dense cells behind its accessible "+ more" control. Mobile keeps its
    // natural height so touch users can scroll through every week.
    expandRows: calendarView !== "dayGridMonth" || !isSmDown,
    dayMaxEvents: calendarView === "dayGridMonth" && !isSmDown ? true : 4,
    displayEventEnd: true,
    stickyHeaderDates: true,
    navLinks: false,
    scrollTime: "08:00:00",
    slotEventOverlap: false,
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
    titleFormat: isSmDown ? { month: "short", day: "numeric" } : { month: "long", day: "numeric", year: "numeric" },
  };

  /* ---------------- Recompute suggested window from FREE slots --------------- */
  // Uses local "HH:MM" directly (safe lexicographic compare)
  useEffect(() => {
    // target employees: selected, else all visible in this day rail
    const targetIds =
      selectedRecruiter !== "all"
        ? [String(selectedRecruiter)]
        : Array.from(new Set(daySlots.map((s) => String(s.recruiter_id))));

    const free = daySlots.filter(
      (s) => !s.booked && targetIds.includes(String(s.recruiter_id))
    );
    if (!free.length) return;

    let earliest = "23:59";
    let latest = "00:00";
    for (const s of free) {
      if (s.startHH && s.startHH < earliest) earliest = s.startHH;
      if (s.endHH && s.endHH > latest) latest = s.endHH;
    }
    setDayWindow({ start: earliest, end: latest });
  }, [daySlots, selectedRecruiter]);

  const meetingControls = (
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <Button
            startIcon={<AddIcon />}
            variant="contained"
            onClick={() => {
              setEditingEvent(null);
              setForm({
                title: "New Meeting",
                date: selectedDate,
                start: "09:00",
                end: "09:30",
                recruiter_id: selectedRecruiter !== "all" ? selectedRecruiter : "",
                location: "",
                invite_link: "",
                description: "",
                attendees: [],
                candidate_name: "",
                candidate_email: ""
              });
              setOpenModal(true);
            }}
          >
            Add meeting
          </Button>
          <Button variant="outlined" onClick={() => refreshAll()}>
            Refresh
          </Button>
          <Tooltip title="Export CSV/XLSX">
            <IconButton onClick={exportToExcel} aria-label="Export team availability"><DownloadIcon /></IconButton>
          </Tooltip>
    </Stack>
  );

  /* ------------------------------- UI --------------------------------- */
  return (
    <Box
      sx={{
        my: calendarView === "team" ? 0 : { xs: 0, sm: 4 },
        minWidth: 0,
        ...surface,
        ...vars,
        display: "flex",
        flexDirection: "column",
        minHeight: calendarView === "team" ? 0 : { xs: "auto", md: "calc(100vh - 220px)" },
        gap: calendarView === "team" ? 0.5 : { xs: 0.5, sm: 2 },
      }}
    >
      {/* Scoped FullCalendar polish for this surface only. */}
      <GlobalStyles
        styles={{
          ".team-availability-calendar .fc .fc-timegrid-slot": {
            height: compactDensity ? 28 : 34,
          },
          ".team-availability-calendar .fc .fc-timegrid-axis-cushion, .team-availability-calendar .fc .fc-timegrid-slot-label-cushion": {
            fontSize: 12,
          },
          ".team-availability-calendar .fc .fc-timegrid-event": {
            borderRadius: 1,
            boxShadow: theme.shadows[1],
          },
          ".team-availability-calendar .fc .fc-event, .team-availability-calendar .fc .fc-daygrid-event, .team-availability-calendar .fc .fc-daygrid-dot-event, .team-availability-calendar .fc .fc-daygrid-block-event, .team-availability-calendar .fc .fc-timegrid-event": {
            borderRadius: "6px !important",
          },
          ".team-availability-calendar .fc .fc-event-main, .team-availability-calendar .fc .fc-event-main-frame": {
            borderRadius: "6px !important",
            overflow: "hidden",
          },
          ".team-availability-calendar .fc .fc-timegrid-event .fc-event-time": {
            fontWeight: 700,
            fontSize: 11,
            paddingLeft: 4,
          },
          ".team-availability-calendar .fc .fc-timegrid-event .fc-event-title": {
            fontSize: 11,
          },
          ".team-availability-calendar .fc .fc-button": {
            color: theme.palette.text.primary,
            backgroundColor: alpha(theme.palette.background.paper, 0.9),
            borderColor: theme.palette.divider,
            boxShadow: "none",
          },
          ".team-availability-calendar .fc .fc-button:hover": {
            backgroundColor: alpha(theme.palette.primary.main, 0.08),
            borderColor: alpha(theme.palette.primary.main, 0.3),
          },
          ".team-availability-calendar .fc .fc-button-primary:not(:disabled).fc-button-active": {
            backgroundColor: alpha(theme.palette.primary.main, 0.18),
            borderColor: alpha(theme.palette.primary.main, 0.45),
            color: theme.palette.primary.main,
          },
          ".team-availability-calendar .fc .fc-button:focus-visible": {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 2,
          },
          ".team-availability-calendar .fc .fc-toolbar-title": {
            fontWeight: 700,
            color: theme.palette.text.primary,
          },
          ".team-availability-calendar .fc .fc-col-header-cell-cushion": {
            color: theme.palette.text.primary,
            fontWeight: 600,
          },
          ".team-availability-calendar .fc .fc-more-link": {
            color: theme.palette.text.primary,
          },
        }}
      />

      <Stack
        direction={{ xs: "column", md: "row" }}
        alignItems={{ xs: "flex-start", md: "center" }}
        justifyContent="space-between"
        spacing={2}
        sx={{ mb: calendarView === "team" ? 0 : { xs: 0, sm: 2 } }}
      >
        <Box>
          {calendarView !== "team" && <Typography sx={{ display: { xs: "none", sm: "block" } }} variant="h5" fontWeight={700}>
            Team Availability
          </Typography>}
          {calendarView !== "team" && <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
            Manage bookable slots for employees.
          </Typography>}
          <Typography variant="caption" color="text.secondary">
            Calendar timezone: {tzLabel}
          </Typography>
        </Box>
        {calendarView === "team" && onExpand && <Button size="small" onClick={onExpand}>
          {expanded ? "Exit expanded view" : "Expand calendar"}
        </Button>}
        {!isSmDown && calendarView !== "team" && meetingControls}
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {successMessage && (
        <Snackbar open autoHideDuration={6500} onClose={() => setSuccessMessage("")}>
          <Alert severity="success" onClose={() => setSuccessMessage("")}>{successMessage}</Alert>
        </Snackbar>
      )}

      {teamView && (
        <Stack direction="row" gap={1.25} useFlexGap flexWrap="wrap" alignItems="center" sx={{ my: 1 }}>
          {departmentControl}
          <EmployeePicker employees={team.artists}
            selected={selectedRecruiter === "all" ? teamIds : [selectedRecruiter]}
            onSelect={selectTeam} emptyLabel="All employees" search={teamSearch} onSearch={setTeamSearch}
            disabled={rosterPending || !team.artists.length} />
        </Stack>
      )}

      <Accordion
        defaultExpanded={false}
        disableGutters
        sx={{
          mb: calendarView === "team" ? 0 : { xs: 0, sm: 2 },
          borderRadius: 1,
          border: `1px solid ${theme.palette.divider}`,
          backgroundColor: theme.palette.background.paper,
          "&::before": { display: "none" },
        }}
        elevation={0}
      >
        <AccordionSummary
          expandIcon={<ExpandMoreIcon />}
          aria-controls="team-availability-filter-options"
          id="team-availability-filter-options-header"
          sx={{ px: { xs: 1, sm: 2 }, minHeight: 44,
            "& .MuiAccordionSummary-content": { minWidth: 0, my: 0.5 } }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography fontWeight={700} variant="body2">Filters &amp; calendar options</Typography>
            <Typography variant="caption" display="block" color="text.secondary" noWrap>
              {activeFilterSummary}
            </Typography>
          </Box>
        </AccordionSummary>
        <AccordionDetails id="team-availability-filter-options" sx={{ pt: 0 }}>
          {(isSmDown || calendarView === "team") && meetingControls}
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ xs: "stretch", md: "center" }} useFlexGap flexWrap="wrap">
        {!teamView && <>
          {departmentControl}
        <FormControl sx={{ minWidth: 200, flex: 1 }}>
          <InputLabel id="team-availability-employee-label">Employee</InputLabel>
          <Select
            id="team-availability-employee"
            labelId="team-availability-employee-label"
            size="small"
            value={selectedRecruiter}
            label="Employee"
            onChange={(e) => setSelectedRecruiter(e.target.value)}
            disabled={recruiters.length === 0}
          >
            <MenuItem value="all">All Employees</MenuItem>
            {recruiters.map((r) => {
              const label = recruiterDisplayName(r);
              return <MenuItem key={r.id} value={r.id}>{label}</MenuItem>;
            })}
          </Select>
        </FormControl>

        </>}
        <FormControl sx={{ minWidth: 200, flex: 1 }}>
          <InputLabel id="team-availability-status-label">Slot Status</InputLabel>
          <Select
            id="team-availability-status"
            labelId="team-availability-status-label"
            multiple
            size="small"
            value={statusFilter}
            label="Slot Status"
            onChange={(e) => setStatusFilter(e.target.value)}
            renderValue={(vals) => (vals.length ? vals.join(", ") : "All")}
          >
            <MenuItem value="available">
              <Chip size="small" label="Available" sx={{ bgcolor: ui.available.bg, color: ui.available.text }} />
            </MenuItem>
            <MenuItem value="booked">
              <Chip size="small" label="Booked" sx={{ bgcolor: ui.booked.bg, color: ui.booked.text }} />
            </MenuItem>
          </Select>
        </FormControl>

        <FormControlLabel
          control={
            <Checkbox
              checked={includeArchived}
              onChange={(e) => {
                setIncludeArchived(e.target.checked);
                setTeamSearch("");
                selectTeam([]);
              }}
            />
          }
          label="Show archived employees"
        />

          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap" sx={{ ml: "auto" }}>
            {canCloseSlots && (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={selectedRecruiter === "all" || availabilityMutationPending}
                  onClick={(e) => setDayMenuAnchor(e.currentTarget)}
                >
                  Day actions
                </Button>
                <Menu anchorEl={dayMenuAnchor} open={Boolean(dayMenuAnchor)} onClose={() => setDayMenuAnchor(null)}>
                  <MenuItem onClick={() => { setDayMode("close-day"); setDayDialogOpen(true); setDayMenuAnchor(null); }}>Close entire day</MenuItem>
                  <MenuItem onClick={() => { setDayMode("close-after"); setDayDialogOpen(true); setDayMenuAnchor(null); }}>Close rest of day…</MenuItem>
                  <MenuItem onClick={() => { setDayMode("close-before"); setDayDialogOpen(true); setDayMenuAnchor(null); }}>Close before time…</MenuItem>
                  <MenuItem onClick={() => { setDayMode("keep-range"); setDayDialogOpen(true); setDayMenuAnchor(null); }}>Keep only time range…</MenuItem>
                </Menu>
              </>
            )}
            {!isSmDown && (
              <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                <Chip size="small" label="Available" sx={{ bgcolor: ui.available.bg, color: ui.available.text }} />
                <Chip size="small" label="Booked" sx={{ bgcolor: ui.booked.bg, color: ui.booked.text }} />
              </Stack>
            )}
          </Stack>
        </Stack>
        </AccordionDetails>
      </Accordion>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Paper
          className="team-availability-calendar"
          onPointerDownCapture={event => {
            touchTarget.current = event.pointerType === "touch" ? event.target.closest(".fc-event") : null;
          }}
          onPointerCancelCapture={() => { touchTarget.current = null; }}
          sx={{
            p: calendarView === "team" ? 0.5 : { xs: 0.75, sm: compactDensity ? 1 : 2 },
            minHeight: 0,
            borderRadius: 1,
            border: `1px solid ${theme.palette.divider}`,
            overflowX: calendarView === "team" ? "visible" : "auto",
            overflowY: "visible",
            width: "100%",
            maxWidth: "100%",
          }}
          elevation={0}
        >
          <BookingCalendar calendarRef={calRef} props={baseCalProps} mobile={isSmDown}
            view={calendarView} changeView={view => {
              setTeamSearch("");
              setTeamIds([]);
              setCalendarView(view);
            }} date={selectedDate} selectDate={selectCalendarDate}
            ready={eventsReady} failed={error === "Failed to fetch events"}
            onMismatch={() => setError(selectionChanged)} artist={getEmployeeName} team={team}/>
        </Paper>

        {calendarView !== "team" && <Paper ref={daySlotsRef} sx={{ p: 2, scrollMarginTop: 72, display: { xs: focusDaySlots ? "block" : "none", sm: "block" } }} elevation={0} variant="outlined">
        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "flex-start", sm: "center" }} spacing={1} sx={{ mb: 1 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            {formatCalendarDateLabel(selectedDate, undefined, calendarTimezone)} — {daySlots.length} slot(s)
          </Typography>

          <Box sx={{ flexGrow: 1, display: { xs: "none", sm: "block" } }} />

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ width: { xs: "100%", sm: "auto" } }}>
            {/* Edit available window (single or many employees) */}
            {canCloseSlots && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => setDayWindowOpen(true)}
                disabled={selectedRecruiter === "all" || availabilityMutationPending}
                sx={{ minWidth: 180 }}
                fullWidth
              >
                Edit Available Window…
              </Button>
            )}

            {/* Quick close entire day — per-employee local date */}
            {canCloseSlots && (
              <Button
                size="small"
                variant="outlined"
                color="error"
                disabled={selectedRecruiter === "all" || availabilityMutationPending}
                sx={{ minWidth: 140 }}
                fullWidth
                onClick={() => {
                  setDayMode("close-day");
                  setDayDialogOpen(true);
                }}
              >
                Close day
              </Button>
            )}

            <Button size="small" onClick={() => refreshAll()} sx={{ minWidth: 120 }} fullWidth>
              Refresh
            </Button>
          </Stack>
        </Stack>

        {canCloseSlots && selectedRecruiter === "all" && (
          <Alert severity="info" sx={{ mb: 1.5 }}>
            Select one employee to edit an available window or close a day. This keeps the displayed timezone and the employee-local action date aligned.
          </Alert>
        )}

        {daySlots.length === 0 ? (
          <Box sx={{ py: 3, textAlign: "center" }}>
            <Typography fontWeight={600}>No availability or bookings for this day</Typography>
            <Typography variant="body2" color="text.secondary">
              Choose another date or adjust the filters.
            </Typography>
          </Box>
        ) : (
          <Stack spacing={2}>
            {daySlotGroups.map((group) => (
              <Box key={group.key}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                  <Typography variant="subtitle2" fontWeight={700}>
                    {group.employeeName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {group.slots.length} slot{group.slots.length === 1 ? "" : "s"}
                  </Typography>
                </Stack>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" },
                    gap: 1,
                  }}
                >
                  {group.slots.map((s) => {
                    const visuals = getSlotVisuals(s);
                    const clientName = s.bookingMeta?.client?.full_name || s.candidate_name || "";
                    const serviceName = s.service_name || s.bookingMeta?.service?.name || "";
                    const capacityLabel = s.mode === "group" && Number.isFinite(s.capacity)
                      ? `${Number(s.booked_count || 0)}/${s.capacity} booked • ${Number.isFinite(s.seats_left) ? s.seats_left : 0} left`
                      : "";
                    return (
                      <Paper
                        key={`${s.startISO}-${s.recruiter_id}`}
                        variant="outlined"
                        role="button"
                        tabIndex={0}
                        onClick={() => handleChipClick(s)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            handleChipClick(s);
                          }
                        }}
                        sx={{
                          p: 1.25,
                          borderRadius: 1,
                          borderColor: visuals.border,
                          borderLeft: `4px solid ${getEmpAccent(s.recruiter_id)}`,
                          bgcolor: alpha(visuals.bg, theme.palette.mode === "dark" ? 0.7 : 0.55),
                          cursor: "pointer",
                          minWidth: 0,
                          "&:hover": { borderColor: getEmpAccent(s.recruiter_id), boxShadow: theme.shadows[1] },
                          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                        }}
                      >
                        <Stack direction="row" spacing={1} alignItems="flex-start">
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                              <Typography fontWeight={700} variant="body2">
                                {s.startHH}–{s.endHH}
                              </Typography>
                              <Chip
                                size="small"
                                label={getSlotKindLabel(s)}
                                sx={{
                                  height: 22,
                                  borderRadius: 1,
                                  bgcolor: visuals.bg,
                                  border: `1px solid ${visuals.border}`,
                                  color: visuals.text,
                                  "& .MuiChip-label": { px: 0.75, fontWeight: 700 },
                                }}
                              />
                            </Stack>
                            {(serviceName || clientName || capacityLabel) ? (
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                                {[serviceName, clientName, capacityLabel].filter(Boolean).join(" • ")}
                              </Typography>
                            ) : null}
                          </Box>
                          {!s.booked && (s.protected || (s.created_by_manager && !isManagerUser)) ? (
                            <Typography variant="caption">{t("availabilityFeedback.locked")}</Typography>
                          ) : canEditSlot(s) ? (
                            <Tooltip title={`Edit availability for ${group.employeeName}`}>
                              <IconButton
                                size="small"
                                aria-label={`Edit ${s.startHH} availability for ${group.employeeName}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setChipSlot(s);
                                  setChipMenuAnchor(event.currentTarget);
                                }}
                              >
                                <MoreVertIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          ) : null}
                        </Stack>
                      </Paper>
                    );
                  })}
                </Box>
              </Box>
            ))}
          </Stack>
        )}
      </Paper>}
      </Box>

      {/* Create/Edit modal (unchanged core) */}
      <Modal open={openModal} onClose={() => setOpenModal(false)}>
        <Box
          sx={{
            p: 3,
            bgcolor: "background.paper",
            borderRadius: 1,
            maxWidth: 520,
            mx: "auto",
            mt: 6,
            boxShadow: 6,
          }}
        >
          <Typography variant="h6" fontWeight={700} gutterBottom>
            {editingEvent ? "Edit Booking" : "Add Meeting"}
          </Typography>

          <Stack spacing={2}>
            <TextField label="Title" name="title" value={form.title} onChange={handleFormChange} fullWidth />
            <ThemedDateField label="Date" name="date" value={form.date} onChange={handleFormChange} fullWidth />
            <Stack direction="row" spacing={2}>
              <ThemedTimeField label="Start" name="start" value={form.start} onChange={handleFormChange} fullWidth />
              <ThemedTimeField label="End" name="end" value={form.end} onChange={handleFormChange} fullWidth />
            </Stack>
            <FormControl fullWidth>
              <InputLabel>Employees</InputLabel>
              <Select
                multiple
                label="Employees"
                name="recruiter_ids"
                value={form.recruiter_ids || (form.recruiter_id ? [form.recruiter_id] : [])}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    recruiter_ids: e.target.value,
                    recruiter_id: Array.isArray(e.target.value) && e.target.value.length ? e.target.value[0] : "",
                  }))
                }
                renderValue={(selected) =>
                  recruiters
                    .filter((r) => selected.includes(r.id))
                    .map(recruiterDisplayName)
                    .join(", ")
                }
              >
                {recruiters.map((r) => {
                  const label = recruiterDisplayName(r);
                  return <MenuItem key={r.id} value={r.id}>{label}</MenuItem>;
                })}
              </Select>
            </FormControl>

            <Stack direction="row" spacing={1} justifyContent="flex-end">
              {editingEvent && (
                <Button color="error" startIcon={<DeleteIcon />} onClick={handleDeleteMeeting}>
                  Delete
                </Button>
              )}
              <Button variant="contained" onClick={handleSaveMeeting} disabled={isSubmitting}>
                {editingEvent ? "Save" : "Create"}
              </Button>
            </Stack>
          </Stack>
        </Box>
      </Modal>

      {bookingOptions && <Dialog sx={dialog} open onClose={() => setBookingOptions(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Choose an appointment</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1}>
            <Typography>{getEmployeeName(bookingOptions)} · {bookingOptions.localDate} · {bookingOptions.tz}</Typography>
            {bookingOptions.appointment_ids.map(id => {
              const booking = bookingCatalogById.get(String(id));
              return (
                <Button key={id} variant="outlined" onClick={() => {
                  setBookingOptions(null);
                  handleChipClick({ ...bookingOptions, appointment_ids: [id], primaryAppointmentId: id,
                    startISO: booking?.start_iso_local || bookingOptions.startISO,
                    endISO: booking?.end_iso_local || bookingOptions.endISO,
                    localDate: booking?.local_date || bookingOptions.localDate,
                    startHH: booking?.local_start_time || bookingOptions.startHH,
                    endHH: booking?.local_end_time || bookingOptions.endHH,
                    bookingMeta: booking, service_name: booking?.service?.name,
                    candidate_name: "", candidate_email: "", meeting_link: "", notes: "" });
                }}>
                  {[booking?.local_start_time, booking?.service?.name, booking?.client?.full_name,
                    `Booking #${id}`].filter(Boolean).join(" · ")}
                </Button>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setBookingOptions(null)}>Close</Button></DialogActions>
      </Dialog>}
      {bookedSlotOpen && selectedBookedSlot && !(surface && (bookingRescheduleOpen || reassignFor)) && <Dialog sx={dialog} open onClose={closeBookedSlotDialog} maxWidth="sm" fullWidth
        PaperProps={{ sx: { m: { xs: 1, sm: 4 }, width: { xs: "calc(100% - 16px)", sm: "100%" } } }}>
        <DialogTitle>{confirmCancellation ? "Cancel this appointment?" : getSlotKindLabel(selectedBookedSlot)}</DialogTitle>
        <DialogContent dividers>
          <BookingDetails slot={selectedBookedSlot} artist={getEmployeeName(selectedBookedSlot)} />
          {confirmCancellation && <Alert severity="warning">This will cancel the selected appointment.</Alert>}
        </DialogContent>
        <DialogActions sx={{ p: 1.5, gap: 1, flexWrap: "wrap", "& button": {
          minHeight: 44, textTransform: "none", flex: { xs: "1 1 42%", sm: "1 1 auto" },
        } }}>
          {confirmCancellation ? <>
            <Button disabled={bookedSlotLoading} onClick={() => setConfirmCancellation(false)}>Keep appointment</Button>
            <Button color="error" variant="contained" onClick={handleCancelBookedSlot} disabled={bookedSlotLoading}>
              Confirm cancellation
            </Button>
          </> : <>
          {isManagerUser && selectedBookedSlot.primaryAppointmentId && paymentAction &&
            <Button variant="contained" onClick={() => openPaymentHub(paymentAction.intent)}>{paymentAction.label}</Button>}
          {(selectedBookedSlot.bookingMeta?.meeting_link || selectedBookedSlot.meeting_link) &&
            <Button variant="outlined" onClick={openMeetingLink}>Join meeting</Button>}
          {isManagerUser && selectedBookedSlot.primaryAppointmentId && <>
            {permissions.can_view_clients && selectedBookedSlot.bookingMeta?.client?.id &&
              <Button onClick={() => { window.location.href = "/manager/clients/" + encodeURIComponent(selectedBookedSlot.bookingMeta.client.id); }}>
                View client
              </Button>}
            {selectedBookedSlot.bookingMeta?.id && selectedBookedSlot.bookingMeta.status === "booked" &&
              <Button variant="outlined" onClick={() => setReassignFor(selectedBookedSlot.bookingMeta)}>Reassign employee</Button>}
            {paymentAction?.refundable && <Button variant="outlined" onClick={() => openPaymentHub("refund")}>Refund</Button>}
            <Button variant="outlined" onClick={openBookingRescheduleDialog} disabled={bookedSlotLoading}>
              Reschedule
            </Button>
            <Button color="error" onClick={() => setConfirmCancellation(true)} disabled={bookedSlotLoading}>
              Cancel booking
            </Button>
          </>}
          <Button onClick={closeBookedSlotDialog}>Close</Button>
          </>}
        </DialogActions>
      </Dialog>}

      <Dialog sx={dialog} open={bookingRescheduleOpen}
        onClose={bookedSlotLoading ? undefined : () => setBookingRescheduleOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Reschedule booking</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {surface && selectedBookedSlot && <RescheduleSummary slot={selectedBookedSlot}
              artist={getEmployeeName(selectedBookedSlot)} form={bookingRescheduleForm} calendarTimezone={calendarTimezone} />}
            <ThemedDateField
              label="Date"
              value={bookingRescheduleForm.date}
              onChange={(e) => setBookingRescheduleForm((p) => ({ ...p, date: e.target.value }))}
              fullWidth
            />
            <Stack direction="row" spacing={2}>
              <TextField type="time" InputLabelProps={{ shrink: true }} sx={{ minWidth: 0 }}
                label="Start"
                value={bookingRescheduleForm.start.slice(0, 5)}
                onChange={(e) => setBookingRescheduleForm((p) => ({ ...p, start: e.target.value }))}
                fullWidth
                inputProps={{ step: 300 }}
              />
              <TextField type="time" InputLabelProps={{ shrink: true }} sx={{ minWidth: 0 }}
                label="End"
                value={bookingRescheduleForm.end.slice(0, 5)}
                onChange={(e) => setBookingRescheduleForm((p) => ({ ...p, end: e.target.value }))}
                fullWidth
                inputProps={{ step: 300 }}
              />
            </Stack>
            <Alert severity="info">
              Rescheduling keeps the booking active and updates the occupied slot.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={bookedSlotLoading} onClick={() => setBookingRescheduleOpen(false)}>{surface ? "Back" : "Cancel"}</Button>
          <Button variant="contained" onClick={handleRescheduleBookedSlot} disabled={bookedSlotLoading}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {reassignFor && isManagerUser && <ReassignBookingDialog booking={reassignFor} recruiters={recruiters} departments={departments}
        currentArtist={getEmployeeName(selectedBookedSlot)}
        onClose={() => setReassignFor(null)} onSuccess={() => {
          closeBookedSlotDialog();
          setSuccessMessage("Employee reassigned.");
          refreshAll();
        }}/>}
      {bookingSlot && isManagerUser && <Dialog sx={dialog} open fullWidth maxWidth="sm" fullScreen={isSmDown}
        onClose={closeBooking} aria-labelledby="calendar-booking-title">
        <DialogContent><ClientBookingView token={token} initialSlot={bookingSlot} calendarTimezone={calendarTimezone}
          onCreated={refreshAll} onReturn={closeBooking} onViewAppointment={createdEvent ? openCreated : undefined}
          onBooked={(id, item) => setCreatedAppointment({ id, artist_id: item.artist_id, availability_id: item.availability_id, start_utc: item.start_utc })}/>
        </DialogContent>
        {(!surface || !createdAppointment) && <DialogActions><Button onClick={closeBooking}>Close</Button></DialogActions>}
      </Dialog>}
      {actionSlot && <SlotActions slot={actionSlot} mobile={isSmDown} artist={getEmployeeName(actionSlot)}
        onClose={() => setActionSlot(null)}
        onBook={isManagerUser && actionSlot.availability_id && !actionSlot.booked && !actionSlot.protected &&
          !actionSlot.blocked && actionSlot.recruiter_id && Date.parse(actionSlot.startISO) > Date.now() &&
          (actionSlot.mode !== "group" || actionSlot.seats_left > 0)
          ? () => { setBookingSlot(actionSlot); setActionSlot(null); } : undefined}
        onBlock={canEditSlot(actionSlot) && !deniedForSelf(actionSlot.recruiter_id, "can_close_slots")
          ? () => openSlotEditor(actionSlot, true) : undefined}
        onEdit={canEditSlot(actionSlot) ? () => openSlotEditor(actionSlot) : undefined}
        onDelete={canEditSlot(actionSlot) ? () => { setChipSlot(actionSlot); setActionSlot(null); setConfirmDelete(true); } : undefined}
        onMeeting={canManageTeam && !actionSlot.protected && !actionSlot.blocked && actionSlot.recruiter_id &&
          !deniedForSelf(actionSlot.recruiter_id, "can_edit_availability") ?
          () => { setActionSlot(null); handleChipClick(actionSlot); } : undefined}/>}
      {confirmDelete && <DeleteSlotDialog onClose={() => setConfirmDelete(false)}
        onDelete={async () => {
          if (!canEditSlot(chipSlot)) return;
          setConfirmDelete(false);
          try {
            await tryDeleteAvailability(availabilityIdFromEvent(chipSlot));
            setSuccessMessage("Availability deleted");
            fetchEvents();
          } catch { setError("Failed to delete slot."); }
        }}/>}
      {/* Slot chip menu & Edit availability dialog */}
      <Menu anchorEl={chipMenuAnchor} open={Boolean(chipMenuAnchor)} onClose={() => setChipMenuAnchor(null)}>
        <MenuItem
          onClick={() => openSlotEditor(chipSlot)}
        >
          <EditOutlinedIcon fontSize="small" style={{ marginRight: 8 }} />
          Edit slot…
        </MenuItem>
        <MenuItem
          onClick={() => { setChipMenuAnchor(null); setConfirmDelete(true); }}
        >
          <DeleteOutlineIcon fontSize="small" style={{ marginRight: 8 }} />
          Delete slot
        </MenuItem>
      </Menu>

      {slotEditOpen && <AvailabilityEditor slot={chipSlot} mobile={isSmDown} artist={getEmployeeName(chipSlot)}
        blockUrl={blocking ? `/api/manager/availability/${availabilityIdFromEvent(chipSlot)}/block` : undefined}
        onClose={() => setSlotEditOpen(false)}
        onSave={async values => {
          if (!canEditSlot(chipSlot)) return;
          await tryUpdateAvailability(availabilityIdFromEvent(chipSlot), values);
          setSlotEditOpen(false);
          setSuccessMessage("Availability updated");
          refreshAll();
        }}
        onDelete={blocking ? undefined : () => { setSlotEditOpen(false); setConfirmDelete(true); }}
        onBlocked={() => { setSlotEditOpen(false); setSuccessMessage("Time blocked"); refreshAll(); }}/>}

      {/* Day bulk action dialog */}
      <Dialog sx={dialog} open={dayDialogOpen} onClose={() => setDayDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>
          {dayMode === "close-day" && "Close entire day"}
          {dayMode === "close-after" && "Close rest of day"}
          {dayMode === "close-before" && "Close before time"}
          {dayMode === "keep-range" && "Keep only time range"}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {(dayMode === "close-after" || dayMode === "close-before") && (
              <ThemedTimeField
                label={dayMode === "close-after" ? "From time" : "Until time"}
                value={dayTimeA}
                onChange={(e) => setDayTimeA(e.target.value)}
                inputProps={{ step: 300 }}
                fullWidth
              />
            )}
            {dayMode === "keep-range" && (
              <Stack direction="row" spacing={2}>
                <ThemedTimeField label="Start time" value={dayTimeA} onChange={(e) => setDayTimeA(e.target.value)} inputProps={{ step: 300 }} fullWidth />
                <ThemedTimeField label="End time" value={dayTimeB} onChange={(e) => setDayTimeB(e.target.value)} inputProps={{ step: 300 }} fullWidth />
              </Stack>
            )}
            <Alert severity="info">
              Target: {selectedEmployee ? recruiterDisplayName(selectedEmployee) : "Select one employee"}<br />
              Date: {selectedDate} in {calendarTimezone}.
            </Alert>
            {dayMode === "close-day" && (
              <Typography variant="body2" color="text.secondary">
                This removes free availability for the selected employee and day. Existing bookings are not cancelled, and attendance, payroll, refunds, and shifts are unchanged.
              </Typography>
            )}
            {dayMode === "keep-range" && (
              <Typography variant="body2" color="text.secondary">
                This keeps existing free slots whose employee-local start falls inside the range. It does not create, extend, or reopen availability.
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDayDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={selectedRecruiter === "all" || availabilityMutationPending}
            onClick={async () => {
              if (!canCloseSlots) { setError("You do not have permission to change availability."); return; }
              if (selectedRecruiter === "all") { setError("Select one employee before changing availability."); return; }

              const requestId = beginAvailabilityMutation();
              try {
                const payload = { recruiter_id: selectedRecruiter, date: selectedDate };
                let action = dayMode;
                if (dayMode === "close-after") payload.from_time = dayTimeA;
                if (dayMode === "close-before") payload.until_time = dayTimeA;
                if (dayMode === "keep-range") {
                  if (!dayTimeA || !dayTimeB || dayTimeA >= dayTimeB) {
                    setError("Start time must be earlier than end time.");
                    return;
                  }
                  payload.start_time = dayTimeA;
                  payload.end_time = dayTimeB;
                }
                const result = await postAvailabilityDayAction(action, payload);
                if (!mutationContextIsCurrent(requestId)) return;

                setDayDialogOpen(false);
                setSuccessMessage(
                  availabilityFeedback(result, t)
                );
                await refreshAll();
              } catch (e) {
                if (mutationContextIsCurrent(requestId)) {
                  setError(e?.response?.data?.error || "Failed to update day availability.");
                }
              } finally {
                finishAvailabilityMutation(requestId);
              }
            }}
          >
            Apply
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Available Window dialog */}
      <Dialog sx={dialog} open={dayWindowOpen} onClose={() => setDayWindowOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Edit available window</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Alert severity="info">
              Date: <strong>{selectedDate}</strong><br/>
              Employee: <strong>{selectedEmployee ? recruiterDisplayName(selectedEmployee) : "Select one employee"}</strong><br/>
              Timezone: <strong>{calendarTimezone}</strong>
            </Alert>

            <Typography variant="body2" color="text.secondary">
              Current available span detected from today’s <em>free</em> slots:
            </Typography>

            <Stack direction="row" spacing={2}>
              <ThemedTimeField
                label="Start"
                value={dayWindow.start}
                onChange={(e) => setDayWindow((w) => ({ ...w, start: e.target.value }))}
                inputProps={{ step: 300 }}
                fullWidth
              />
              <ThemedTimeField
                label="End"
                value={dayWindow.end}
                onChange={(e) => setDayWindow((w) => ({ ...w, end: e.target.value }))}
                inputProps={{ step: 300 }}
                fullWidth
              />
            </Stack>

            <Typography variant="body2" color="text.secondary">
              We will keep only the free slots that start within this range. Booked time is never touched.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDayWindowOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={selectedRecruiter === "all" || availabilityMutationPending}
            onClick={async () => {
              if (!canCloseSlots || selectedRecruiter === "all") {
                setError("Select one employee before changing availability.");
                return;
              }
              const requestId = beginAvailabilityMutation();
              try {
                const start = dayWindow.start;
                const end   = dayWindow.end;
                if (!start || !end || start >= end) {
                  setError("Start time must be earlier than end time.");
                  return;
                }
                const result = await postAvailabilityDayAction("keep-range", {
                  recruiter_id: selectedRecruiter,
                  date: selectedDate,
                  start_time: start,
                  end_time: end,
                });
                if (!mutationContextIsCurrent(requestId)) return;

                setDayWindowOpen(false);
                setSuccessMessage(
                  availabilityFeedback(result, t)
                );
                await refreshAll();
              } catch (e) {
                if (mutationContextIsCurrent(requestId)) {
                  const msg = e?.response?.data?.error || "Failed to update available window.";
                  setError(msg);
                }
              } finally {
                finishAvailabilityMutation(requestId);
              }
            }}
          >
            Apply
          </Button>
        </DialogActions>
      </Dialog>

      {/* Full Screen Dialog with calendar */}
      {/* Full Screen dialog removed per enterprise layout */}
    </Box>
  );
};

export default AllEmployeeSlotsCalendar;
