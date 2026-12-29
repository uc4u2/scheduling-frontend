import { useBookingDialog, bookingSurface, summaryPanel } from "../../../components/signature/BookingSurfaces";
import { useSignature } from "../../../components/signature/Signature";
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Checkbox, Chip,
  Dialog, DialogActions, DialogContent, DialogTitle,
  CircularProgress, FormControl, FormControlLabel, Grid, InputLabel, Link, MenuItem,
  Paper, Select, Stack, TextField, Typography, useMediaQuery
} from "@mui/material";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useTheme, alpha, lighten } from "@mui/material/styles";
import api, { settingsApi } from "../../../utils/api";
import { getBookingBlockedDisplayMessage } from "../../../utils/bookingErrors";
import EmployeeAvailabilityCalendar from "../../client/EmployeeAvailabilityCalendar";
import ManagerRecurringPanel from "./ManagerRecurringPanel";
import { slotOccurrenceLabel } from "../../../utils/bookingSlots";
import { durationLabel } from "../../../components/booking/calendarPresentation";
import moment from "moment-timezone";

const sameSlot = (a, b) => String(a.service_id) === String(b.service_id)
  && String(a.artist_id) === String(b.artist_id) && a.start_utc === b.start_utc;
const selectionPayload = ({ service_id, artist_id, date, start_time, start_utc, end_utc, availability_id, timezone, client_package_id, manager_recurrence_token }) =>
  ({ service_id, artist_id, date, start_time, start_utc, end_utc, availability_id, timezone, client_package_id: client_package_id || undefined, manager_recurrence_token });
const requestId = () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const sameInstant = (left, right) => Number.isFinite(Date.parse(left)) && Date.parse(left) === Date.parse(right);

function matchesCalendarSelection(hint, item, line) {
  if (!item || !line || !hint.availability_id || !hint.recruiter_id) return false;
  return String(hint.recruiter_id) === String(item.artist_id) &&
    String(hint.availability_id) === String(item.availability_id) &&
    hint.tz === item.timezone && hint.localDate === item.date &&
    sameInstant(hint.startISO, item.start_utc) &&
    String(item.artist_id) === String(line.artist_id) &&
    String(item.service_id) === String(line.service_id) &&
    String(item.availability_id) === String(line.availability_id) &&
    item.timezone === line.timezone && item.date === line.date && item.start_time === line.start_time &&
    sameInstant(item.start_utc, line.start_utc) && sameInstant(item.end_utc, line.end_utc);
}
const customerName = client => client.full_name || [client.first_name, client.last_name].filter(Boolean).join(" ");
const money = (value, currency) => currency && value != null
  ? new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(value)) : "—";

// A booking, a usable URL and delivery of a customer email are separate outcomes.
export function bookingDeliveryNotice(data) {
  const delivery = data?.email_delivery;
  const status = delivery?.customer_status || delivery?.status;
  if (delivery?.failed_to_queue > 0 || ["failed", "failed_to_queue", "attention"].includes(status)) {
    return "Customer email needs attention. Check delivery before contacting the client.";
  }
  if (["sent", "delivered"].includes(status)) return "Customer email sent.";
  if (delivery?.queued > 0 || status === "queued") return "Customer email queued.";
  if (delivery?.suppressed || delivery?.disabled || ["disabled", "suppressed", "skipped"].includes(status)) {
    return "Customer email was not sent.";
  }
  return "Email delivery is unconfirmed.";
}

function PaymentLink({ url, invoiceId, appointmentId, compact }) {
  const [copyResult, setCopyResult] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyResult("Payment link copied.");
    } catch {
      setCopyResult("Copy unavailable. Use Open payment link to copy the address manually.");
    }
  }
  return <Alert severity="success" sx={{ mt: 2, "& .MuiAlert-message": { width: "100%" } }}><Stack spacing={1}>
    <Typography variant="body2" fontWeight={700}>Payment link ready</Typography>
    {!compact && <Typography variant="body2">Appointment #{appointmentId}{invoiceId ? ` · Invoice #${invoiceId}` : ""}</Typography>}
    <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" spacing={1}>
      <Button variant="contained" onClick={copy}>Copy payment link</Button>
      <Link href={url} target="_blank" rel="noopener noreferrer">Open payment link</Link>
    </Stack>
    {copyResult && <Typography role="status" variant="body2">{copyResult}</Typography>}
  </Stack></Alert>;
}

function AppointmentSummary({ item, line, currency, client, calendarTimezone }) {
  const zone = item.timezone;
  const local = moment.tz(item.start_utc, zone);
  const calendar = calendarTimezone && moment.tz(item.start_utc, calendarTimezone);
  const format = (value, tz) => value.format("ddd, MMM D, YYYY · h:mm A") + slotOccurrenceLabel(item.start_utc, tz);
  return <Stack spacing={1.25} sx={summaryPanel}>
    <Box>
      <Typography variant="caption" color="text.secondary">Client</Typography>
      <Typography fontWeight={700}>{client}</Typography>
    </Box>
    <Box>
      <Typography variant="caption" color="text.secondary">Service and employee</Typography>
      <Typography fontWeight={700}>{item.service_name} · {item.provider_name}</Typography>
    </Box>
    <Box>
      <Typography fontWeight={700}>{format(local, zone)}</Typography>
      <Typography variant="body2" color="text.secondary">{zone}</Typography>
      {calendar && zone !== calendarTimezone && <Typography variant="body2" color="text.secondary">
        Calendar · {format(calendar, calendarTimezone)} · {calendarTimezone}
      </Typography>}
    </Box>
    {(line?.duration || (currency && line?.price != null)) && <Stack direction="row" justifyContent="space-between"
      useFlexGap flexWrap="wrap" spacing={1} sx={{ pt: 1, borderTop: 1, borderColor: "divider" }}>
      {line.duration > 0 && <Typography>{durationLabel(line.duration)}</Typography>}
      {currency && line.price != null && <Typography fontWeight={700}>Service · {money(line.price, currency)}</Typography>}
    </Stack>}
  </Stack>;
}

