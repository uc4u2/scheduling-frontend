/* eslint-disable react-hooks/exhaustive-deps */
// src/pages/sections/management/ManagerBookings.js
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
  Alert,
  Chip,
  Toolbar,
  IconButton,
  Tooltip,
  FormControlLabel,
  Checkbox,
  Menu as MuiMenu,
  Backdrop,
  InputAdornment,
  Link,
  useMediaQuery,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import ThemedDateField, { ThemedTimeField } from "../../../components/ui/ThemedDateField";
import { api } from "../../../utils/api";
import { DateTime } from "luxon";
import { managerAppointmentTimes, managerWallTimeChoices, managerEndTimeChoices } from "./managerAppointmentTime";
import { getUserTimezone } from "../../../utils/timezone";
import LinearProgress from "@mui/material/LinearProgress";

/* ---------------------------------------------------------
   Timezone helpers (display local; backend expects local strings)
----------------------------------------------------------- */
const resolveTZ = () => getUserTimezone();

const fmtISO = (isoLike, pattern = "yyyy-LL-dd HH:mm (ZZZZ)") => {
  if (!isoLike) return "";
  return DateTime.fromISO(isoLike).setZone(resolveTZ()).toFormat(pattern);
};

const toLowerSafe = (value) => (value == null ? "" : String(value).toLowerCase());

const normalizeBookingPaymentStatus = (booking = {}) => {
  const statuses = [];
  const pushStatus = (val) => {
    const normalized = toLowerSafe(val);
    if (normalized) statuses.push(normalized);
  };

  pushStatus(booking.payment_status);
  pushStatus(booking.product_order?.payment_status);
  pushStatus(booking.product_order?.status);
  if (Array.isArray(booking.payments)) {
    booking.payments.forEach((txn) => pushStatus(txn?.status));
  }

  const hasCardOnFile = Boolean(booking.card_on_file || statuses.includes("card_on_file"));
  const paidish =
    Boolean(booking.paid) ||
    Boolean(booking.product_order?.paid) ||
    statuses.some((s) => ["paid", "succeeded", "captured", "complete"].includes(s));

  let status =
    statuses.find((s) =>
      ["partially_refunded", "refunded", "failed", "pending", "processing", "requires_payment_method"].includes(s)
    ) || statuses.find(Boolean) || "";

  if (paidish && !["partially_refunded", "refunded"].includes(status)) {
    status = "paid";
  }

  if (!status) {
    status = hasCardOnFile
      ? "card_on_file"
      : statuses.includes("pending")
      ? "pending"
      : "unpaid";
  }

  return {
    status,
    paidish,
    hasCardOnFile,
    original: statuses.find(Boolean) || "",
  };
};

const paymentStatusChipSx = (status) => {
  const normalized = toLowerSafe(status);
  const styles = {
    paid: {
      bgcolor: "#dcfce7",
      color: "#14532d",
      borderColor: "#86efac",
    },
    card_on_file: {
      bgcolor: "#dbeafe",
      color: "#1e3a8a",
      borderColor: "#93c5fd",
    },
    pending: {
      bgcolor: "#ffedd5",
      color: "#7c2d12",
      borderColor: "#fdba74",
    },
    processing: {
      bgcolor: "#ffedd5",
      color: "#7c2d12",
      borderColor: "#fdba74",
    },
    partially_refunded: {
      bgcolor: "#e0f2fe",
      color: "#075985",
      borderColor: "#7dd3fc",
    },
    refunded: {
      bgcolor: "#e0f2fe",
      color: "#075985",
      borderColor: "#7dd3fc",
    },
    failed: {
      bgcolor: "#fee2e2",
      color: "#7f1d1d",
      borderColor: "#fca5a5",
    },
    requires_payment_method: {
      bgcolor: "#fee2e2",
      color: "#7f1d1d",
      borderColor: "#fca5a5",
    },
    default: {
      bgcolor: "#f1f5f9",
      color: "#0f172a",
      borderColor: "#cbd5e1",
    },
  };
  return {
    ...(styles[normalized] || styles.default),
    border: "1px solid",
    fontWeight: 800,
    "& .MuiChip-label": {
      color: "inherit",
    },
  };
};

const ManagerBookings = ({ slug, connect }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));


  const [bookings, setBookings] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [recruiters, setRecruiters] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedRecruiter, setSelectedRecruiter] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [editDialog, setEditDialog] = useState(false);
  const [reassignDialog, setReassignDialog] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [payments, setPayments] = useState([]);
  const [collectOpen, setCollectOpen] = useState(false);
  const [collectBooking, setCollectBooking] = useState(null);
  const [collectBaseAmount, setCollectBaseAmount] = useState(0);
  const [collectExtraAmount, setCollectExtraAmount] = useState("");
  const [collectTipPreset, setCollectTipPreset] = useState("0");
  const [collectTipCustom, setCollectTipCustom] = useState("");
  const [collectNotes, setCollectNotes] = useState("");
  const [collectCreatingLink, setCollectCreatingLink] = useState(false);
  const [collectLink, setCollectLink] = useState("");
  const [collectInvoiceId, setCollectInvoiceId] = useState(null);
  const [collectOnboardingUrl, setCollectOnboardingUrl] = useState("");
  const [collectShowQr, setCollectShowQr] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  // Edit dialog - services for the current employee (fallback to all)
  const [editServices, setEditServices] = useState([]);
  const [loadingServices, setLoadingServices] = useState(false);

  // Reassign dialog - local filters
  const [reassignDept, setReassignDept] = useState("");
  const [reassignRecruiterId, setReassignRecruiterId] = useState("");

  // Edit dialog - local time fields
  const [editLocalDate, setEditLocalDate] = useState("");
  const [editLocalStart, setEditLocalStart] = useState("");
  const [editLocalEnd, setEditLocalEnd] = useState("");
  const [editStartOccurrence, setEditStartOccurrence] = useState("");
  const [editEndOccurrence, setEditEndOccurrence] = useState("");
  const originalEditTimes = selectedBooking ? managerAppointmentTimes(selectedBooking) : null;
  const editZone = originalEditTimes?.zone || "UTC";
  const startChoices = managerWallTimeChoices(editLocalDate, editLocalStart, editZone);
  const dateOnlyEdit = originalEditTimes && editLocalDate !== originalEditTimes.start.toISODate()
    && editLocalStart === originalEditTimes.start.toFormat("HH:mm")
    && editLocalEnd === originalEditTimes.end.toFormat("HH:mm");
  const startChoice = startChoices.length === 1 ? startChoices[0]
    : startChoices.find((choice) => choice.toUTC().toISO() === editStartOccurrence);
  const endChoices = managerEndTimeChoices(editLocalDate, editLocalStart, editLocalEnd, editZone, startChoice);

  const companySlug = slug || "";
  const bookingQuery = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const requestedClientId = bookingQuery.get("clientId") || "";
  const requestedAppointmentId = bookingQuery.get("appointmentId") || "";

  const connectStatus = connect?.status || {};
  const connectLoading = Boolean(connect?.loading);
  const connectNeedsOnboarding = Boolean(connect?.needsOnboarding);
  const connectChargesEnabled = Boolean(connectStatus?.charges_enabled);
  const connectPayoutsEnabled = Boolean(connectStatus?.payouts_enabled);
  const connectStart = connect?.startOnboarding;
  const connectResume = connect?.refreshLink;
  const connectDashboard = connect?.openDashboard;
  const connectAction = connect?.action || null;
  const connectWarning = connectNeedsOnboarding || !connectChargesEnabled;
  const showConnectBanner = Boolean(connect);

  /* -- "Saving..." enterprise overlay ------------------------- */
  const [saving, setSaving] = useState(false);
  const [savingStep, setSavingStep] = useState(0);
  const savingMessages = useMemo(
    () => [
      t("manager.bookings.saving.updatingSchedule"),
      t("manager.bookings.saving.syncingCalendars"),
      t("manager.bookings.saving.propagatingChanges"),
      t("manager.bookings.saving.notifyingClient"),
      t("manager.bookings.saving.reconfirmingAvailability"),
      t("manager.bookings.saving.finalizingUpdate"),
    ],
    [t, i18n.language]
  );

  useEffect(() => {
    if (!saving) return undefined;
    const id = setInterval(
      () => setSavingStep((s) => (s + 1) % savingMessages.length),
      900
    );
    return () => clearInterval(id);
  }, [saving, savingMessages]);

  /* -- Fetch Departments & Recruiters --------------------- */
  const fetchDepartments = useCallback(async () => {
    try {
      const { data } = await api.get("/api/departments");
      const list = Array.isArray(data?.departments)
        ? data.departments
        : Array.isArray(data)
        ? data
        : [];
      setDepartments(list);
    } catch (err) {
      console.error("Failed to load departments:", err);
      setDepartments([]);
    }
  }, []);

  const fetchRecruiters = useCallback(async () => {
    try {
      const { data } = await api.get("/manager/recruiters", {
        params: includeArchived ? { include_archived: 1 } : {},
      });
      const list = Array.isArray(data?.recruiters)
        ? data.recruiters
        : Array.isArray(data)
        ? data
        : [];
      setRecruiters(list);
    } catch (err) {
      console.error("Failed to load employees:", err);
      setRecruiters([]);
    }
  }, [includeArchived]);

  const filteredRecruiters = useMemo(() => {
    if (!selectedDepartment) return recruiters;
    return recruiters.filter((r) => String(r.department_id) === String(selectedDepartment));
  }, [recruiters, selectedDepartment]);

  // If department changes and current employee is not in that dept, clear it
  useEffect(() => {
    if (!selectedRecruiter) return;
    const stillValid = filteredRecruiters.some(
      (r) => String(r.id) === String(selectedRecruiter)
    );
    if (!stillValid) setSelectedRecruiter("");
  }, [selectedDepartment, filteredRecruiters, selectedRecruiter]);

  /* -- Fetch Bookings ------------------------------------- */
  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/api/manager/bookings");
      const list = Array.isArray(data) ? data : data?.bookings || [];
      const decorated = list.map((b) => {
        const paymentMeta = normalizeBookingPaymentStatus(b);
        const appointmentTimes = managerAppointmentTimes(b);
        const sourceTz = appointmentTimes.zone;
        const startIso = appointmentTimes.start.toISO();
        const endIso = appointmentTimes.end.toISO();
        const startMillis = appointmentTimes.start.isValid ? appointmentTimes.start.toMillis() : 0;
        return {
          ...b,
          payment_status: paymentMeta.status,
          card_on_file: paymentMeta.hasCardOnFile,
          paid: paymentMeta.paidish || Boolean(b.paid),
          _paymentStatusOriginal: paymentMeta.original,
          _hasCardOnFile: paymentMeta.hasCardOnFile,
          _paidish: paymentMeta.paidish,
          _tz: resolveTZ(),
          _srcTZ: sourceTz,
          _startIso: startIso,
          _endIso: endIso,
          _startMs: startMillis,
          _when: appointmentTimes.start.isValid ? appointmentTimes.start.toFormat("yyyy-LL-dd - HH:mm (ZZZZ)") : "-",
        };
      });
      setBookings(decorated);
    } catch (err) {
      console.error("load bookings failed:", err?.response?.status, err?.response?.data);
      const fallback = t("manager.bookings.snackbar.loadError");
      const msg =
        err?.response?.data?.error ||
        `${err?.response?.status || ""} ${err?.response?.statusText || ""}`.trim() ||
        fallback;
      setSnackbar({ open: true, message: msg, severity: "error" });
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDepartments();
    fetchRecruiters();
    fetchBookings();
  }, [fetchDepartments, fetchRecruiters, fetchBookings]);

  /* -- Derived: apply Department/Employee filters --------- */
  const visibleRows = useMemo(() => {
    return bookings.filter((b) => {
      const deptId = String(b?.recruiter?.department_id ?? b?.department_id ?? "");
      if (selectedDepartment && deptId !== String(selectedDepartment)) return false;
      const recId = String(b?.recruiter?.id ?? b?.recruiter_id ?? "");
      if (selectedRecruiter && recId !== String(selectedRecruiter)) return false;
      if (requestedClientId && String(b?.client?.id ?? b?.client_id ?? "") !== String(requestedClientId)) return false;
      return true;
    });
  }, [bookings, selectedDepartment, selectedRecruiter, requestedClientId]);

  useEffect(() => {
    if (!requestedClientId && !requestedAppointmentId) return;
    if (!visibleRows.length) return;
    const target =
      (requestedAppointmentId && visibleRows.find((row) => String(row.id) === String(requestedAppointmentId))) ||
      (!requestedAppointmentId ? visibleRows[0] : null);
    if (!target) return;
    setSelectedBooking(target);
  }, [requestedAppointmentId, visibleRows]);

  /* -- Pagination (persist page size; default 10) --------- */
  const PAGE_SIZES = [10, 20, 50, 100];
  const DEFAULT_SIZE = 10;
  const savedV2 = Number(localStorage.getItem("mb.pageSize.v2"));
  const savedV1 = Number(localStorage.getItem("mb.pageSize"));

  let initialSize = DEFAULT_SIZE;
  if (PAGE_SIZES.includes(savedV2)) {
    initialSize = savedV2;
  } else if (PAGE_SIZES.includes(savedV1) && savedV1 !== 100) {
    initialSize = savedV1;
  } else {
    initialSize = DEFAULT_SIZE;
  }

  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: initialSize,
  });

  const handlePaginationChange = (model) => {
    setPaginationModel(model);
    if (model?.pageSize) {
      localStorage.setItem("mb.pageSize.v2", String(model.pageSize));
    }
  };

  /* -- Actions (server side) ----------------------------- */
  /* -- Actions (server side) ----------------------------- */