export default function ClientBookingView({ token: propToken = null, slug: propSlug = "", initialSlot = null,
  calendarTimezone, onCreated, onReturn, onViewAppointment, onBooked }) {
  const theme = useTheme();
  const { active: signature } = useSignature();
  const dialog = useBookingDialog();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  const token = propToken || localStorage.getItem("token") || "";
  const auth = useMemo(() => token ? { headers: { Authorization: `Bearer ${token}` } } : {}, [token]);
  const cssVars = useMemo(() => ({
    "--grid-border": alpha(theme.palette.divider, 0.6),
    "--row-sep": alpha(theme.palette.divider, 0.3),
    "--grid-bg": theme.palette.background.paper,
    "--grid-axis-bg": theme.palette.grey[50],
    "--grid-axis-color": theme.palette.text.secondary,
    "--slot-ok-start": theme.palette.secondary.main,
    "--slot-ok-end": lighten(theme.palette.secondary.main, 0.2),
    "--slot-bad-start": theme.palette.error.light,
    "--slot-bad-end": theme.palette.error.dark,
    "--row-h": "36px",
  }), [theme]);

  const [services, setServices] = useState([]);
  const [recruiters, setRecruiters] = useState([]);
  const [links, setLinks] = useState([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [department, setDepartment] = useState("");
  const [svcId, setSvcId] = useState("");
  const [empId, setEmpId] = useState("");
  const [slotHint, setSlotHint] = useState(initialSlot);
  const [changingTime, setChangingTime] = useState(false);
  const [created, setCreated] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const reviewHeading = useRef(null);
  const returnFocus = useRef(null);
  const [draft, setDraft] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [repeat, setRepeat] = useState(false);
  const [calendarNonce, setCalendarNonce] = useState(0);
  const nextId = useRef(1);
  const [client, setClient] = useState(null);
  const [newClientMode, setNewClientMode] = useState(false);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [searchError, setSearchError] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [requirePay, setRequirePay] = useState(true);
  const [createHostedLink, setCreateHostedLink] = useState(true);
  const [payLater, setPayLater] = useState(false);
  const [managerCompanySlug, setManagerCompanySlug] = useState(propSlug || "");
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState("");
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState(null);
  const [uncertain, setUncertain] = useState(false);
  const operation = useRef(null);
  const submitting = useRef(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [paymentLinkState, setPaymentLinkState] = useState({ url: "", invoiceId: null, appointmentId: null });
  const locked = loading || uncertain;

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/booking/services", auth),
      api.get("/manager/recruiters", { ...auth, params: includeArchived ? { include_archived: 1 } : { active: true } }),
      api.get("/booking/employee-services", auth),
    ]).then(([svcRes, recRes, linkRes]) => {
      if (!active) return;
      setServices(svcRes.data || []);
      setRecruiters(recRes.data.recruiters || recRes.data || []);
      setLinks(linkRes.data || []);
    }).catch(() => active && setMsg({ type: "error", text: "Unable to load reference data" }));
    return () => { active = false; };
  }, [includeArchived, token]);

  useEffect(() => {
    let active = true;
    if (propSlug) { setManagerCompanySlug(propSlug); return undefined; }
    (async () => {
      try {
        const settings = await settingsApi.get(auth);
        const slug = settings?.slug || (await api.get("/admin/company-profile", auth)).data?.slug;
        if (active) setManagerCompanySlug(slug || "");
      } catch { if (active) setMsg({ type: "error", text: "Unable to load company slug for booking availability." }); }
    })();
    return () => { active = false; };
  }, [propSlug, token]);

  // Never carry a client or a draft across tenant changes.
  useEffect(() => {
    setDraft([]); setActiveId(null); setRepeat(false); setClient(null); setNewClientMode(false);
    setReceipt(null); setCreated(false); setReview(null); setMsg({ type: "", text: "" });
    setPaymentLinkState({ url: "", invoiceId: null, appointmentId: null });
    setClientName(""); setClientEmail(""); setClientPhone(""); setQuery("");
    setSvcId(""); setEmpId(""); setQuote(null); setPayLater(false); setUncertain(false);
    operation.current = null;
  }, [managerCompanySlug, token]);

  useEffect(() => {
    let current = true;
    setMatches([]); setSearchError("");
    if (client || newClientMode || query.trim().length < 2) return undefined;
    const timer = setTimeout(() => api.get("/booking/clients", {
      ...auth, params: { q: query.trim(), limit: 20 }
    }).then(({ data }) => { if (current) setMatches(Array.isArray(data) ? data : []); })
      .catch(() => current && setSearchError("Unable to search clients.")), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [query, client, token, newClientMode]);

  const items = useMemo(() => draft.map(selectionPayload), [draft]);
  const previewPayload = useMemo(() => ({ client_id: client?.id, items }), [client?.id, items]);
  useEffect(() => {
    let current = true;
    setQuote(null); setQuoteError("");
    if (!items.length) { setQuoteBusy(false); return undefined; }
    setQuoteBusy(true);
    const timer = setTimeout(() => api.post("/api/manager/booking-draft/preview", previewPayload, auth)
      .then(({ data }) => { if (current) setQuote(data); })
      .catch(e => { if (current) {
        const data = e?.response?.data;
        setQuoteError(`${Number.isInteger(data?.item_index) ? `Appointment ${data.item_index + 1}: ` : ""}${data?.message || data?.error || "Unable to validate the selected appointments."}`);
      } })
      .finally(() => { if (current) setQuoteBusy(false); }), 160);
    return () => { current = false; clearTimeout(timer); };
  }, [previewPayload, token]);

  const initialArtist = recruiters.find(r => String(r.id) === String(slotHint?.recruiter_id));
  const eligibleServices = slotHint ? services.filter(s => initialArtist &&
    (!slotHint.service_id || String(s.id) === String(slotHint.service_id)) &&
    links.some(l => String(l.service?.id) === String(s.id) && String(l.recruiter?.id) === String(initialArtist.id))
  ) : services;
  useEffect(() => {
    if (!slotHint || !managerCompanySlug || !initialArtist || !eligibleServices.length) return;
    setEmpId(initialArtist.id);
    if (eligibleServices.length === 1) setSvcId(eligibleServices[0].id);
  }, [slotHint, managerCompanySlug, initialArtist, services, links]);
  const employees = recruiters.filter(r => (!department || String(r.department_id) === department)
    && links.some(l => String(l.service?.id) === String(svcId) && String(l.recruiter?.id) === String(r.id)));
  const departments = [...new Map(recruiters.filter(r => r.department_id && (r.department_name || r.department?.name))
    .map(r => [String(r.department_id), r.department_name || r.department?.name])).entries()];
  const activeItem = draft.find(item => item.id === activeId);
  const contextual = Boolean(slotHint);
  const selectedInstant = activeItem?.start_utc || slotHint?.startISO;
  const providerZone = activeItem?.timezone || slotHint?.tz;
  const slotTime = (zone, includeDate = true) =>
    moment.tz(selectedInstant, zone).format(includeDate ? "ddd, MMM D, YYYY · h:mm A" : "h:mm A") +
    slotOccurrenceLabel(selectedInstant, zone);
  const differentDate = contextual && calendarTimezone &&
    moment.tz(selectedInstant, calendarTimezone).format("YYYY-MM-DD") !==
    moment.tz(selectedInstant, providerZone).format("YYYY-MM-DD");
  const line = quote?.items?.[0];
  const contextualReady = !contextual || (line && !line.error && !quoteBusy && !quoteError && !quote.errors?.length &&
    draft.length === 1 && quote.items.length === 1 && matchesCalendarSelection(slotHint, activeItem, line));
  const otherSelections = draft.filter(item => item.id !== activeId).map(selectionPayload);
  const hasPackage = draft.some(item => item.client_package_id);
  const grouped = draft.length > 1 || hasPackage;
  const allCovered = draft.length > 0 && draft.every(item => item.client_package_id);
  const groupReady = quote && !quoteBusy && !quoteError && !(quote.errors || []).length && quote.pay_later_allowed && (allCovered || payLater);
  const clientReady = !!client || !!(newClientMode && clientName.trim() && clientEmail.trim());
  const selectedPackages = [...new Map((quote?.items || []).flatMap((line, index) =>
    (line.packages || []).filter(pkg => String(pkg.id) === String(draft[index]?.client_package_id)).map(pkg => [pkg.id, pkg]))).values()];
  const chronological = draft.length >= 10 ? [...draft].sort((a, b) => Date.parse(a.start_utc) - Date.parse(b.start_utc)) : [];
  const longSummary = chronological.length ? {
    service: new Set(draft.map(item => item.service_id)).size === 1 ? draft[0].service_name : "Multiple services",
    provider: new Set(draft.map(item => item.artist_id)).size === 1 ? draft[0].provider_name : "Multiple employees",
    first: chronological[0].date, last: chronological[chronological.length - 1].date,
  } : null;

  function selectClient(value) {
    if (locked) return;
    if (contextual) {
      setDraft(old => old.map(item => ({ ...item, client_package_id: null })));
    } else if (draft.length && (client || clientName || clientEmail)) {
      if (!window.confirm("Changing the client clears the selected appointments. Continue?")) return;
      clearDraft();
    }
    setClient(value); setNewClientMode(false);
    setClientName(value ? customerName(value) : "");
    setClientEmail(value?.email || ""); setClientPhone(value?.phone || "");
    setQuery(""); setMatches([]);
  }

  function clearDraft() {
    setSlotHint(null);
    setDraft([]); setActiveId(null); setRepeat(false); setSvcId(""); setEmpId("");
    setPayLater(false); setUncertain(false); operation.current = null;
  }

  function chooseService(value) {
    if (contextual && String(value) !== String(svcId)) {
      setDraft([]); setActiveId(null); setQuote(null); setQuoteError(""); setChangingTime(false);
      setMsg({ type: "", text: "" });
    }
    setSvcId(value); setEmpId(initialArtist?.id || ""); setRepeat(false);
  }

  function chooseSlot(slot) {
    if (locked) return;
    const service = services.find(value => String(value.id) === String(svcId));
    const employee = recruiters.find(value => String(value.id) === String(empId));
    if (!slot?.start_utc || !service || !employee) return;
    if (contextual && String(employee.id) !== String(slotHint.recruiter_id)) {
      setMsg({ type: "warning", text: "The employee changed. Close this booking and choose the slot again." });
      return;
    }
    const item = {
      ...slot, id: activeId ?? nextId.current++, service_id: service.id, artist_id: employee.id,
      service_name: service.name, provider_name: employee.full_name || customerName(employee),
      client_package_id: activeItem?.service_id === service.id ? activeItem.client_package_id : null,
    };
    if (draft.some(old => old.id !== item.id && sameSlot(old, item))) {
      setMsg({ type: "warning", text: "That appointment is already selected." }); return;
    }
    setDraft(old => old.some(value => value.id === item.id) ? old.map(value => value.id === item.id ? item : value) : [...old, item]);
    if (contextual && changingTime) {
      setSlotHint({ recruiter_id: employee.id, availability_id: slot.availability_id,
        startISO: slot.start_utc, localDate: slot.date, tz: slot.timezone });
      setChangingTime(false);
    }
    setActiveId(item.id); setRepeat(false); setMsg({ type: "", text: "" });
  }

  function addAnother() {
    setSlotHint(null);
    setActiveId(null); setSvcId(""); setEmpId(""); setRepeat(false);
    setCalendarNonce(n => n + 1);
  }

  function edit(item) {
    setSlotHint(null);
    setActiveId(item.id); setSvcId(item.service_id); setEmpId(item.artist_id);
    setDepartment(""); setRepeat(false); setCalendarNonce(n => n + 1);
  }

  function remove(item) {
    setDraft(old => old.filter(value => value.id !== item.id));
    if (activeId === item.id) addAnother();
  }

  function addSeries(selected) {
    const rest = draft.filter(item => item.id !== activeId);
    if (rest.length + selected.length > 64 || selected.some(item => rest.some(other => sameSlot(item, other)))) {
      setMsg({ type: "warning", text: "The series contains a duplicate or too many appointments." }); return;
    }
    const series = selected.map(item => ({ ...item, id: nextId.current++ }));
    setDraft([...rest, ...series]); addAnother();
  }

  const reviewMatches = review?.item === activeItem && review?.line === line && contextualReady;
  const inlineReview = Boolean(signature && initialSlot && review);
  const showReceipt = Boolean(signature && initialSlot && created && receipt);
  useEffect(() => {
    if (inlineReview || showReceipt) {
      reviewHeading.current?.focus();
      reviewHeading.current?.scrollIntoView({ block: "start" });
    } else if (returnFocus.current && !loading && !review) {
      returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [inlineReview, showReceipt, loading, review]);

  async function handleSubmit() {
    if (!clientReady || !draft.length || loading || submitting.current || !contextualReady) return;
    if (contextual && !reviewMatches) {
      if (signature && initialSlot) returnFocus.current = document.activeElement;
      setReview({ item: activeItem, line });
      return;
    }
    submitting.current = true;
    setReview(null);
    setLoading(true); setMsg({ type: "", text: "" }); setPaymentLinkState({ url: "", invoiceId: null, appointmentId: null });
    const identity = client ? { client_id: client.id } : { client_name: clientName, client_email: clientEmail, client_phone: clientPhone };
    try {
      if (grouped) {
        if (!uncertain && !groupReady) return;
        const payload = { ...identity, items, payment_mode: "pay_later" };
        const signature = JSON.stringify(payload);
        if (operation.current?.signature !== signature) operation.current = { signature, key: requestId() };
        const { data } = await api.post("/api/manager/booking-draft/create", { ...payload, request_key: operation.current.key }, auth);
        const attention = data.confirmation_failures || data.confirmation_status === "pending";
        setMsg({ type: attention ? "warning" : "success",
          text: `${data.appointment_ids.length} appointment${data.appointment_ids.length === 1 ? "" : "s"} created.${attention ? " Confirmation delivery status requires attention." : ""}` });
        setReceipt({ items: draft, lines: quote?.items, currency: quote?.currency, client: clientName,
          status: allCovered ? "Package coverage" : "Collect separately" });
        clearDraft();
        setCreated(true);
        onCreated?.();
      } else {
        const item = draft[0];
        const { data } = await api.post("/api/manager/book-client", {
          company_slug: managerCompanySlug, ...identity, ...selectionPayload(item),
          client_name: clientName, client_email: clientEmail, client_phone: clientPhone, require_payment: requirePay
        }, auth);
        const appointmentId = data?.appointment_id || null;
        onCreated?.();
        let url = data?.payment_url || "", invoiceId = null;
        const paymentRequired = data?.payment_required ?? requirePay;
        const pendingApproval = data?.status === "pending_approval" || data?.approval_status === "pending";
        const pendingPayment = paymentRequired || data?.status === "pending_payment" || data?.payment_status === "pending_payment";
        let type = pendingApproval || pendingPayment ? "info" : "success";
        let text = pendingApproval ? "Booking created. Approval pending." :
          pendingPayment ? "Booking created. Payment required before confirmation." : "Booking created!";
        const delivery = bookingDeliveryNotice(data);
        if (!clientEmail && !data?.email_delivery) text += " No client email is available.";
        else text += " " + delivery;
        if (pendingPayment && !url) text += " No payment link was returned.";
        if (!requirePay && !pendingPayment && !pendingApproval && createHostedLink && appointmentId) {
          const basePrice = services.find(s => s.id === item.service_id)?.base_price ?? 0;
          const amountCents = Math.round(Number(quote?.items?.[0]?.price ?? basePrice) * 100);
          if (amountCents > 0) {
            try {
              const payment = await api.post("/api/manager/manual-payments", {
                appointment_id: appointmentId, amount_cents: amountCents, currency: quote?.currency,
                ...(client ? { client_id: client.id } : { client_email: clientEmail, client_name: clientName }),
                description: `Booking #${appointmentId} • ${item.service_name}`, payment_purpose: "booking_payment",
                payment_revision: 1, idempotency_key: `booking:${appointmentId}:booking_payment:1`
              }, auth);
              url = payment.data?.checkout_url || payment.data?.invoice?.hosted_invoice_url || "";
              invoiceId = payment.data?.invoice?.id || payment.data?.id || null;
              if (url) text = "Booking created and hosted payment link is ready. " + delivery;
            } catch (e) {
              type = "warning"; text = e.response?.data?.error || "Booking created, but payment link creation failed.";
            }
          } else { type = "warning"; text = "Booking created, but this service has no price to invoice."; }
        }
        setReceipt({ items: [item], lines: quote?.items, currency: quote?.currency, client: clientName,
          status: pendingApproval ? "Approval pending" : pendingPayment ? "Payment pending" :
            data?.payment_status === "paid" ? "Paid" : "Booking created",
          pending: pendingApproval || pendingPayment });
        if (appointmentId) onBooked?.(appointmentId, item);
        setPaymentLinkState({ url, invoiceId, appointmentId });
        setMsg({ type, text }); clearDraft();
        setCreated(true);
      }
    } catch (e) {
      const status = e.response?.status, data = e.response?.data;
      const unknown = grouped && (!status || status >= 500);
      setUncertain(unknown);
      setMsg({ type: "error", text: unknown
        ? "Booking outcome is uncertain. Retry the same request before changing the draft."
        : `${Number.isInteger(data?.item_index) ? `Appointment ${data.item_index + 1}: ` : ""}${data?.message || getBookingBlockedDisplayMessage(e, "manager")}` });
      if (!unknown) setCalendarNonce(n => n + 1);
    } finally { submitting.current = false; setLoading(false); }
  }

  const paymentLink = paymentLinkState.url &&
    <PaymentLink key={paymentLinkState.appointmentId} {...paymentLinkState} compact={showReceipt} />;
  if (showReceipt) {
    return <Stack spacing={2} sx={bookingSurface}>
      <Stack direction="row" spacing={1} alignItems="center">
        {receipt.pending ? <ScheduleOutlined color="warning" /> : <CheckCircleOutline color="success" />}
        <Typography id="calendar-booking-title" ref={reviewHeading} tabIndex={-1} variant="h5" role="status">
          {receipt.status}
        </Typography>
      </Stack>
      {msg.text && <Alert severity={msg.type}>{msg.text}</Alert>}
      {receipt.items.map((item, index) => <AppointmentSummary key={item.id} item={item} line={receipt.lines?.[index]}
        currency={receipt.currency} client={receipt.client} calendarTimezone={calendarTimezone} />)}
      {paymentLink}
      {onViewAppointment && paymentLinkState.appointmentId && <Button variant="outlined"
        onClick={onViewAppointment}>View appointment</Button>}
      {onReturn && <Button variant="contained" onClick={onReturn}>Return to calendar</Button>}
    </Stack>;
  }

  return <Box sx={signature ? { ...cssVars, ...bookingSurface } : cssVars}>
    <Box hidden={inlineReview}>
    <Typography id={initialSlot ? "calendar-booking-title" : undefined} variant={initialSlot ? "h5" : "h4"} fontWeight={700} gutterBottom>
      {initialSlot ? (created ? "Appointment details" : "New appointment") : "Book a Service for Client"}
    </Typography>
    {msg.text && <Alert severity={msg.type} sx={{ mb: 2 }}>{msg.text}</Alert>}
    {!(initialSlot && created) && <>
    {contextual && <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "start", sm: "center" }}
      justifyContent="space-between" gap={0.5} sx={{ ...(signature && summaryPanel), mb: 1.5 }}>
      <Box>
        <Typography fontWeight={700}>{initialArtist ? customerName(initialArtist) : slotHint.artistName}</Typography>
        <Typography variant="body2">{slotTime(providerZone)} · {providerZone}</Typography>
        {calendarTimezone && calendarTimezone !== providerZone &&
          <Typography variant="body2" color="text.secondary">
            Calendar · {slotTime(calendarTimezone, differentDate)} · {calendarTimezone}
          </Typography>}
      </Box>
      <Button sx={{ flexShrink: 0, textTransform: "none" }} disabled={locked || !svcId}
        onClick={() => setChangingTime(!changingTime)}>{changingTime ? "Hide times" : "Change time"}</Button>
    </Stack>}
    <Paper variant="outlined" sx={{ p: contextual ? 1.5 : 2, mb: 2 }}>
      {!contextual && <Typography variant="h6" gutterBottom>Client</Typography>}
      {client ? <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
        <Box><Typography fontWeight={600}>{customerName(client)}</Typography>
          <Typography variant="body2">{client.email}</Typography>
          {client.phone && <Typography variant="body2">{client.phone}</Typography>}
          {quote?.items?.some(item => item.packages?.length) && <Typography variant="caption" color="text.secondary">Eligible packages available for selected appointments</Typography>}
        </Box>
        <Button onClick={() => selectClient(null)} disabled={locked}>Change client</Button>
      </Stack> : newClientMode ? <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography fontWeight={600}>New client</Typography><Button disabled={locked} onClick={() => selectClient(null)}>Search existing clients</Button></Stack>
        <Grid container spacing={1.5}>
          <Grid item xs={12} sm={4}><TextField autoFocus fullWidth size="small" label="Client Name" InputLabelProps={{ shrink: true }} value={clientName} disabled={locked} onChange={e => setClientName(e.target.value)} /></Grid>
          <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Client Email" InputLabelProps={{ shrink: true }} value={clientEmail} disabled={locked} onChange={e => setClientEmail(e.target.value)} /></Grid>
          <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Phone (optional)" InputLabelProps={{ shrink: true }} value={clientPhone} disabled={locked} onChange={e => setClientPhone(e.target.value)} /></Grid>
        </Grid>
      </Stack> : <Stack spacing={1.5}>
        <TextField label="Search existing clients" placeholder="Name, email or phone" fullWidth size="small" value={query}
          onChange={e => setQuery(e.target.value)} disabled={locked} />
        {searchError && <Alert severity="warning">{searchError}</Alert>}
        {matches.length > 0 && <Stack spacing={0.5} sx={{ maxHeight: 220, overflowY: "auto" }}>
          {matches.map(value => <Button key={value.id} variant="outlined" disabled={locked} sx={{ justifyContent: "flex-start", textAlign: "left", textTransform: "none" }}
            onClick={() => selectClient(value)}>{customerName(value)} · {value.email}{value.phone ? ` · ${value.phone}` : ""}</Button>)}
        </Stack>}
        <Button variant="outlined" disabled={locked} onClick={() => { setQuery(""); setMatches([]); setNewClientMode(true); }}>+ Add New Client</Button>
      </Stack>}
    </Paper>

    <Grid container spacing={2}>
      <Grid item xs={12} md={contextual ? 12 : 7}>
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
          <Stack spacing={1.5}>
            {!contextual && <Typography variant="h6">{activeItem ? "Current appointment" : "Select appointment"}</Typography>}
            {contextual && recruiters.length > 0 && !eligibleServices.length &&
              <Alert severity="warning">No eligible service is available for this employee and time.</Alert>}
            {!contextual && activeItem && <Alert severity="info">Selecting a different time updates this appointment.</Alert>}
            <Grid container spacing={contextual ? 0 : 1.5}>
              <Grid item xs={12} sm={contextual ? 12 : 6}>
                <FormControl fullWidth size="small" disabled={locked}><InputLabel>Service</InputLabel>
                  <Select value={svcId} label="Service" onChange={e => chooseService(e.target.value)}>
                    {eligibleServices.map(s => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              {!slotHint && departments.length > 1 && <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small" disabled={locked}><InputLabel>Department</InputLabel>
                  <Select value={department} label="Department" onChange={e => { setDepartment(e.target.value); setEmpId(""); }}>
                    <MenuItem value="">All departments</MenuItem>{departments.map(([id, name]) => <MenuItem key={id} value={id}>{name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>}
              {!contextual && <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small" disabled={!svcId || locked || !!slotHint}><InputLabel>Employee</InputLabel>
                  <Select value={empId} label="Employee" onChange={e => { setEmpId(e.target.value); setRepeat(false); }}>
                    {employees.map(r => <MenuItem key={r.id} value={r.id}>{r.full_name || customerName(r)}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>}
            </Grid>
            {token && !slotHint && <FormControlLabel control={<Checkbox size="small" checked={includeArchived} disabled={locked}
              onChange={e => { setIncludeArchived(e.target.checked); setEmpId(""); }} />} label="Show archived employees" />}
            {svcId && empId && managerCompanySlug && !locked && <EmployeeAvailabilityCalendar
              key={`${managerCompanySlug}:${svcId}:${empId}:${calendarNonce}`}
              companySlug={managerCompanySlug} artistId={empId} serviceId={svcId}
              initialManagerSlot={slotHint}
              validateSlotOnly={contextual && !changingTime}
              autoSelectFirstTime={false} autoScrollToTimes={false} onSlotSelect={chooseSlot}
              managerDraftItems={otherSelections} selectionCartKey={JSON.stringify(otherSelections)} />}
            {contextual && line && <Typography fontWeight={600}>
              {line.duration ? durationLabel(line.duration) + " · " : ""}{money(line.price, quote.currency)}
            </Typography>}
            {activeItem && <Stack direction={{xs:"column", sm:"row"}} spacing={1}
              sx={contextual ? { "& button": { textTransform: "none" } } : undefined}>
              <Button variant="outlined" onClick={addAnother} disabled={locked}>+ Add Another Service</Button>
              <Button variant="outlined" onClick={() => setRepeat(true)} disabled={locked}>Repeat Appointment</Button>
            </Stack>}
          </Stack>
        </Paper>
        {repeat && activeItem && <Box sx={{ mt: 2 }}><ManagerRecurringPanel key={`${activeId}:${activeItem.start_utc}:${activeItem.client_package_id}`}
          first={activeItem} others={draft.filter(item => item.id !== activeId).map(selectionPayload)}
          clientId={client?.id} auth={auth} onAdd={addSeries} onClose={() => setRepeat(false)} /></Box>}
      </Grid>

      <Grid item xs={12} md={contextual ? 12 : 5}>
        <Stack spacing={2}>
          {(!contextual || line?.packages?.length > 0 || hasPackage) && <Accordion defaultExpanded={desktop} disableGutters variant="outlined" sx={{ "&:before": { display: "none" } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack width="100%" pr={1} spacing={0.5}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography fontWeight={700}>Selected appointments</Typography>
                  <Chip size="small" label={draft.length} />
                </Stack>
                {longSummary && <Typography variant="body2" color="text.secondary">
                  {longSummary.service} · {longSummary.provider}<br />{longSummary.first} – {longSummary.last}
                </Typography>}
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={1.5} sx={{ maxHeight: { xs: longSummary ? "48vh" : "none", md: "55vh" }, overflowY: "auto", p: 0.25 }}>
                {!draft.length && <Typography variant="body2" color="text.secondary">Select an available time to begin.</Typography>}
                {draft.map((item, index) => {
                  const line = quote?.items?.[index];
                  const packages = line?.packages || [];
                  const error = quote?.errors?.find(entry => entry.item_index === index)?.error || line?.error;
                  return <Paper variant="outlined" key={item.id} sx={{ p: 1.5, borderColor: activeId === item.id ? "primary.main" : "divider" }}>
                    <Stack spacing={0.6}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                        <Typography fontWeight={600}>{item.service_name}</Typography>
                        {activeId === item.id && <Chip size="small" label="Current" />}
                      </Stack>
                      <Typography variant="body2">{item.provider_name}</Typography>
                      <Typography variant="body2">{line?.date || item.date} · {line?.start_time || item.start_time}{slotOccurrenceLabel(item.start_utc, item.timezone)} – {line?.end_time || item.end_time}</Typography>
                      <Typography variant="caption" color="text.secondary">{item.timezone}{line?.duration ? ` · ${line.duration} min` : ""}</Typography>
                      <Typography variant="body2">{line ? money(line.price, quote.currency) : "Checking price…"} {item.client_package_id ? " · Package covered" : ""}</Typography>
                      {(packages.length > 0 || item.client_package_id) && <TextField select size="small" label="Package" fullWidth
                        value={item.client_package_id || ""} disabled={locked || quoteBusy} onChange={e => {
                          setDraft(old => old.map(value => value.id === item.id ? { ...value, client_package_id: e.target.value || null } : value));
                        }}>
                        <MenuItem value="">Collect separately</MenuItem>
                        {item.client_package_id && !packages.some(pkg => String(pkg.id) === String(item.client_package_id)) &&
                          <MenuItem value={item.client_package_id} disabled>Package unavailable</MenuItem>}
                        {packages.map(pkg => <MenuItem key={pkg.id} value={pkg.id}>{pkg.name} · {pkg.available_credits} available</MenuItem>)}
                      </TextField>}
                      {item.client_package_id && packages.find(pkg => String(pkg.id) === String(item.client_package_id)) &&
                        <Typography variant="caption">1 credit · {packages.find(pkg => String(pkg.id) === String(item.client_package_id)).remaining_after_booking} remaining after draft</Typography>}
                      {error && <Alert severity="warning">{error}</Alert>}
                      <Stack direction="row" spacing={1}>
                        <Button size="small" onClick={() => edit(item)} disabled={locked}>Change</Button>
                        <Button size="small" onClick={() => remove(item)} disabled={locked} color="error">Remove</Button>
                      </Stack>
                    </Stack>
                  </Paper>;
                })}
              </Stack>
            </AccordionDetails>
          </Accordion>}
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={1}>
              {!contextual && <Typography variant="h6">Booking summary</Typography>}
              {!contextual && <Typography variant="body2">{draft.length} appointment{draft.length === 1 ? "" : "s"}</Typography>}
              {quote && (!contextual || hasPackage) && <>
                <Stack direction="row" justifyContent="space-between"><Typography>Services</Typography><Typography>{money(quote.total, quote.currency)}</Typography></Stack>
                {quote.package_credits > 0 && <Stack direction="row" justifyContent="space-between"><Typography>Package coverage ({quote.package_credits} credits)</Typography><Typography>{money(quote.covered, quote.currency)}</Typography></Stack>}
                {selectedPackages.map(pkg => <Typography key={pkg.id} variant="caption" color="text.secondary">{pkg.name} · {pkg.remaining_after_booking} credits remaining after booking</Typography>)}
                <Stack direction="row" justifyContent="space-between"><Typography fontWeight={600}>Service amount to collect</Typography><Typography fontWeight={700}>{money(quote.payable_later, quote.currency)}</Typography></Stack>
                <Typography variant="caption" color="text.secondary">Service amount before any applicable adjustments or taxes.</Typography>
              </>}
              {quoteError && draft.length > 0 && <Alert severity="warning">{quoteError}</Alert>}
              {contextual && line && !quoteBusy && !contextualReady && <Alert severity="warning">
                {line.error || quote.errors?.[0]?.error || "The appointment details changed. Choose a time again."}
              </Alert>}
              <Typography variant="subtitle2">Payment</Typography>
              {grouped ? <>
                {allCovered ? <Alert severity="info">Selected packages cover these appointments.</Alert> :
                  <FormControlLabel control={<Checkbox checked={payLater} disabled={locked || (quote && !quote.pay_later_allowed)} onChange={e => setPayLater(e.target.checked)} />} label="Collect separately / Pay later" />}
                {quote && !quote.pay_later_allowed && <Alert severity="warning">This business uses online payment or card on file. Use the existing single appointment payment workflow or eligible packages.</Alert>}
                <Typography variant="caption">Multiple appointments use pay-later or package coverage. Online payment links remain available for individual bookings.</Typography>
              </> : <>
                <FormControlLabel control={<Checkbox checked={requirePay} disabled={locked} onChange={e => setRequirePay(e.target.checked)} />} label="Require payment before confirming booking" />
                {!requirePay && <FormControlLabel control={<Checkbox checked={createHostedLink} disabled={locked} onChange={e => setCreateHostedLink(e.target.checked)} />} label="Create hosted payment link after booking" />}
              </>}
              <Button variant="contained" fullWidth onClick={handleSubmit}
                sx={signature ? { position: "sticky", bottom: 0, zIndex: 1, minHeight: 46,
                  "@media (max-height: 520px)": { position: "static" } } : undefined} disabled={loading || !clientReady || !draft.length || !contextualReady || (!uncertain && grouped && !groupReady)}
                startIcon={loading && <CircularProgress size={18} />}>
                {loading ? "Creating…" : uncertain ? "Retry booking" : draft.length > 1 ? `Create ${draft.length} Appointments` : contextual ? "Book appointment" : "Create Appointment"}
              </Button>
              {quoteBusy && <Typography variant="caption" color="text.secondary">Checking selections…</Typography>}
            </Stack>
          </Paper>
        </Stack>
      </Grid>
    </Grid>
    </>}
    </Box>
    {inlineReview && <Stack spacing={2}>
      <Typography id="calendar-booking-title" ref={reviewHeading} tabIndex={-1} variant="h5">Confirm appointment</Typography>
      <AppointmentSummary item={review.item} line={review.line} currency={quote?.currency}
        client={clientName} calendarTimezone={calendarTimezone} />
      <Typography>{hasPackage ? "Package coverage" : requirePay ? "Payment required before confirmation" :
        createHostedLink ? "Create a payment link after booking" : "Payment collected separately"}</Typography>
      {!reviewMatches && <Alert severity="warning">The appointment changed. Review the time again.</Alert>}
      <Stack direction="row" spacing={1} justifyContent="space-between">
        <Button disabled={loading} onClick={() => setReview(null)}>Back</Button>
        <Button variant="contained" disabled={loading || !reviewMatches} onClick={handleSubmit}>Confirm booking</Button>
      </Stack>
    </Stack>}
    {review && !inlineReview && <Dialog sx={dialog} open onClose={() => setReview(null)} aria-labelledby="booking-review-title" fullWidth maxWidth="xs">
      <DialogTitle id="booking-review-title">Confirm appointment</DialogTitle>
      <DialogContent>
        <Stack spacing={1} sx={signature ? summaryPanel : undefined}>
          <Typography fontWeight={700}>{review.item.provider_name}</Typography>
          <Typography>{review.item.service_name} · {clientName}</Typography>
          <Typography>{slotTime(providerZone)} · {providerZone}</Typography>
          {calendarTimezone && calendarTimezone !== providerZone &&
            <Typography>Calendar · {slotTime(calendarTimezone, differentDate)} · {calendarTimezone}</Typography>}
          {signature && <>
            <Typography>{[review.line.duration && durationLabel(review.line.duration),
              review.line.price != null && money(review.line.price, quote?.currency)].filter(Boolean).join(" · ")}</Typography>
            <Typography variant="body2">{hasPackage ? "Package coverage" : requirePay ? "Payment required before confirmation" :
              createHostedLink ? "Create a payment link after booking" : "Payment collected separately"}</Typography>
          </>}
        </Stack>
        {!reviewMatches && <Alert severity="warning">The appointment changed. Review the time again.</Alert>}
      </DialogContent>
      <DialogActions>
        <Button disabled={loading} onClick={() => setReview(null)}>Back</Button>
        <Button variant="contained" disabled={loading || !reviewMatches} onClick={handleSubmit}>Confirm booking</Button>
      </DialogActions>
    </Dialog>}
    {paymentLink}
  </Box>;
}