const handleAction = async (id, endpoint, msg) => {
  try {
    await api.post(`/api/manager/bookings/${id}/${endpoint}`, {});
    setSnackbar({ open: true, message: msg, severity: "success" });
    fetchBookings();
    // keep calendars in sync
    window.dispatchEvent(new Event("slots:refresh"));
  } catch {
    setSnackbar({ open: true, message: t("manager.bookings.snackbar.actionFailed"), severity: "error" });
  }
};

  /* -- EDIT: fetch services for current employee (fallbacks) - */
  const fetchServicesForEmployee = async (recruiterId) => {
    if (!recruiterId) {
      setEditServices([]);
      return;
    }
    setLoadingServices(true);
    try {
      let svc = [];
      try {
        const { data: recruiterServices } = await api.get(`/api/manager/recruiters/${recruiterId}/services`);
        svc = Array.isArray(recruiterServices) ? recruiterServices : (recruiterServices?.services || []);
      } catch {
        const { data: servicesFallback } = await api.get(`/booking/services`);
        svc = Array.isArray(servicesFallback) ? servicesFallback : [];
      }
      setEditServices(
        (svc || []).map((s) => ({
          id: s.id,
          name: s.name || s.title || t("manager.bookings.dialog.edit.serviceFallback", { id: s.id }),
        }))
      );
    } catch {
      setEditServices([]);
    } finally {
      setLoadingServices(false);
    }
  };

  const handleEditOpen = (row) => {
    setSelectedBooking(row);

    const { start, end } = managerAppointmentTimes(row);
    setEditLocalDate(start.toISODate() || "");
    setEditLocalStart(start.toFormat("HH:mm"));
    setEditLocalEnd(end.toFormat("HH:mm"));
    setEditStartOccurrence(start.toUTC().toISO());
    setEditEndOccurrence(end.toUTC().toISO());
    setEditDialog(true);
    fetchServicesForEmployee(row?.recruiter_id || row?.recruiter?.id);
  };

// Add this helper just above handleEditSave

async function saveEdit(bookingId, payload) {
  const url = `/api/manager/bookings/${bookingId}`;
  const patch = (extra = {}) => api.patch(url, { ...payload, ...extra });

  try {
    const { data } = await patch();

    setEditDialog(false);
    await fetchBookings();
    window.dispatchEvent(new Event("slots:refresh"));

    setSnackbar({
      open: true,
      severity: "success",
      message: data?.visible_in_available_slots
        ? t("manager.bookings.snackbar.updatedPublished")
        : t("manager.bookings.snackbar.updatedHidden"),
    });
  } catch (e) {
    const status = e?.response?.status;
    const data = e?.response?.data;

    if (status === 409 && data?.error_code === "OUTSIDE_AVAILABILITY") {
      const msg = t("manager.bookings.dialog.edit.confirmOutsideAvailability", {
        timezone: data.provider_timezone,
        date: data.suggested_availability.date,
        start: data.suggested_availability.start_time,
        end: data.suggested_availability.end_time,
      });

      const createAndSave = window.confirm(msg);

      if (createAndSave) {
        try {
          const { data: ensured } = await patch({ ensure_availability: true });
          setEditDialog(false);
          await fetchBookings();
          window.dispatchEvent(new Event("slots:refresh"));
          setSnackbar({
            open: true,
            severity: "success",
            message: t("manager.bookings.snackbar.updatedPublished"),
          });
          return ensured;
        } catch (err) {
          setSnackbar({
            open: true,
            severity: "error",
            message: err?.response?.data?.error || t("manager.bookings.snackbar.updateFailed"),
          });
          throw err;
        }
      }

      return;
    }

    setSnackbar({
      open: true,
      severity: "error",
      message: data?.message || data?.error || t("manager.bookings.snackbar.updateFailed"),
    });
    throw e;
  }
}


const handleEditSave = async () => {
  if (!selectedBooking) return;

  // show the nice animated overlay you already have
  setSaving(true);
  try {
    const old = managerAppointmentTimes(selectedBooking);
    const timesChanged = editLocalDate !== old.start.toISODate()
      || editLocalStart !== old.start.toFormat("HH:mm") || editLocalEnd !== old.end.toFormat("HH:mm")
      || (editStartOccurrence && editStartOccurrence !== old.start.toUTC().toISO())
      || (editEndOccurrence && editEndOccurrence !== old.end.toUTC().toISO());
    const payload = {
      manager_note: selectedBooking?.manager_note || "",
      service_id: selectedBooking?.service_id || selectedBooking?.service?.id || null,
    };
    if (timesChanged) {
      const selectedStart = startChoice;
      const selectedEnd = endChoices.length === 1 ? endChoices[0]
        : endChoices.find((choice) => choice.toUTC().toISO() === editEndOccurrence);
      if (!selectedStart || (!dateOnlyEdit && !selectedEnd)) {
        setSnackbar({ open: true, severity: "error",
          message: t("manager.bookings.dialog.edit.invalidOccurrence", "Choose a valid appointment time and the exact occurrence when clocks change.") });
        return;
      }
      payload.date = editLocalDate;
      payload.start_utc = selectedStart.toUTC().toISO();
      if (!dateOnlyEdit) {
        payload.start_time = editLocalStart;
        payload.end_time = editLocalEnd;
        payload.end_utc = selectedEnd.toUTC().toISO();
      }
    }

    await saveEdit(selectedBooking.id, payload);
  } finally {
    setSaving(false);
  }
};

/* -- REASSIGN: department filter inside dialog --------- */

  const reassignFiltered = useMemo(() => {
    return reassignDept
      ? recruiters.filter((r) => String(r.department_id) === String(reassignDept))
      : recruiters;
  }, [recruiters, reassignDept]);

  const handleReassignOpen = (row) => {
    setSelectedBooking(row);
    const deptId = String(row?.recruiter?.department_id ?? row?.department_id ?? "");
    setReassignDept(deptId || "");
    setReassignRecruiterId("");
    setReassignDialog(true);
  };

  const handleReassignSave = async () => {
    if (!selectedBooking || !reassignRecruiterId) return;
    try {
      setSaving(true);
      await api.post(`/api/manager/bookings/${selectedBooking.id}/reassign`, { recruiter_id: reassignRecruiterId });
      setSnackbar({ open: true, message: t("manager.bookings.snackbar.reassigned"), severity: "success" });
      setReassignDialog(false);
      fetchBookings();
      window.dispatchEvent(new Event("slots:refresh"));
    } catch (e) {
      setSnackbar({
        open: true,
        message: e?.response?.data?.error || t("manager.bookings.snackbar.reassignFailed"),
        severity: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const loadPayments = async (id) => {
    try {
      const { data } = await api.get(`/api/payments/list/${id}`);
      const txns = Array.isArray(data) ? data : data?.transactions || [];
      const decorated = txns.map((p) => {
        const ts = p.timestamp || p.created_at || p.updated_at || null;
        return { ...p, _tsLabel: ts ? fmtISO(ts) : "" };
      });
      setPayments(decorated);
      setPaymentDialog(true);
    } catch {
      setSnackbar({ open: true, message: t("manager.bookings.snackbar.paymentsFailed"), severity: "error" });
      setPayments([]);
    }
  };

  const resolveBaseAmount = (row) => {
    if (row?.base_amount != null) return Number(row.base_amount);
    const candidates = [
      row?.total_price,
      row?.total,
      row?.amount,
      row?.price,
      row?.service?.base_price,
      row?.service?.price,
    ];
    const val = candidates.find((v) => Number(v) > 0);
    return Number(val || 0);
  };

  const resolveTipAmount = (base, extra, preset, custom) => {
    const baseTotal = Number(base || 0) + Number(extra || 0);
    if (preset === "custom") {
      const customVal = Number(custom || 0);
      return Number.isFinite(customVal) && customVal > 0 ? customVal : 0;
    }
    const pct = Number(preset || 0);
    if (!Number.isFinite(pct) || pct <= 0) return 0;
    return Number((baseTotal * (pct / 100)).toFixed(2));
  };

  const collectExtraNum = Number(collectExtraAmount || 0);
  const collectTipAmount = resolveTipAmount(
    collectBaseAmount,
    collectExtraNum,
    collectTipPreset,
    collectTipCustom
  );
  const collectTotalAmount = Number(
    (Number(collectBaseAmount || 0) + collectExtraNum + collectTipAmount).toFixed(2)
  );

  const resetCollectState = () => {
    setCollectBooking(null);
    setCollectBaseAmount(0);
    setCollectExtraAmount("");
    setCollectTipPreset("0");
    setCollectTipCustom("");
    setCollectNotes("");
    setCollectCreatingLink(false);
    setCollectLink("");
    setCollectInvoiceId(null);
    setCollectOnboardingUrl("");
    setCollectShowQr(false);
  };

  const openCollectPayment = (row) => {
    setCollectBooking(row);
    setCollectBaseAmount(resolveBaseAmount(row));
    setCollectExtraAmount("");
    setCollectTipPreset("0");
    setCollectTipCustom("");
    setCollectNotes("");
    setCollectLink("");
    setCollectInvoiceId(null);
    setCollectOnboardingUrl("");
    setCollectShowQr(false);
    setCollectOpen(true);
  };

  const handleCollectCharge = () => {
    if (!collectBooking) return;
    const extra = Number(collectExtraAmount || 0);
    const tipAmount = resolveTipAmount(
      collectBaseAmount,
      extra,
      collectTipPreset,
      collectTipCustom
    );
    const total = Number(
      (Number(collectBaseAmount || 0) + extra + tipAmount).toFixed(2)
    );
    const params = new URLSearchParams({
      appointmentId: String(collectBooking.id || ""),
      clientId: String(collectBooking.client?.id || ""),
      amount: String(total),
      tip: String(tipAmount),
      extra: String(extra),
      note: collectNotes || "",
      intent: "collect",
    });
    navigate(`/manager/payments?${params.toString()}`);
    setCollectOpen(false);
  };

  const handleCollectLink = async () => {
    if (!collectBooking) return;
    if (!collectBooking?.client?.id && !collectBooking?.client?.email) {
      setSnackbar({
        open: true,
        message: "Missing client info: need client ID or email to create payment link.",
        severity: "error",
      });
      return;
    }
    const extra = Number(collectExtraAmount || 0);
    const tipAmount = resolveTipAmount(
      collectBaseAmount,
      extra,
      collectTipPreset,
      collectTipCustom
    );
    const total = Number(
      (Number(collectBaseAmount || 0) + extra + tipAmount).toFixed(2)
    );
    if (total <= 0) {
      setSnackbar({ open: true, message: "Enter a valid amount.", severity: "error" });
      return;
    }

    setCollectCreatingLink(true);
    setCollectLink("");
    setCollectInvoiceId(null);
    setCollectOnboardingUrl("");
    try {
      const currency = (collectBooking?.currency || "CAD").toUpperCase();
      const payload = {
        amount_cents: Math.round(total * 100),
        currency,
        payment_breakdown: {
          version: 1,
          source: "manager_booking_payment_link",
          base_cents: Math.round(collectBaseAmount * 100),
          extra_cents: Math.round(extra * 100),
          tip_cents: Math.round(tipAmount * 100),
          total_cents: Math.round(total * 100),
          currency,
        },
        appointment_id: collectBooking.id,
        description: collectNotes || "Service payment",
        payment_purpose: "booking_payment",
        payment_revision: 1,
        idempotency_key: `booking:${collectBooking.id}:booking_payment:1`,
      };
      if (collectBooking?.client?.id) {
        payload.client_id = collectBooking.client.id;
      } else if (collectBooking?.client?.email) {
        payload.client_email = collectBooking.client.email;
        if (collectBooking?.client?.full_name) {
          payload.client_name = collectBooking.client.full_name;
        }
      }
      const res = await api.post("/api/manager/manual-payments", payload);
      const body = res.data || {};
      const invoice = body.invoice || body;
      const link = body.checkout_url || body.payment_url || invoice.hosted_invoice_url || "";
      if (invoice?.id) setCollectInvoiceId(invoice.id);
      if (body?.payment_state === "settled") setCollectLink("");
      else if (link) setCollectLink(link);
      setSnackbar({
        open: true,
        message: body?.payment_state === "settled"
          ? "This booking payment is already settled."
          : body?.idempotent_replay
            ? "Existing payment link reused."
            : "Payment link created.",
        severity: "success",
      });
    } catch (e) {
      if (e?.response?.status === 412 && e?.response?.data?.onboarding_url) {
        setCollectOnboardingUrl(e.response.data.onboarding_url);
        setSnackbar({
          open: true,
          message: "Stripe onboarding incomplete. Finish setup to create payment links.",
          severity: "warning",
        });
      } else {
      setSnackbar({
        open: true,
        message: e?.response?.data?.error || "Failed to create payment link.",
        severity: "error",
      });
      }
    } finally {
      setCollectCreatingLink(false);
    }
  };

  const handleCopyCollectLink = () => {
    if (!collectLink) return;
    navigator.clipboard
      .writeText(collectLink)
      .then(() => setSnackbar({ open: true, message: "Link copied.", severity: "success" }))
      .catch(() => setSnackbar({ open: true, message: "Could not copy link.", severity: "error" }));
  };

  const handleCharge = (row, presetAmount = "", presetNote = "", intent = "") => {
    const params = new URLSearchParams({
      appointmentId: String(row.id || ""),
      clientId: String(row.client?.id || ""),
      email: row.client?.email || "",
      company: companySlug || "",
    });
    if (presetAmount) params.set("amount", String(presetAmount));
    if (presetNote) params.set("note", presetNote);
    if (intent) params.set("intent", intent);
    navigate(`/manager/payments?${params.toString()}`);
  };

  const handleCopyPendingPaymentLink = async (row) => {
    if (!row?.id) return;
    try {
      const response = await api.post(`/api/manager/appointments/${row.id}/payment-link`);
      const paymentUrl = String(response?.data?.payment_url || "").trim();
      if (!paymentUrl) throw new Error("Payment link is unavailable.");
      await navigator.clipboard.writeText(paymentUrl);
      setSnackbar({ open: true, message: "Secure payment link copied.", severity: "success" });
    } catch (error) {
      setSnackbar({
        open: true,
        message: error?.response?.data?.error || error?.message || "Unable to create a payment link.",
        severity: "error",
      });
    }
  };

// New: navigator to payments hub in refund mode
const handleRefund = (row) => {
  const params = new URLSearchParams({
    appointmentId: String(row.id || ""),
    clientId: String(row.client?.id || ""),
    email: row.client?.email || "",
    company: companySlug || "",
    intent: "refund",
  });
  navigate(`/manager/payments?${params.toString()}`);
};

/* -- Compact row "More" menu - */
const RowActions = ({ row }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  const handleOpen = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);

  const hasCardOnFile =
    row._hasCardOnFile || row.payment_status === "card_on_file";

  const chargeActionsDisabled = Boolean(connectWarning);

  return (
    <>
      <Tooltip title={t("manager.bookings.actions.tooltip")}>
        <IconButton size="small" onClick={handleOpen}>
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <MuiMenu anchorEl={anchorEl} open={open} onClose={handleClose}>
        <MenuItem
          onClick={() => {
            handleEditOpen(row);
            handleClose();
          }}
        >
          {t("manager.bookings.actions.edit")}
        </MenuItem>

        <MenuItem
          onClick={async () => {
            await handleAction(row.id, "cancel", t("manager.bookings.snackbar.cancelled"));
            handleClose();
          }}
        >
          {t("manager.bookings.actions.cancel")}
        </MenuItem>

        {String(row.status || "").toLowerCase().replace("-", "_") !== "no_show" ? (
          <MenuItem
            onClick={async () => {
              await handleAction(row.id, "no-show", t("manager.bookings.snackbar.noShow"));
              handleClose();
            }}
          >
            {t("manager.bookings.actions.markNoShow")}
          </MenuItem>
        ) : (
          <MenuItem
            onClick={async () => {
              await handleAction(row.id, "mark-show", t("manager.bookings.snackbar.show"));
              handleClose();
            }}
          >
            {t("manager.bookings.actions.markShow")}
          </MenuItem>
        )}

        {!["completed", "cancelled", "no_show"].includes(
          String(row.status || "").toLowerCase().replace("-", "_")
        ) && (
          <MenuItem
            onClick={async () => {
              await handleAction(
                row.id,
                "complete",
                t("manager.bookings.snackbar.completed", {
                  defaultValue: "Booking marked completed",
                })
              );
              handleClose();
            }}
          >
            {t("manager.bookings.actions.complete", { defaultValue: "Mark Completed" })}
          </MenuItem>
        )}

        <MenuItem
          onClick={() => {
            handleReassignOpen(row);
            handleClose();
          }}
        >
          {t("manager.bookings.actions.reassign")}
        </MenuItem>

        <MenuItem
          onClick={() => {
            handleRefund(row);
            handleClose();
          }}
        >
          {t("manager.bookings.actions.refund")}
        </MenuItem>

        <MenuItem
          onClick={() => {
            loadPayments(row.id);
            handleClose();
          }}
        >
          {t("manager.bookings.actions.payments")}
        </MenuItem>

        {String(row.status || "").toLowerCase() === "pending_payment" && (
          <MenuItem
            onClick={async () => {
              await handleCopyPendingPaymentLink(row);
              handleClose();
            }}
          >
            Copy payment link
          </MenuItem>
        )}

        {String(row.status || "").toLowerCase() === "completed" &&
          String(row.payment_status || "").toLowerCase() !== "paid" && (
          <MenuItem
            onClick={() => {
              openCollectPayment(row);
              handleClose();
            }}
          >
            Collect payment
          </MenuItem>
        )}

        {hasCardOnFile && (
          <>
            <MenuItem
              disabled={chargeActionsDisabled}
              onClick={() => {
                if (chargeActionsDisabled) return;
                handleCharge(row);
                handleClose();
              }}
            >
              {t("manager.bookings.actions.chargeCard")}
            </MenuItem>
            {String(row.status || "").toLowerCase().replace("-", "_") ===
              "no_show" && (
              <MenuItem
                disabled={chargeActionsDisabled}
                onClick={() => {
                  if (chargeActionsDisabled) return;
                  handleCharge(
                    row,
                    "",
                    t("manager.bookings.actions.noShowFee"),
                    "no_show_fee",
                  );
                  handleClose();
                }}
              >
                {t("manager.bookings.actions.chargeNoShow")}
              </MenuItem>
            )}
          </>
        )}
      </MuiMenu>
    </>
  );
};

/* -- Grid Columns - */

  const bookingStatusLabel = useCallback(
    (status) => {
      const key = toLowerSafe(status) || "unknown";
      const fallback = key
        .split("_")
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ") || t("manager.bookings.status.unknown");
      return t(`manager.bookings.status.${key}`, { defaultValue: fallback });
    },
    [t, i18n.language]
  );

  const paymentStatusLabel = useCallback(
    (status) => {
      const key = toLowerSafe(status) || "unpaid";
      const fallback = key
        .split("_")
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ") || t("manager.bookings.paymentStatus.unpaid");
      return t(`manager.bookings.paymentStatus.${key}`, { defaultValue: fallback });
    },
    [t, i18n.language]
  );

  const localeText = useMemo(
    () => ({
      noRowsLabel: t("manager.bookings.table.noRows"),
      footerRowPerPage: t("common.rowsPerPage"),
    }),
    [i18n.language, t]
  );

  const columns = useMemo(
    () => [
      { field: "id", headerName: t("manager.bookings.columns.id"), width: 70 },
      {
        field: "client",
        headerName: t("manager.bookings.columns.client"),
        flex: 1,
        minWidth: 150,
        valueGetter: (params) => params.row.client?.full_name || "-",
      },
      {
        field: "service",
        headerName: t("manager.bookings.columns.service"),
        flex: 1,
        minWidth: 160,
        valueGetter: (params) => params.row.service?.name || "-",
      },
      {
        field: "recruiter",
        headerName: t("manager.bookings.columns.employee"),
        flex: 1,
        minWidth: 160,
        valueGetter: (params) => params.row.recruiter?.full_name || "-",
      },
      {
        field: "_when",
        headerName: t("manager.bookings.columns.whenLocal"),
        flex: 1,
        minWidth: 200,
        valueGetter: (params) => params.row._when || "-",
        sortComparator: (_v1, _v2, params1, params2) => {
          const a = params1?.row?._startMs ?? 0;
          const b = params2?.row?._startMs ?? 0;
          return a - b;
        },
      },
      {
        field: "status",
        headerName: t("manager.bookings.columns.status"),
        width: isMobile ? 128 : 140,
        valueGetter: (params) => params.row.status || "",
        renderCell: (params) => bookingStatusLabel(params.row.status),
      },
      {
        field: "payment_status",
        headerName: t("manager.bookings.columns.payment"),
        width: isMobile ? 148 : 160,
        valueGetter: (params) => params.row.payment_status || "",
        renderCell: (params) => (
          <Chip
            size="small"
            label={paymentStatusLabel(params.row.payment_status)}
            sx={paymentStatusChipSx(params.row.payment_status)}
          />
        ),
      },
      {
        field: "actions",
        headerName: t("manager.bookings.columns.actions"),
        width: isMobile ? 76 : 110,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: (params) => <RowActions row={params.row} />,
      },
    ],
    [bookingStatusLabel, paymentStatusLabel, t, i18n.language, isMobile]
  );


  /* -- Render - */
  return (
    <>
      {/* Global saving overlay (dim page, keep dialogs ABOVE it) */}
<Backdrop
  open={saving}
  sx={{
    color: "#fff",
    zIndex: (theme) => theme.zIndex.modal - 1,    // Put under dialogs
    bgcolor: "rgba(0,0,0,0.12)",                  // lighter dim
  }}
>
  <Stack alignItems="center" spacing={1}>
    <CircularProgress color="inherit" size={28} />
    <Typography variant="subtitle2">
      {savingMessages[savingStep]}
    </Typography>
  </Stack>
</Backdrop>

      <Toolbar />
      <Container maxWidth={false} sx={{ py: { xs: 2, sm: 4 }, px: { xs: 1, sm: 3 } }}>
        <Box sx={{ maxWidth: 1600, mx: "auto" }}>
          <Typography variant="h4" gutterBottom>
            {t("manager.bookings.title")}
          </Typography>

          {showConnectBanner ? (
            connectLoading ? (
              <Alert severity="info" sx={{ mb: 2 }}>
                {t("manager.bookings.connect.checking")}
              </Alert>
            ) : connectWarning ? (
              <Alert severity="warning" sx={{ mb: 2 }}>
                {t("manager.bookings.connect.warning")}
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                  {connectStart ? (
                    <Button
                      variant="contained"
                      size="small"
                      onClick={connectStart}
                      disabled={connectAction === "start"}
                    >
                      {connectAction === "start"
                        ? t("manager.bookings.connect.buttons.opening")
                        : t("manager.bookings.connect.buttons.finish")}
                    </Button>
                  ) : null}
                  {connectResume ? (
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={connectResume}
                      disabled={connectAction === "refresh"}
                    >
                      {connectAction === "refresh"
                        ? t("manager.bookings.connect.buttons.refreshing")
                        : t("manager.bookings.connect.buttons.resume")}
                    </Button>
                  ) : null}
                  {connectDashboard ? (
                    <Button
                      variant="text"
                      size="small"
                      onClick={connectDashboard}
                      disabled={connectAction === "dashboard"}
                    >
                      {connectAction === "dashboard"
                        ? t("manager.bookings.connect.buttons.opening")
                        : t("manager.bookings.connect.buttons.dashboard")}
                    </Button>
                  ) : null}
                </Stack>
              </Alert>
            ) : (
              <Alert severity="success" sx={{ mb: 2 }}>
                {connectPayoutsEnabled
                  ? t("manager.bookings.connect.ready.withPayouts")
                  : t("manager.bookings.connect.ready.pending")}
              </Alert>
            )
          ) : null}

          {requestedClientId ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              Client filter active. This manager booking view is scoped to one client.
              {requestedAppointmentId ? " The requested appointment is selected when available." : ""}
            </Alert>
          ) : null}

          <Paper sx={{ p: { xs: 2, sm: 3 }, mb: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              {t("manager.bookings.filters.heading")}
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={4} md={3}>
                <TextField
                  select
                  fullWidth
                  label={t("manager.bookings.filters.department")}
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                >
                  <MenuItem value="">
                    <em>{t("manager.bookings.filters.allDepartments")}</em>
                  </MenuItem>
                  {departments.map((d) => (
                    <MenuItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid item xs={12} sm={4} md={3}>
                <TextField
                  select
                  fullWidth
                  label={t("manager.bookings.filters.employee")}
                  value={selectedRecruiter}
                  onChange={(e) => setSelectedRecruiter(e.target.value)}
                >
                  <MenuItem value="">
                    <em>{t("manager.bookings.filters.allEmployees")}</em>
                  </MenuItem>
                  {filteredRecruiters.map((r) => (
                    <MenuItem key={r.id} value={String(r.id)}>
                      {r.full_name ||
                        r.name ||
                        `${r.first_name || ""} ${r.last_name || ""}`.trim()}
                      {r.email ? ` (${r.email})` : ""}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4} md={3}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={includeArchived}
                      onChange={(e) => setIncludeArchived(e.target.checked)}
                    />
                  }
                  label="Show archived employees"
                />
              </Grid>
            </Grid>
          </Paper>

          <Paper sx={{ p: { xs: 1, sm: 2 } }}>
            {loading ? (
              <CircularProgress />
            ) : (
              <Box
                sx={{
                  width: "100%",
                  overflowX: "auto",
                  WebkitOverflowScrolling: "touch",
                }}
              >
                <DataGrid
                  rows={visibleRows}
                  columns={columns}
                  autoHeight
                  density="compact"
                  pagination
                  initialState={{
                    pagination: { paginationModel: { page: 0, pageSize: paginationModel.pageSize } },
                  }}
                  pageSizeOptions={[10, 20, 50, 100]}
                  paginationModel={paginationModel}
                  onPaginationModelChange={handlePaginationChange}
                  localeText={localeText}
                  getRowId={(row) => row.id ?? row.appointment_id}
                  getRowClassName={(params) => {
                    if (params.row.status === "no_show") return "row-no-show";
                    if (params.row.status === "refunded") return "row-refunded";
                    return "";
                  }}
                  sx={{
                    minWidth: { xs: 980, md: "100%" },
                    "& .row-no-show": { backgroundColor: "rgba(255, 152, 0, 0.06)" },
                    "& .row-refunded": { backgroundColor: "rgba(0, 0, 0, 0.04)" },
                    "& .MuiDataGrid-main": { overflowX: "auto" },
                    "& .MuiDataGrid-virtualScroller": {
                      overflowX: "auto !important",
                    },
                  }}
                />
              </Box>
            )}
          </Paper>

          {/* Edit Dialog */}
          <Dialog
            open={editDialog}
            onClose={() => (!saving ? setEditDialog(false) : null)}
            maxWidth="sm"
            fullWidth
          >
            <DialogTitle>{t("manager.bookings.dialog.edit.title")}</DialogTitle>
            <DialogContent>
              {saving && <LinearProgress sx={{ mb: 2 }} />}
              <ThemedDateField
                fullWidth
                label={t("manager.bookings.dialog.edit.date")}
                value={editLocalDate}
                onChange={(e) => {
                  setEditLocalDate(e.target.value);
                  setEditStartOccurrence("");
                  setEditEndOccurrence("");
                }}
                sx={{ my: 1 }}
                disabled={saving}
              />
              <Stack direction="row" spacing={2}>
                <ThemedTimeField
                  fullWidth
                  label={t("manager.bookings.dialog.edit.start")}
                  value={editLocalStart}
                  onChange={(e) => { setEditLocalStart(e.target.value); setEditStartOccurrence(""); setEditEndOccurrence(""); }}
                  sx={{ my: 1 }}
                  disabled={saving}
                />
                <ThemedTimeField
                  fullWidth
                  label={t("manager.bookings.dialog.edit.end")}
                  value={editLocalEnd}
                  onChange={(e) => { setEditLocalEnd(e.target.value); setEditEndOccurrence(""); }}
                  sx={{ my: 1 }}
                  disabled={saving}
                />
              </Stack>

              <Typography variant="caption" color="text.secondary">
                {t("manager.bookings.dialog.edit.providerTimezone", "Appointment timezone")}: {editZone}
              </Typography>
              {startChoices.length > 1 && (
                <TextField select fullWidth margin="dense"
                  label={t("manager.bookings.dialog.edit.startOccurrence", "Start time occurrence")}
                  value={startChoices.some(choice => choice.toUTC().toISO() === editStartOccurrence) ? editStartOccurrence : ""}
                  onChange={e => setEditStartOccurrence(e.target.value)} disabled={saving}>
                  {startChoices.map(choice => <MenuItem key={choice.toUTC().toISO()} value={choice.toUTC().toISO()}>
                    {choice.toFormat("HH:mm ZZZZ (ZZ)")}
                  </MenuItem>)}
                </TextField>
              )}
              {!dateOnlyEdit && endChoices.length > 1 && (
                <TextField select fullWidth margin="dense"
                  label={t("manager.bookings.dialog.edit.endOccurrence", "End time occurrence")}
                  value={endChoices.some(choice => choice.toUTC().toISO() === editEndOccurrence) ? editEndOccurrence : ""}
                  onChange={e => setEditEndOccurrence(e.target.value)} disabled={saving}>
                  {endChoices.map(choice => <MenuItem key={choice.toUTC().toISO()} value={choice.toUTC().toISO()}>
                    {choice.toFormat("HH:mm ZZZZ (ZZ)")}
                  </MenuItem>)}
                </TextField>
              )}
              <TextField
                select
                fullWidth
                label={loadingServices ? t("manager.bookings.dialog.edit.loading") : t("manager.bookings.dialog.edit.service")}
                value={
                  selectedBooking?.service_id ||
                  selectedBooking?.service?.id ||
                  ""
                }
                onChange={(e) =>
                  setSelectedBooking((prev) => ({
                    ...(prev || {}),
                    service_id: Number(e.target.value),
                  }))
                }
                sx={{ my: 1 }}
                disabled={saving}
              >
                {(editServices || []).map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                fullWidth
                label={t("manager.bookings.dialog.edit.note")}
                multiline
                minRows={2}
                value={selectedBooking?.manager_note || ""}
                onChange={(e) =>
                  setSelectedBooking((prev) => ({
                    ...(prev || {}),
                    manager_note: e.target.value,
                  }))
                }
                sx={{ my: 1 }}
                disabled={saving}
              />
              <Alert severity="info" sx={{ mt: 1 }}>
                {t("manager.bookings.dialog.edit.info")}
              </Alert>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setEditDialog(false)} disabled={saving}>{t("manager.bookings.dialog.edit.close")}</Button>
              <Button
                variant="contained"
                onClick={handleEditSave}
                disabled={saving}
                startIcon={saving ? <CircularProgress size={16} /> : null}
              >
                {t("manager.bookings.dialog.edit.save")}
              </Button>
            </DialogActions>
          </Dialog>

          {/* Reassign Dialog */}
          <Dialog
            open={reassignDialog}
            onClose={() => (!saving ? setReassignDialog(false) : null)}
            maxWidth="sm"
            fullWidth
          >
            <DialogTitle>{t("manager.bookings.dialog.reassign.title")}</DialogTitle>
            <DialogContent>
              {saving && <LinearProgress sx={{ mb: 2 }} />}
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    fullWidth
                    label={t("manager.bookings.filters.department")}
                    value={reassignDept}
                    onChange={(e) => setReassignDept(e.target.value)}
                    disabled={saving}
                  >
                    <MenuItem value="">
                      <em>{t("manager.bookings.filters.allDepartments")}</em>
                    </MenuItem>
                    {departments.map((d) => (
                      <MenuItem key={d.id} value={String(d.id)}>
                        {d.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    fullWidth
                    label={t("manager.bookings.filters.employee")}
                    value={reassignRecruiterId}
                    onChange={(e) => setReassignRecruiterId(e.target.value)}
                    disabled={saving}
                  >
                    {reassignFiltered.map((r) => (
                      <MenuItem key={r.id} value={String(r.id)}>
                        {r.full_name ||
                          r.name ||
                          `${r.first_name || ""} ${r.last_name || ""}`.trim()}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setReassignDialog(false)} disabled={saving}>{t("manager.bookings.dialog.reassign.cancel")}</Button>
              <Button
                variant="contained"
                onClick={handleReassignSave}
                disabled={!reassignRecruiterId || saving}
                startIcon={saving ? <CircularProgress size={16} /> : null}
              >
                {t("manager.bookings.dialog.reassign.confirm")}
              </Button>
            </DialogActions>
          </Dialog>

          {/* Collect Payment Dialog */}
          <Dialog
            open={collectOpen}
            onClose={() => {
              setCollectOpen(false);
              resetCollectState();
            }}
            maxWidth="sm"
            fullWidth
          >
            <DialogTitle>Collect payment</DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Box>
                  <Typography variant="subtitle2" color="text.secondary">
                    Client
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 600 }}>
                    {collectBooking?.client?.full_name || "—"}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {collectBooking?.client?.email || "—"}
                  </Typography>
                  {collectBooking?.meeting_link ? (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      <b>Video:</b>{" "}
                      <Link href={collectBooking.meeting_link} target="_blank" rel="noopener">
                        Join meeting
                      </Link>
                    </Typography>
                  ) : null}
                </Box>
                <TextField
                  label="Base total"
                  value={collectBaseAmount.toFixed(2)}
                  helperText={`Billed in ${(collectBooking?.currency || "CAD").toUpperCase()}`}
                  InputProps={{
                    readOnly: true,
                    endAdornment: (
                      <InputAdornment position="end">
                        {(collectBooking?.currency || "CAD").toUpperCase()}
                      </InputAdornment>
                    ),
                  }}
                />
                <Typography variant="caption" color="text.secondary">
                  Customer payments in {(collectBooking?.currency || "CAD").toUpperCase()}
                </Typography>
                <TextField
                  label="Extra amount"
                  value={collectExtraAmount}
                  onChange={(e) => setCollectExtraAmount(e.target.value)}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        {(collectBooking?.currency || "CAD").toUpperCase()}
                      </InputAdornment>
                    ),
                  }}
                />
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Tip
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    {["0", "10", "15", "20", "custom"].map((opt) => (
                      <Chip
                        key={opt}
                        label={opt === "custom" ? "Custom" : `${opt}%`}
                        color={collectTipPreset === opt ? "primary" : "default"}
                        onClick={() => setCollectTipPreset(opt)}
                        variant={collectTipPreset === opt ? "filled" : "outlined"}
                      />
                    ))}
                  </Stack>
                  {collectTipPreset === "custom" && (
                    <TextField
                      sx={{ mt: 2 }}
                      label="Custom tip"
                      value={collectTipCustom}
                      onChange={(e) => setCollectTipCustom(e.target.value)}
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            {(collectBooking?.currency || "CAD").toUpperCase()}
                          </InputAdornment>
                        ),
                      }}
                    />
                  )}
                </Box>
                <TextField
                  label="Total"
                  value={collectTotalAmount.toFixed(2)}
                  InputProps={{
                    readOnly: true,
                    endAdornment: (
                      <InputAdornment position="end">
                        {(collectBooking?.currency || "CAD").toUpperCase()}
                      </InputAdornment>
                    ),
                  }}
                />
                <TextField
                  label="Notes"
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  multiline
                  minRows={2}
                />

                {collectOnboardingUrl ? (
                  <Alert severity="warning">
                    Stripe onboarding incomplete.{" "}
                    <Button
                      size="small"
                      onClick={() => window.open(collectOnboardingUrl, "_blank", "noopener")}
                    >
                      Finish Stripe setup
                    </Button>
                  </Alert>
                ) : null}

                {collectLink ? (
                  <Stack spacing={1}>
                    <Alert severity="success">
                      Payment link ready. Share with the client to pay on their phone.
                    </Alert>
                    <TextField
                      label="Hosted invoice link"
                      value={collectLink}
                      InputProps={{ readOnly: true }}
                    />
                    <Stack direction="row" spacing={1}>
                      <Button variant="outlined" onClick={handleCopyCollectLink}>
                        Copy link
                      </Button>
                      {collectInvoiceId ? (
                        <Button
                          variant="outlined"
                          onClick={() => window.open(collectLink, "_blank", "noopener")}
                        >
                          Open link
                        </Button>
                      ) : null}
                      <Button
                        variant="outlined"
                        onClick={() => setCollectShowQr((prev) => !prev)}
                      >
                        {collectShowQr ? "Hide QR" : "Show QR"}
                      </Button>
                    </Stack>
                    {collectShowQr ? (
                      <Alert severity="info">
                        QR is optional. Use “Copy link” to share with the client.
                      </Alert>
                    ) : null}
                  </Stack>
                ) : null}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button
                onClick={() => {
                  setCollectOpen(false);
                  resetCollectState();
                }}
              >
                Close
              </Button>
              <Button
                variant="outlined"
                onClick={handleCollectLink}
                disabled={collectCreatingLink}
              >
                {collectCreatingLink ? "Creating link..." : "Pay on client phone"}
              </Button>
              <Button variant="contained" onClick={handleCollectCharge}>
                Charge saved card
              </Button>
            </DialogActions>
          </Dialog>

          {/* Payments Dialog */}
          <Dialog open={paymentDialog} onClose={() => setPaymentDialog(false)} maxWidth="md" fullWidth>
            <DialogTitle>{t("manager.bookings.dialog.payments.title")}</DialogTitle>
            <DialogContent dividers>
              {payments.length === 0 ? (
                <Typography color="text.secondary">{t("manager.bookings.dialog.payments.empty")}</Typography>
              ) : (
                <Stack spacing={1}>
                  {payments.map((p, idx) => (
                    <Paper key={`${p.id || idx}-${p._tsLabel}`} sx={{ p: 1.5 }} variant="outlined">
                      <Typography variant="subtitle2">
                        {String(p.status).toUpperCase()} - {String(p.type).toUpperCase()} - ${Number(p.amount || 0).toFixed(2)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {p._tsLabel}
                      </Typography>
                      {p.note && (
                        <Typography variant="body2" sx={{ mt: 0.5 }}>
                          {p.note}
                        </Typography>
                      )}
                    </Paper>
                  ))}
                </Stack>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setPaymentDialog(false)}>{t("manager.bookings.dialog.payments.close")}</Button>
            </DialogActions>
          </Dialog>

          {/* Snackbar */}
          <Snackbar
  open={snackbar.open}
  autoHideDuration={4000}
  onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
>
  <Alert
    onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
    severity={snackbar.severity || "info"}
    sx={{ width: "100%" }}
  >
    {snackbar.message}
  </Alert>
</Snackbar>

        </Box>
      </Container>
    </>
  );
};

export default ManagerBookings;






