import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Grid,
  InputAdornment,
  Link,
  IconButton,
  InputLabel,
  List,
  ListItem,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip as MuiTooltip,
  Typography,
} from "@mui/material";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import MoreHorizOutlinedIcon from "@mui/icons-material/MoreHorizOutlined";
import MailOutlineOutlinedIcon from "@mui/icons-material/MailOutlineOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import RestoreFromTrashOutlinedIcon from "@mui/icons-material/RestoreFromTrashOutlined";
import TimelineOutlinedIcon from "@mui/icons-material/TimelineOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import WorkOutlineOutlinedIcon from "@mui/icons-material/WorkOutlineOutlined";
import LinkOffOutlinedIcon from "@mui/icons-material/LinkOffOutlined";
import { useSnackbar } from "notistack";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import ManagementFrame from "../../../components/ui/ManagementFrame";
import SectionCard from "../../../components/ui/SectionCard";
import OfflineBookingPaymentDialog from "../../../components/booking/OfflineBookingPaymentDialog";
import OfflinePaymentHistory from "../../../components/booking/OfflinePaymentHistory";
import api from "../../../utils/api";
import SentEmails, { SentEmailAccess } from "../../../components/communications/SentEmails";
import { emailPath } from "../../../components/communications/SentEmailDetail";
import { emailFeedback } from "../../../components/communications/emailStatus";
import { withManagerBookingPaymentBreakdown } from "../../../utils/bookingPaymentBreakdown";
import { beginKioskCustomerHandoff } from "../../../utils/kioskHandoff";
import { formatDateTimeInTz } from "../../../utils/datetime";
import { getUserTimezone } from "../../../utils/timezone";
import { FIELD_PHOTO_ACCEPT, FIELD_PHOTO_HELP, validateFieldPhoto } from "../../../utils/fieldPhotoUpload";
import {
  archiveFinanceClient,
  blockManagerClient360Bookings,
  cancelManagerClient360DocumentRequest,
  createManagerClient360EmailTemplate,
  createManagerClient360Document,
  createManagerClient360DocumentRequest,
  createManagerClient360Note,
  createManagerClient360PhotoShareLink,
  createManagerClient360SessionNote,
  deleteManagerClient360EmailTemplate,
  deleteManagerClient360Document,
  deleteManagerClient360FieldPhoto,
  getManagerClient360,
  getManagerClient360ReviewRequestDraft,
  getManagerClient360PhotoShareLink,
  listManagerClient360EmailTemplates,
  listManagerClient360Documents,
  listManagerClient360FieldPhotos,
  listManagerClient360DocumentRequests,
  listManagerClient360,
  revokeManagerClient360PhotoShareLink,
  sendManagerClient360PhotoShareLinkEmail,
  sendManagerClient360CardUpdateRequest,
  sendManagerClient360Email,
  setManagerClient360EmailTemplateDefault,
  unblockManagerClient360Bookings,
  uploadManagerClient360PhotoFromDevice,
  updateFinanceClient,
  updateManagerClient360EmailTemplate,
} from "../../finance/financeApi";
import { getClientDisplayName } from "../../finance/clientUtils";
import FinanceMetricCard from "../../finance/components/FinanceMetricCard";
import FinancePagination from "../../finance/components/FinancePagination";
import ClientQuickCreateDialog from "../../finance/ClientQuickCreateDialog";
import { buildClientCreatePayload } from "../../finance/clientUtils";
import ClientBookingAccessDialog from "./ClientBookingAccessDialog";

const CURRENCY = "USD";
const PIE_COLORS = ["#2563eb", "#0f766e", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
const DEFAULT_DETAIL_SECTIONS = {
  overview: true,
  quickActions: true,
  bookings: true,
  finance: false,
  notes: false,
  communication: false,
  photos: false,
  documents: false,
  timeline: false,
  insights: false,
};

const SYSTEM_BOOKING_NOTE_MARKERS = [
  /\[setup_intent_id=[^\]]+\]/gi,
  /\[review_email_sent(?::[^\]]*)?\]/gi,
];

const CLIENT_DOCUMENT_CATEGORIES = [
  ["consent", "Consent"],
  ["insurance", "Insurance"],
  ["signed_agreement", "Signed agreement"],
  ["treatment_plan", "Treatment plan"],
  ["invoice_support", "Invoice support"],
  ["photos", "Photos"],
  ["id_document", "ID document"],
  ["other", "Other"],
];

const CLIENT_DOCUMENT_REQUEST_TEMPLATES = [
  {
    key: "consent",
    quickLabel: "Request consent",
    dialogLabel: "Consent form",
    title: "Signed consent form",
    category: "consent",
    message: "Please upload the signed consent form before your appointment.",
    expiry_days: 7,
  },
  {
    key: "insurance",
    quickLabel: "Request insurance",
    dialogLabel: "Insurance card",
    title: "Insurance card",
    category: "insurance",
    message: "Please upload a clear photo or PDF of your insurance card.",
    expiry_days: 7,
  },
  {
    key: "signed_agreement",
    quickLabel: "Request signed document",
    dialogLabel: "Signed agreement",
    title: "Signed agreement",
    category: "signed_agreement",
    message: "Please upload the signed agreement so we can keep it with your client profile.",
    expiry_days: 7,
  },
  {
    key: "treatment_plan",
    dialogLabel: "Treatment plan",
    title: "Treatment plan",
    category: "treatment_plan",
    message: "Please upload the requested treatment plan so we can keep it with your client profile.",
    expiry_days: 7,
  },
  {
    key: "invoice_support",
    dialogLabel: "Invoice support document",
    title: "Invoice support document",
    category: "invoice_support",
    message: "Please upload the document we need to support your invoice or billing record.",
    expiry_days: 7,
  },
  {
    key: "photos",
    quickLabel: "Request photos",
    dialogLabel: "Before/after photos",
    title: "Client photos",
    category: "photos",
    message: "Please upload the requested photos so we can keep them with your client profile.",
    expiry_days: 7,
  },
  {
    key: "id_document",
    dialogLabel: "ID document",
    title: "ID document",
    category: "id_document",
    message: "Please upload a clear photo or PDF of the requested ID document.",
    expiry_days: 7,
  },
  {
    key: "other",
    dialogLabel: "Other document",
    title: "Requested document",
    category: "other",
    message: "Please upload the requested document using this secure link.",
    expiry_days: 7,
  },
];

const SESSION_NOTE_TEMPLATES = [
  {
    key: "post_session",
    label: "Post-session follow-up",
    summary: "Follow-up after treatment session",
    outcome: "Client completed the session and tolerated treatment well.",
    follow_up: "Check in on progress and recommend the next visit if symptoms return.",
  },
  {
    key: "pain_relief",
    label: "Pain relief session",
    summary: "Targeted pain-relief treatment",
    outcome: "Focused on the reported pain points and tension areas during the session.",
    follow_up: "Monitor pain response, hydration, and whether additional sessions are needed.",
  },
  {
    key: "maintenance",
    label: "Maintenance visit",
    summary: "Routine maintenance appointment",
    outcome: "Maintenance-focused session completed for ongoing mobility and tension management.",
    follow_up: "Rebook the next maintenance visit based on the client’s preferred cadence.",
  },
  {
    key: "first_visit",
    label: "First-visit summary",
    summary: "Initial visit summary",
    outcome: "Reviewed initial concerns, session goals, and how the client responded to treatment.",
    follow_up: "Send a first-visit follow-up and recommend the next appointment if appropriate.",
  },
];

const CLIENT_EMAIL_TEMPLATE_DEFS = [
  { key: "google_review_request", label: "Google review request" },
  { key: "payment_reminder", label: "Payment reminder" },
  { key: "document_reminder", label: "Document reminder" },
  { key: "appointment_follow_up", label: "Appointment follow-up" },
  { key: "post_service_instructions", label: "Post-service instructions" },
  { key: "estimate_follow_up", label: "Estimate follow-up" },
  { key: "invoice_follow_up", label: "Invoice follow-up" },
  { key: "rebooking_reminder", label: "Rebooking reminder" },
  { key: "general_follow_up", label: "General follow-up" },
];

const CLIENT_EMAIL_TEMPLATE_CATEGORIES = [
  ...CLIENT_EMAIL_TEMPLATE_DEFS.map((row) => [row.key, row.label]),
  ["custom", "Custom"],
];

const CLIENT_DIRECTORY_SORT_OPTIONS = [
  ["next_appointment", "Next appointment"],
  ["recent_activity", "Recent activity"],
  ["name", "Name"],
  ["open_balance", "Open balance"],
];

const formatMoney = (value, currency = CURRENCY) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || CURRENCY,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const outstandingBalanceGroups = (record) => Array.isArray(record?.unpaid_balance_by_currency)
  ? record.unpaid_balance_by_currency
  : [];

const hasOutstandingBalance = (record) => {
  const groups = outstandingBalanceGroups(record);
  if (groups.length) {
    return groups.some((group) => Number(group?.outstanding_receivable || 0) > 0);
  }
  return Number(record?.unpaid_balance || 0) > 0;
};

const formatOutstandingBalance = (record, fallbackCurrency = CURRENCY) => {
  const groups = outstandingBalanceGroups(record);
  if (groups.length) {
    return groups
      .map((group) => formatMoney(group?.outstanding_receivable || 0, group?.currency || fallbackCurrency))
      .join(" • ");
  }
  return formatMoney(record?.unpaid_balance || 0, record?.unpaid_balance_currency || record?.currency || fallbackCurrency);
};

const formatDateTime = (value, timezone) => {
  if (!value) return "—";
  try {
    return formatDateTimeInTz(value, timezone || getUserTimezone());
  } catch {
    return value;
  }
};

const formatApptWhen = (row, timezone) => {
  if (!row) return "—";
  if (row.when_label) return row.when_label;
  if (row.start_iso || row.start_iso_local) {
    return formatDateTime(row.start_iso || row.start_iso_local, timezone);
  }
  const parts = [row.date, row.start_time && `${row.start_time}${row.end_time ? ` - ${row.end_time}` : ""}`].filter(Boolean);
  return parts.join(" • ") || "—";
};

const statusTone = (status) => {
  const key = String(status || "").toLowerCase();
  if (["paid", "completed", "accepted", "approved", "done", "closed", "active"].includes(key)) return "success";
  if (["pending", "draft", "sent", "scheduled", "booked", "new"].includes(key)) return "warning";
  if (["cancelled", "canceled", "rejected", "void", "no_show", "no-show", "archived", "inactive"].includes(key)) return "default";
  return "primary";
};

const formatStatusLabel = (value, fallback = "Status") => {
  const raw = String(value || "").trim();
  if (!raw) return fallback;
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const readableChipSx = (tone = "default") => {
  const palette = {
    success: { bg: "rgba(22,163,74,0.10)", border: "rgba(22,163,74,0.28)", color: "#166534" },
    warning: { bg: "rgba(217,119,6,0.10)", border: "rgba(217,119,6,0.28)", color: "#9a3412" },
    info: { bg: "rgba(8,145,178,0.10)", border: "rgba(8,145,178,0.28)", color: "#0f766e" },
    primary: { bg: "rgba(37,99,235,0.10)", border: "rgba(37,99,235,0.28)", color: "#1d4ed8" },
    default: { bg: "rgba(148,163,184,0.10)", border: "rgba(148,163,184,0.30)", color: "#475569" },
  };
  const selected = palette[tone] || palette.default;
  return {
    backgroundColor: selected.bg,
    borderColor: selected.border,
    color: selected.color,
    "& .MuiChip-label": { color: selected.color, fontWeight: 700 },
  };
};

const escapeRegExp = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeReviewEmailDraftBody = (body = "", reviewUrl = "", ctaText = "Leave a Google review") => {
  const normalizedBody = String(body || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const normalizedUrl = String(reviewUrl || "").trim();
  if (!normalizedUrl) return normalizedBody;
  let sawUrl = false;
  const lines = normalizedBody
    .split("\n")
    .filter((line) => {
      if (line.trim() === normalizedUrl) {
        sawUrl = true;
        return false;
      }
      return true;
    });
  if (!sawUrl) return normalizedBody;
  let joined = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const ctaLinePattern = new RegExp(`(^|\\n)${escapeRegExp(ctaText)}:\\s*(?=\\n|$)`, "g");
  if (ctaLinePattern.test(joined)) {
    joined = joined.replace(ctaLinePattern, "$1Use the Google review button in this email to share feedback.");
  } else {
    joined = `${joined}\n\nUse the Google review button in this email to share feedback.`;
  }
  return joined.trim();
};

const readinessTone = (state) => {
  const key = String(state || "").toLowerCase();
  if (key === "ready") return "success";
  if (key === "recommended") return "warning";
  if (key === "done_recently") return "info";
  return "default";
};

const readinessLabel = (state) => {
  const key = String(state || "").toLowerCase();
  if (key === "ready") return "Ready";
  if (key === "recommended") return "Recommended";
  if (key === "done_recently") return "Done recently";
  return "Blocked";
};

const bookingPaymentStateMeta = (row = {}) => {
  const bookingStatus = String(row.status || "").toLowerCase();
  const paymentStatus = String(row.payment_status || "").toLowerCase();
  if (["paid", "package", "refunded", "partially_refunded", "partial_refund"].includes(paymentStatus)) {
    return { label: "Paid", tone: "success" };
  }
  if (bookingStatus === "completed") {
    return { label: "Ready for invoice", tone: "warning" };
  }
  if (["booked", "scheduled", "confirmed"].includes(bookingStatus) && paymentStatus !== "paid") {
    return { label: "Collectable", tone: "info" };
  }
  if (bookingStatus === "cancelled" || bookingStatus === "canceled") {
    return { label: "Cancelled", tone: "default" };
  }
  return { label: "Needs review", tone: "default" };
};

const inferFinanceRecordType = (row = {}) => {
  if (Object.prototype.hasOwnProperty.call(row, "invoice_number") || Object.prototype.hasOwnProperty.call(row, "hosted_invoice_url")) return "invoice";
  if (Object.prototype.hasOwnProperty.call(row, "estimate_number") || Object.prototype.hasOwnProperty.call(row, "public_url")) return "estimate";
  if (Object.prototype.hasOwnProperty.call(row, "request_type")) return "quote";
  return "finance";
};

const isClientEmailAuditNote = (value) => /^(client email (sent|queued|attempt):|card update request sent\.\s*To:)/i.test(normalizeTextValue(value));

const formatShortDate = (value, timezone) => {
  const formatted = formatDateTime(value, timezone);
  return formatted === "—" ? "your next visit" : formatted;
};

const timelineCategory = (item = {}) => {
  if (isClientEmailAuditNote(item.note) || String(item.title || "").toLowerCase().includes("email")) return "emails";
  const key = String(item.event_type || "");
  if (key.startsWith("booking_")) return "bookings";
  if (key.includes("invoice") || key.includes("estimate") || key.includes("quote")) return "finance";
  if (key.includes("work_order")) return "work_orders";
  if (key.includes("note")) return "notes";
  return "other";
};

const bookingActionParams = (appointmentId, extras = {}) => {
  const params = new URLSearchParams();
  params.set("appointmentId", String(appointmentId));
  Object.entries(extras).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    params.set(key, String(value));
  });
  return params.toString();
};

const copyText = async (text, enqueueSnackbar, successMessage = "Copied.") => {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    enqueueSnackbar(successMessage, { variant: "success" });
  } catch {
    enqueueSnackbar("Copy failed.", { variant: "error" });
  }
};

const truncateText = (text, limit = 180) => {
  const value = String(text || "");
  if (value.length <= limit) return { truncated: value, needsToggle: false };
  return { truncated: `${value.slice(0, limit).trimEnd()}…`, needsToggle: true };
};

const normalizeTextValue = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "[object Object]") return "Legacy note entry";
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value.map((entry) => normalizeTextValue(entry)).filter(Boolean).join("\n");
  }
  if (typeof value === "object") {
    for (const key of ["note", "text", "message", "summary", "outcome", "follow_up", "content", "value", "body"]) {
      const next = normalizeTextValue(value?.[key]);
      if (next) return next;
    }
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }
  return String(value);
};

export const sanitizeBookingDisplayNote = (value) => {
  const normalized = normalizeTextValue(value);
  if (!normalized) return "";
  const stripped = SYSTEM_BOOKING_NOTE_MARKERS.reduce(
    (current, pattern) => current.replace(pattern, " "),
    normalized
  );
  return stripped
    .split("\n")
    .map((line) => line.replace(/\s{2,}/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
};

const getClientPhotoUploaderLabel = (row = {}) => {
  const uploadedBy = row.uploaded_by;
  if (typeof uploadedBy === "string" && uploadedBy.trim()) return uploadedBy.trim();
  if (uploadedBy && typeof uploadedBy === "object" && typeof uploadedBy.name === "string" && uploadedBy.name.trim()) {
    return uploadedBy.name.trim();
  }
  if (typeof row.employee_name === "string" && row.employee_name.trim()) return row.employee_name.trim();
  return ["manager_client_photo", "manager_field_photo"].includes(row.source) ? "Manager" : "Team member";
};

const getClientDocumentCategoryLabel = (value) =>
  CLIENT_DOCUMENT_CATEGORIES.find(([key]) => key === value)?.[1] || formatStatusLabel(value, "Other");

const getClientDocumentRequestTemplate = (key) =>
  CLIENT_DOCUMENT_REQUEST_TEMPLATES.find((row) => row.key === key) || null;

const documentRequestStateMeta = (row = {}) => {
  const status = String(row.status || "").toLowerCase();
  if (row.expired && status === "pending") {
    return { key: "expired", label: "Expired", tone: "warning", priority: 2, helper: "The upload link expired before the client uploaded a file." };
  }
  if (status === "uploaded") {
    return { key: "uploaded", label: "Uploaded", tone: "success", priority: 1, helper: "The client uploaded the requested file. It is now stored below in the document vault." };
  }
  if (status === "cancelled") {
    return { key: "cancelled", label: "Cancelled", tone: "default", priority: 3, helper: "This request was cancelled and the upload link is no longer active." };
  }
  return { key: "pending", label: "Pending", tone: "primary", priority: 0, helper: "Secure link sent. Waiting for the client to upload the file." };
};

const getDocumentRequestAttachmentSummary = (row = {}) => {
  const attachments = Array.isArray(row.attachments) ? row.attachments : [];
  if (!attachments.length) return null;
  if (attachments.length === 1) {
    return attachments[0]?.filename ? `Attachment: ${attachments[0].filename}` : "1 attached file";
  }
  return `${attachments.length} attached files`;
};

const toCents = (value) => {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric * 100);
};

const QuickStatusChip = ({ label, status }) => (
  <Chip
    size="small"
    label={formatStatusLabel(label || status, "—")}
    color={statusTone(status)}
    variant="outlined"
    sx={readableChipSx(statusTone(status))}
  />
);

function ExpandableText({ text, limit = 180 }) {
  const [expanded, setExpanded] = useState(false);
  const normalized = useMemo(() => normalizeTextValue(text), [text]);
  const { truncated, needsToggle } = useMemo(() => truncateText(normalized, limit), [normalized, limit]);
  if (!normalized) return null;
  return (
    <Stack spacing={0.5}>
      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
        {expanded || !needsToggle ? normalized : truncated}
      </Typography>
      {needsToggle ? (
        <Button size="small" sx={{ alignSelf: "flex-start", px: 0 }} onClick={() => setExpanded((prev) => !prev)}>
          {expanded ? "Show less" : "Show more"}
        </Button>
      ) : null}
    </Stack>
  );
}

function ClientEditorDialog({ open, onClose, initialValues, onSubmit, saving = false }) {
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", phone: "", notes: "" });

  useEffect(() => {
    if (!open) return;
    setForm({
      first_name: initialValues?.first_name || "",
      last_name: initialValues?.last_name || "",
      email: initialValues?.email || "",
      phone: initialValues?.phone || "",
      notes: initialValues?.notes || "",
    });
  }, [open, initialValues]);

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Edit client</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="First name"
                value={form.first_name}
                onChange={(event) => setForm((current) => ({ ...current, first_name: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Last name"
                value={form.last_name}
                onChange={(event) => setForm((current) => ({ ...current, last_name: event.target.value }))}
              />
            </Grid>
          </Grid>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Phone"
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
              />
            </Grid>
          </Grid>
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Internal notes"
            value={form.notes}
            onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          variant="contained"
          disabled={saving || !String(form.email || "").trim()}
          onClick={() => onSubmit(form)}
        >
          {saving ? "Saving..." : "Save client"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function ConfirmClientDialog({
  open,
  title,
  body,
  confirmLabel,
  confirmColor = "primary",
  onClose,
  onConfirm,
  saving = false,
}) {
  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary">
          {body}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button color={confirmColor} variant="contained" onClick={onConfirm} disabled={saving}>
          {saving ? "Saving..." : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function QuickNoteDialog({ open, client, saving, onClose, onSubmit }) {
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setNote("");
  }, [open, client?.id]);

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add note</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {client?.display_name || getClientDisplayName(client?.client || client)}
          </Typography>
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Internal note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={() => onSubmit(note)} disabled={saving || !note.trim()}>
          {saving ? "Saving..." : "Add note"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function QuickSessionDialog({ open, client, bookings = [], saving, onClose, onSubmit }) {
  const [form, setForm] = useState({ appointment_id: "", summary: "", outcome: "", follow_up: "" });

  useEffect(() => {
    if (!open) return;
    setForm({ appointment_id: "", summary: "", outcome: "", follow_up: "" });
  }, [open, client?.id]);

  const applyTemplate = (template) => {
    setForm((prev) => ({
      ...prev,
      summary: template.summary,
      outcome: template.outcome,
      follow_up: template.follow_up,
    }));
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add session note</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {client?.display_name || getClientDisplayName(client?.client || client)}
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {SESSION_NOTE_TEMPLATES.map((template) => (
              <Chip key={template.key} size="small" label={template.label} onClick={() => applyTemplate(template)} variant="outlined" />
            ))}
          </Stack>
          <FormControl fullWidth>
            <InputLabel>Linked appointment</InputLabel>
            <Select
              label="Linked appointment"
              value={form.appointment_id}
              onChange={(event) => setForm((prev) => ({ ...prev, appointment_id: event.target.value }))}
            >
              <MenuItem value="">No appointment link</MenuItem>
              {bookings.slice(0, 12).map((row) => (
                <MenuItem key={row.id} value={String(row.id)}>
                  #{row.id} • {formatApptWhen(row, getUserTimezone())}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            label="Summary"
            value={form.summary}
            onChange={(event) => setForm((prev) => ({ ...prev, summary: event.target.value }))}
          />
          <TextField
            fullWidth
            multiline
            minRows={2}
            label="Outcome"
            value={form.outcome}
            onChange={(event) => setForm((prev) => ({ ...prev, outcome: event.target.value }))}
          />
          <TextField
            fullWidth
            multiline
            minRows={2}
            label="Follow-up"
            value={form.follow_up}
            onChange={(event) => setForm((prev) => ({ ...prev, follow_up: event.target.value }))}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => onSubmit(form)}
          disabled={saving || (!form.summary.trim() && !form.outcome.trim() && !form.follow_up.trim())}
        >
          {saving ? "Saving..." : "Add session note"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function QuickEmailDialog({
  open,
  client,
  saving,
  initialForm = null,
  documents = [],
  templateOptions = [],
  selectedTemplate = null,
  customTemplateCount = 0,
  templateLoading = false,
  templateError = "",
  onOpenTemplateManager,
  uploadingAttachment = false,
  onUploadAttachment,
  onGoToDocuments,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({ subject: "", body: "", client_document_ids: [], template_key: "" });
  const [existingPickerOpen, setExistingPickerOpen] = useState(false);
  const [existingSearch, setExistingSearch] = useState("");
  const attachableDocuments = useMemo(
    () => documents.filter((row) => row?.is_email_attachable),
    [documents]
  );
  const selectedAttachableDocuments = useMemo(() => {
    const selectedIds = new Set((form.client_document_ids || []).map((value) => String(value)));
    return attachableDocuments.filter((row) => selectedIds.has(String(row.id)));
  }, [attachableDocuments, form.client_document_ids]);
  const filteredAttachableDocuments = useMemo(() => {
    const query = String(existingSearch || "").trim().toLowerCase();
    if (!query) return attachableDocuments.slice(0, 20);
    return attachableDocuments
      .filter((row) => {
        const filename = String(row?.original_filename || "").toLowerCase();
        const category = String(getClientDocumentCategoryLabel(row?.category) || "").toLowerCase();
        return filename.includes(query) || category.includes(query);
      })
      .slice(0, 20);
  }, [attachableDocuments, existingSearch]);

  useEffect(() => {
    if (!open) return;
    const displayName = client?.display_name || getClientDisplayName(client?.client || client);
    setForm({
      subject: initialForm?.subject || `${displayName} follow-up`,
      body: initialForm?.body || "",
      client_document_ids: Array.isArray(initialForm?.client_document_ids)
        ? initialForm.client_document_ids.map((value) => String(value))
        : [],
      template_key: initialForm?.template_key || "",
    });
    setExistingPickerOpen(false);
    setExistingSearch("");
  }, [open, client, client?.id, client?.display_name, client?.client, initialForm]);

  const applyTemplate = (templateKey) => {
    if (!templateKey) {
      setForm((prev) => ({ ...prev, template_key: "" }));
      return;
    }
    const template = templateOptions.find((row) => row.key === templateKey);
    if (!template) return;
    setForm((prev) => ({
      ...prev,
      template_key: template.key,
      subject: template.subject,
      body: template.body,
    }));
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Send email</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {client?.display_name || getClientDisplayName(client?.client || client)}
            {client?.client?.email || client?.email ? ` • ${client?.client?.email || client?.email}` : ""}
          </Typography>
          <FormControl fullWidth>
            <InputLabel>Use template</InputLabel>
            <Select
              label="Use template"
              value={form.template_key}
              onChange={(event) => applyTemplate(event.target.value)}
            >
              <MenuItem value="">
                <em>Start from blank / current draft</em>
              </MenuItem>
              {templateOptions.map((template) => (
                <MenuItem key={template.key} value={template.key}>
                  {template.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {templateLoading ? <Alert severity="info">Loading custom templates…</Alert> : null}
          {templateError ? <Alert severity="warning">{templateError}</Alert> : null}
          {templateOptions.length ? (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {templateOptions.slice(0, 4).map((template) => (
                <Chip
                  key={template.key}
                  size="small"
                  label={template.label}
                  variant="outlined"
                  sx={readableChipSx(form.template_key === template.key ? "primary" : "default")}
                  onClick={() => applyTemplate(template.key)}
                />
              ))}
            </Stack>
          ) : null}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {selectedTemplate ? (
                <Chip
                  size="small"
                  label={selectedTemplate.is_custom ? `Custom: ${selectedTemplate.name || selectedTemplate.label}` : `Built-in: ${selectedTemplate.label}`}
                  variant="outlined"
                  sx={readableChipSx(selectedTemplate.is_custom ? "info" : "default")}
                />
              ) : (
                <Chip size="small" label="No template selected" variant="outlined" sx={readableChipSx("default")} />
              )}
              {selectedTemplate?.is_default ? (
                <Chip size="small" label="Default template" variant="outlined" sx={readableChipSx("success")} />
              ) : null}
              {customTemplateCount ? (
                <Chip size="small" label={`${customTemplateCount} custom`} variant="outlined" sx={readableChipSx("primary")} />
              ) : null}
            </Stack>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="outlined"
                onClick={() => onOpenTemplateManager?.("create", {
                  name: form.subject || `${client?.display_name || getClientDisplayName(client?.client || client)} template`,
                  subject: form.subject,
                  body: form.body,
                  category: selectedTemplate?.category || "custom",
                  is_default: false,
                })}
              >
                Save as template
              </Button>
              {selectedTemplate?.is_custom ? (
                <>
                  <Button
                    size="small"
                    onClick={() => onOpenTemplateManager?.("edit", {
                      ...selectedTemplate,
                      subject: form.subject,
                      body: form.body,
                    })}
                  >
                    Edit selected
                  </Button>
                  <Button
                    size="small"
                    color="warning"
                    onClick={() => onOpenTemplateManager?.("default", selectedTemplate)}
                    disabled={selectedTemplate.is_default}
                  >
                    {selectedTemplate.is_default ? "Default" : "Set default"}
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    onClick={() => onOpenTemplateManager?.("delete", selectedTemplate)}
                  >
                    Delete
                  </Button>
                </>
              ) : null}
            </Stack>
          </Stack>
          <TextField
            fullWidth
            label="Subject"
            value={form.subject}
            onChange={(event) => setForm((prev) => ({ ...prev, subject: event.target.value }))}
          />
          <TextField
            fullWidth
            multiline
            minRows={6}
            label="Message"
            value={form.body}
            onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
          />
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, backgroundColor: "rgba(15,23,42,0.02)" }}>
            <Stack spacing={1}>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} spacing={1}>
                <Typography fontWeight={700}>Attachments</Typography>
                <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                  <Chip
                    size="small"
                    label={form.client_document_ids.length ? `${form.client_document_ids.length} attached` : "No attachments selected"}
                    variant="outlined"
                    sx={readableChipSx(form.client_document_ids.length ? "info" : "default")}
                  />
                </Stack>
              </Stack>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                {documents.length ? (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setExistingPickerOpen(true)}
                  >
                    Add existing file
                  </Button>
                ) : null}
                <Button component="label" size="small" variant="outlined" startIcon={<UploadFileOutlinedIcon fontSize="small" />} disabled={uploadingAttachment}>
                  {uploadingAttachment ? "Uploading..." : "Upload file"}
                  <input
                    hidden
                    type="file"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      event.target.value = "";
                      if (file && onUploadAttachment) onUploadAttachment(file);
                    }}
                  />
                </Button>
              </Stack>
              {selectedAttachableDocuments.length ? (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {selectedAttachableDocuments.map((row) => (
                    <Chip
                      key={`selected-${row.id}`}
                      size="small"
                      label={row.original_filename || `Document #${row.id}`}
                      onDelete={() =>
                        setForm((prev) => ({
                          ...prev,
                          client_document_ids: prev.client_document_ids.filter((item) => String(item) !== String(row.id)),
                        }))
                      }
                      variant="outlined"
                      sx={readableChipSx("info")}
                    />
                  ))}
                </Stack>
              ) : null}
            </Stack>
          </Paper>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          variant="contained"
          startIcon={<MailOutlineOutlinedIcon fontSize="small" />}
          onClick={() => onSubmit(form)}
          disabled={saving || !form.subject.trim() || !form.body.trim()}
        >
          {saving ? "Sending..." : "Send email"}
        </Button>
      </DialogActions>
      <Dialog open={existingPickerOpen} onClose={() => setExistingPickerOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add existing file</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            {attachableDocuments.length ? (
              <>
                <TextField
                  fullWidth
                  size="small"
                  label="Search files"
                  value={existingSearch}
                  onChange={(event) => setExistingSearch(event.target.value)}
                />
                <FormGroup>
                  {filteredAttachableDocuments.map((row) => {
                    const value = String(row.id);
                    const checked = form.client_document_ids.includes(value);
                    return (
                      <FormControlLabel
                        key={`picker-${row.id}`}
                        control={
                          <Checkbox
                            checked={checked}
                            onChange={(event) =>
                              setForm((prev) => ({
                                ...prev,
                                client_document_ids: event.target.checked
                                  ? [...new Set([...prev.client_document_ids, value])]
                                  : prev.client_document_ids.filter((item) => item !== value),
                              }))
                            }
                          />
                        }
                        label={(
                          <Stack spacing={0.2}>
                            <Typography variant="body2">{row.original_filename || `Document #${row.id}`}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {getClientDocumentCategoryLabel(row.category)} • {formatDateTime(row.created_at, getUserTimezone())}
                            </Typography>
                          </Stack>
                        )}
                        sx={{ alignItems: "flex-start", m: 0 }}
                      />
                    );
                  })}
                </FormGroup>
                {!filteredAttachableDocuments.length ? (
                  <Alert severity="info">No files match this search.</Alert>
                ) : null}
              </>
            ) : (
              <Alert
                severity="info"
                action={onGoToDocuments ? <Button color="inherit" size="small" onClick={onGoToDocuments}>Go to Documents</Button> : null}
              >
                {documents.length ? "No saved client files are ready to attach yet." : "No saved client files yet."}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExistingPickerOpen(false)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}

function getDocumentAttachabilityTone(row) {
  return row?.is_email_attachable ? "success" : "default";
}

function EmailTemplateManagerDialog({
  open,
  mode = "create",
  saving = false,
  initialValues = null,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({
    name: "",
    subject: "",
    body: "",
    category: "custom",
    is_default: false,
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      name: initialValues?.name || "",
      subject: initialValues?.subject || "",
      body: initialValues?.body || "",
      category: initialValues?.category || "custom",
      is_default: Boolean(initialValues?.is_default),
    });
  }, [open, initialValues]);

  const title = mode === "edit" ? "Edit email template" : "Save email template";

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <TextField
            fullWidth
            label="Template name"
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
          />
          <FormControl fullWidth>
            <InputLabel>Category</InputLabel>
            <Select
              label="Category"
              value={form.category}
              onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
            >
              {CLIENT_EMAIL_TEMPLATE_CATEGORIES.map(([value, label]) => (
                <MenuItem key={value} value={value}>{label}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            label="Subject"
            value={form.subject}
            onChange={(event) => setForm((prev) => ({ ...prev, subject: event.target.value }))}
          />
          <TextField
            fullWidth
            multiline
            minRows={6}
            label="Body"
            value={form.body}
            onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
          />
          <FormControlLabel
            control={(
              <Checkbox
                checked={form.is_default}
                onChange={(event) => setForm((prev) => ({ ...prev, is_default: event.target.checked }))}
              />
            )}
            label="Set as the default Send email template"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => onSubmit(form)}
          disabled={saving || !form.name.trim() || !form.subject.trim() || !form.body.trim()}
        >
          {saving ? "Saving..." : mode === "edit" ? "Save changes" : "Save template"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function RequestDocumentDialog({ open, saving, initialValues = null, onClose, onSubmit }) {
  const [form, setForm] = useState({ title: "", category: "other", message: "", expiry_days: 7 });
  const [files, setFiles] = useState([]);

  useEffect(() => {
    if (!open) return;
    setForm({
      title: initialValues?.title || "",
      category: initialValues?.category || "other",
      message: initialValues?.message || "",
      expiry_days: initialValues?.expiry_days || 7,
    });
    setFiles([]);
  }, [open, initialValues]);

  const fileList = Array.isArray(files) ? files : Array.from(files || []);
  const isSignedDocumentFlow = initialValues?.requestKind === "signed";

  const applyTemplate = (template) => {
    setForm({
      title: template.title,
      category: template.category,
      message: template.message,
      expiry_days: template.expiry_days,
    });
  };

  const handleFilesSelected = (event) => {
    const nextFiles = Array.from(event.target.files || []);
    if (!nextFiles.length) return;
    setFiles((prev) => [...(Array.isArray(prev) ? prev : Array.from(prev || [])), ...nextFiles]);
    event.target.value = "";
  };

  const handleRemoveFile = (targetIndex) => {
    setFiles((prev) => (Array.isArray(prev) ? prev.filter((_, index) => index !== targetIndex) : []));
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isSignedDocumentFlow ? "Request signed document" : "Request document"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <Alert severity="info" sx={{ alignItems: "flex-start" }}>
            {isSignedDocumentFlow
              ? "Attach the unsigned file if needed. We send a secure link, the client uploads the signed copy, and it appears in Stored documents."
              : "We send a secure upload link. When the client uploads the file, it appears in Stored documents."}
          </Alert>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {CLIENT_DOCUMENT_REQUEST_TEMPLATES.map((template) => (
              <Chip
                key={template.key}
                size="small"
                label={template.dialogLabel}
                variant="outlined"
                onClick={() => applyTemplate(template)}
              />
            ))}
          </Stack>
          <TextField
            fullWidth
            label="Request title"
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
          />
          <FormControl fullWidth>
            <InputLabel>Category</InputLabel>
            <Select
              label="Category"
              value={form.category}
              onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
            >
              {CLIENT_DOCUMENT_CATEGORIES.map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Message"
            value={form.message}
            onChange={(event) => setForm((prev) => ({ ...prev, message: event.target.value }))}
          />
          <TextField
            fullWidth
            type="number"
            label="Expiry days"
            value={form.expiry_days}
            onChange={(event) => setForm((prev) => ({ ...prev, expiry_days: event.target.value }))}
            inputProps={{ min: 1, max: 30 }}
          />
          <Box>
            <Button
              variant="outlined"
              component="label"
              sx={{ textTransform: "none" }}
              startIcon={<UploadFileOutlinedIcon />}
            >
              {isSignedDocumentFlow ? "Attach file to send" : "Attach reference files"}
              <input
                hidden
                multiple
                type="file"
                onChange={handleFilesSelected}
              />
            </Button>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
              {isSignedDocumentFlow
                ? "Optional. Attached files are emailed to the client and also shown on the secure upload page. Accepted: PDF, DOC, DOCX, PNG, JPG. Max 25MB per file."
                : "Optional. Attached files are shown on the secure upload page as reference files. Accepted: PDF, DOC, DOCX, PNG, JPG. Max 25MB per file."}
            </Typography>
            {fileList.length > 0 && (
              <List dense sx={{ mt: 1 }}>
                {fileList.map((file, index) => (
                  <ListItem
                    key={`${file.name}-${file.size}-${index}`}
                    disableGutters
                    secondaryAction={(
                      <IconButton edge="end" size="small" onClick={() => handleRemoveFile(index)}>
                        <DeleteOutlineOutlinedIcon fontSize="small" />
                      </IconButton>
                    )}
                  >
                    <ListItemText
                      primary={file.name}
                      secondary={`${Math.round(file.size / 1024)} KB${isSignedDocumentFlow ? " · will be emailed to client" : ""}`}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => onSubmit({ ...form, attachments: fileList })}
          disabled={saving || !String(form.title || "").trim()}
        >
          {saving ? "Requesting..." : isSignedDocumentFlow ? "Send signed-document request" : "Send request"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Client360CollectPaymentDialog({ open, booking, clientProfile, onClose, onSuccess }) {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [baseAmount, setBaseAmount] = useState("");
  const [extraAmount, setExtraAmount] = useState("");
  const [tipMode, setTipMode] = useState("0");
  const [customTip, setCustomTip] = useState("");
  const [invoiceUrl, setInvoiceUrl] = useState("");
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [creatingLink, setCreatingLink] = useState(false);
  const [onboardingUrl, setOnboardingUrl] = useState("");
  const [refreshingSummary, setRefreshingSummary] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBaseAmount(String(Number(booking?.base_amount || 0).toFixed(2)));
    setExtraAmount("");
    setTipMode("0");
    setCustomTip("");
    setInvoiceUrl("");
    setOfflineOpen(false);
    setCreatingLink(false);
    setOnboardingUrl("");
  }, [open, booking?.id, booking?.base_amount]);

  const statusKey = String(booking?.status || "").toLowerCase().replace("-", "_");
  const paymentKey = String(booking?.payment_status || "").toLowerCase();
  const hasCardOnFile = Boolean(booking?.has_card_on_file || clientProfile?.has_card_on_file);
  const currency = String(booking?.currency || "USD").toUpperCase();
  const baseCents = toCents(baseAmount);
  const extraCents = toCents(extraAmount);
  const tipCents = tipMode === "custom"
    ? toCents(customTip)
    : Math.round((baseCents + extraCents) * (Number(tipMode) / 100));
  const totalCents = Math.max(0, baseCents + extraCents + tipCents);
  const isPaid = paymentKey === "paid";
  const offlinePaymentBlocked = ["paid", "package", "refunded", "partially_refunded", "partial_refund"].includes(paymentKey);

  const refreshClient360 = useCallback(async () => {
    if (!onSuccess) return;
    setRefreshingSummary(true);
    try {
      return await onSuccess(booking?.id);
    } finally {
      setRefreshingSummary(false);
    }
  }, [booking?.id, onSuccess]);

  const handleChargeSavedCard = () => {
    if (!booking?.id) return;
    const params = new URLSearchParams();
    params.set("view", "payments-hub");
    params.set("appointmentId", String(booking.id));
    params.set("intent", "collect");
    params.set("currency", currency);
    params.set("amount_override_cents", String(totalCents));
    params.set("amount_cents", String(baseCents));
    params.set("extra_amount_cents", String(extraCents));
    params.set("tip_amount_cents", String(tipCents));
    params.set("amount", (totalCents / 100).toFixed(2));
    params.set("extra", (extraCents / 100).toFixed(2));
    params.set("tip", (tipCents / 100).toFixed(2));
    navigate(`/manager/payments-hub?${params.toString()}`);
    onClose?.();
  };

  const handleCreatePaymentLink = async () => {
    if (!booking?.id) return;
    if (totalCents <= 0) {
      enqueueSnackbar("Enter a valid amount to invoice.", { variant: "error" });
      return;
    }
    const clientId = clientProfile?.id;
    const clientEmail = String(booking?.client_email || clientProfile?.email || "").trim();
    if (!clientId && !clientEmail) {
      enqueueSnackbar("Missing client info: need client ID or email to create payment link.", { variant: "error" });
      return;
    }
    setCreatingLink(true);
    setInvoiceUrl("");
    setOnboardingUrl("");
    try {
      const payload = withManagerBookingPaymentBreakdown({
        appointment_id: booking.id,
        currency,
        description: `Booking #${booking.id} • ${booking?.service || "Service"}`,
        amount_cents: totalCents,
        payment_purpose: "booking_payment",
        payment_revision: 1,
        idempotency_key: `booking:${booking.id}:booking_payment:1`,
        ...(clientId
          ? { client_id: clientId }
          : { client_email: clientEmail, client_name: booking?.client_name || undefined }),
      }, { baseCents, extraCents, tipCents, currency });
      const { data } = await api.post("/api/manager/manual-payments", payload);
      const url = data?.checkout_url || data?.invoice?.hosted_invoice_url || "";
      if (data?.payment_state === "settled") setInvoiceUrl("");
      else if (url) setInvoiceUrl(url);
      enqueueSnackbar(
        data?.payment_state === "settled"
          ? "This booking payment is already settled."
          : data?.idempotent_replay
            ? "Existing payment link reused."
            : "Payment link created.",
        { variant: "success" }
      );
      await refreshClient360();
    } catch (err) {
      if (err?.response?.status === 412 && err?.response?.data?.onboarding_url) {
        setOnboardingUrl(err.response.data.onboarding_url);
        enqueueSnackbar("Stripe onboarding incomplete. Finish setup to create payment links.", { variant: "warning" });
      } else {
        enqueueSnackbar(err?.response?.data?.error || "Failed to create payment link.", { variant: "error" });
      }
    } finally {
      setCreatingLink(false);
    }
  };

  const handleStartKiosk = async () => {
    if (!booking?.id) return;
    try {
      const { data } = await api.post(`/api/manager/bookings/${booking.id}/kiosk-token`, {
        base_amount_cents: baseCents,
        extra_amount_cents: extraCents,
      });
      const token = data?.token;
      if (!token) {
        enqueueSnackbar("Kiosk token unavailable. Try again.", { variant: "error" });
        return;
      }
      onClose?.();
      beginKioskCustomerHandoff({ token, appointmentId: booking.id });
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || "Failed to start kiosk checkout.", { variant: "error" });
    }
  };

  const handleCopyInvoice = async () => {
    if (!invoiceUrl) return;
    try {
      await navigator.clipboard.writeText(invoiceUrl);
      enqueueSnackbar("Payment link copied.", { variant: "success" });
    } catch {
      enqueueSnackbar("Copy failed.", { variant: "error" });
    }
  };

  const handleOfflinePaymentRecorded = async (result) => {
    const recordedCents = result?.payment?.total_cents;
    const recordedCurrency = result?.payment?.currency || currency;
    const amountLabel = Number.isInteger(recordedCents)
      ? ` ${(recordedCents / 100).toFixed(2)} ${recordedCurrency}`
      : "";
    enqueueSnackbar(`Offline payment recorded.${amountLabel}`, { variant: "success" });
    await refreshClient360();
    onClose?.();
  };

  const handleMarkCompleted = async () => {
    if (!booking?.id) return;
    try {
      await api.post(`/api/manager/bookings/${booking.id}/complete`, {});
      enqueueSnackbar("Booking marked completed.", { variant: "success" });
      await refreshClient360();
      onClose?.();
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || "Failed to mark completed.", { variant: "error" });
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle>Collect Payment</DialogTitle>
        <DialogContent dividers>
          {booking ? (
            <Stack spacing={3}>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">
                  {booking?.service || "Service"} • {booking?.client_name || getClientDisplayName(clientProfile) || "Client"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {booking?.client_email || clientProfile?.email || "—"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {booking?.client_phone || clientProfile?.phone || "—"}
                </Typography>
                {booking?.meeting_link ? (
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    <b>Video:</b>{" "}
                    <Link href={booking.meeting_link} target="_blank" rel="noopener">
                      Join meeting
                    </Link>
                  </Typography>
                ) : null}
                <Typography variant="body2">
                  {formatApptWhen(booking, getUserTimezone())}
                  {booking?.timezone ? ` (${booking.timezone})` : ""}
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" mt={1}>
                  <Chip size="small" label={booking.status || "booked"} />
                  <Chip size="small" label={booking.payment_status || "unpaid"} variant="outlined" />
                </Stack>
              </Box>

              <OfflinePaymentHistory
                booking={booking}
                onCorrected={async () => {
                  await refreshClient360();
                  enqueueSnackbar("Erroneous payment entry corrected. No money was returned.", { variant: "success" });
                }}
                onRefreshError={() => enqueueSnackbar(
                  "Correction was saved, but Client 360 could not refresh. Use Refresh now before trying again.",
                  { variant: "warning" },
                )}
              />

              <Box>
                <Typography variant="subtitle1" fontWeight={700} mb={1}>
                  Amount builder
                </Typography>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                  <TextField
                    label="Base amount"
                    value={baseAmount}
                    onChange={(e) => setBaseAmount(e.target.value)}
                    fullWidth
                    InputProps={{
                      endAdornment: <InputAdornment position="end">{currency}</InputAdornment>,
                    }}
                  />
                  <TextField
                    label="Extra amount"
                    value={extraAmount}
                    onChange={(e) => setExtraAmount(e.target.value)}
                    fullWidth
                    InputProps={{
                      endAdornment: <InputAdornment position="end">{currency}</InputAdornment>,
                    }}
                  />
                </Stack>
                <Stack spacing={1} mt={2}>
                  <FormLabel>Tip</FormLabel>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {["0", "10", "15", "20", "custom"].map((opt) => (
                      <Chip
                        key={opt}
                        label={opt === "custom" ? "Custom" : `${opt}%`}
                        color={tipMode === opt ? "primary" : "default"}
                        onClick={() => setTipMode(opt)}
                        variant={tipMode === opt ? "filled" : "outlined"}
                      />
                    ))}
                  </Stack>
                  {tipMode === "custom" ? (
                    <TextField
                      label="Custom tip"
                      value={customTip}
                      onChange={(e) => setCustomTip(e.target.value)}
                      sx={{ maxWidth: 240 }}
                      InputProps={{ endAdornment: <InputAdornment position="end">{currency}</InputAdornment> }}
                    />
                  ) : null}
                </Stack>
                <Stack direction="row" spacing={2} alignItems="center" mt={2}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Billed in {currency}
                  </Typography>
                  <Typography variant="subtitle2" color="text.secondary">
                    Customer payments in {currency}
                  </Typography>
                </Stack>
                <Typography variant="h6" mt={1}>
                  Total: {(totalCents / 100).toFixed(2)} {currency}
                </Typography>
              </Box>

              <Box>
                <Typography variant="subtitle1" fontWeight={700} mb={1}>
                  Payment methods
                </Typography>
                {refreshingSummary ? (
                  <Alert severity="info" sx={{ mb: 2 }}>
                    Refreshing client billing and booking status...
                  </Alert>
                ) : null}
                {isPaid ? (
                  <Alert severity="success" sx={{ mb: 2 }}>
                    This booking is already marked as paid.
                  </Alert>
                ) : null}
                <Stack spacing={1.5}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography fontWeight={600}>Card on file</Typography>
                        <MuiTooltip
                          title="Tax is not calculated automatically when charging a saved card. Add tax into the amount manually, or use a payment link for tax-calculated collection."
                        >
                          <IconButton size="small">
                            <InfoOutlinedIcon fontSize="small" />
                          </IconButton>
                        </MuiTooltip>
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {hasCardOnFile ? "Charge the saved card on file." : "No card on file for this client."}
                      </Typography>
                      <Button variant="contained" onClick={handleChargeSavedCard} disabled={!hasCardOnFile || isPaid}>
                        Charge saved card
                      </Button>
                      <Typography variant="caption" color="text.secondary">
                        Tip: Stripe won’t add tax automatically for saved-card charges. Include tax in the total if needed.
                      </Typography>
                    </Stack>
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      <Typography fontWeight={600}>Payment link (invoice)</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Create a hosted payment link and share it with the client.
                      </Typography>
                      <Button variant="outlined" onClick={handleCreatePaymentLink} disabled={isPaid || creatingLink}>
                        {creatingLink ? "Creating payment link..." : "Create payment link"}
                      </Button>
                      {onboardingUrl ? (
                        <Alert severity="warning">
                          Stripe onboarding incomplete.{" "}
                          <Button size="small" onClick={() => window.open(onboardingUrl, "_blank", "noopener")}>
                            Finish Stripe setup
                          </Button>
                        </Alert>
                      ) : null}
                      {invoiceUrl ? (
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems="center">
                          <TextField label="Hosted payment link" value={invoiceUrl} fullWidth InputProps={{ readOnly: true }} />
                          <Button variant="contained" onClick={handleCopyInvoice}>
                            Copy link
                          </Button>
                          <Button variant="outlined" onClick={() => window.open(invoiceUrl, "_blank", "noopener,noreferrer")}>
                            Open link
                          </Button>
                        </Stack>
                      ) : null}
                    </Stack>
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      <Typography fontWeight={600}>Pay on this device</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Hand the device to the client to choose tip and pay by card.
                      </Typography>
                      <Button variant="outlined" onClick={handleStartKiosk} disabled={isPaid}>
                        Start kiosk checkout
                      </Button>
                    </Stack>
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      <Typography fontWeight={600}>Record offline payment</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Record explicit cash, terminal, e-transfer, cheque, or other money received now.
                      </Typography>
                      <Button variant="outlined" onClick={() => setOfflineOpen(true)} disabled={offlinePaymentBlocked}>
                        Record payment
                      </Button>
                    </Stack>
                  </Paper>
                </Stack>
              </Box>

              <Box>
                <Typography variant="subtitle1" fontWeight={700} mb={1}>
                  Booking status
                </Typography>
                <Button variant="outlined" onClick={handleMarkCompleted} disabled={!booking || statusKey === "completed"}>
                  Mark Completed
                </Button>
              </Box>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No booking selected.
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>

      <OfflineBookingPaymentDialog
        open={offlineOpen}
        booking={booking}
        initialBaseCents={baseCents}
        initialExtraCents={extraCents}
        initialTipCents={tipCents}
        initialCurrency={currency}
        onClose={() => setOfflineOpen(false)}
        onRecorded={handleOfflinePaymentRecorded}
        onRefreshError={() => enqueueSnackbar(
          "Offline payment was saved, but Client 360 could not refresh. Refresh before trying again.",
          { variant: "warning" },
        )}
        onNavigateFinance={(path) => {
          setOfflineOpen(false);
          onClose?.();
          navigate(path);
        }}
      />
    </>
  );
}

function RowActionMenu({ row, onQuickNote }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  return (
    <>
      <IconButton
        size="small"
        onClick={(event) => {
          event.stopPropagation();
          setAnchorEl(event.currentTarget);
        }}
      >
        <MoreHorizOutlinedIcon fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem
          component={RouterLink}
          to={`/manager/advanced-management?panel=manager-bookings&clientId=${row.client?.id}`}
          onClick={() => setAnchorEl(null)}
        >
          New booking
        </MenuItem>
        <MenuItem
          component={RouterLink}
          to={`/manager/finance-estimates?clientId=${row.client?.id}&action=create`}
          onClick={() => setAnchorEl(null)}
        >
          Estimate
        </MenuItem>
        <MenuItem
          component={RouterLink}
          to={`/manager/finance-invoices?clientId=${row.client?.id}`}
          onClick={() => setAnchorEl(null)}
        >
          Invoice
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            onQuickNote(row);
          }}
        >
          Add note
        </MenuItem>
      </Menu>
    </>
  );
}

function PagedStackList({ items, renderItem, empty, initialVisible = 5, showMoreLabel = "Show more", showLessLabel = "Show less" }) {
  const [visibleCount, setVisibleCount] = useState(initialVisible);

  useEffect(() => {
    setVisibleCount(initialVisible);
  }, [items, initialVisible]);

  if (!items?.length) return empty || null;

  const visibleItems = items.slice(0, visibleCount);
  const hasMore = items.length > visibleCount;
  const canShowLess = visibleCount > initialVisible;

  return (
    <Stack spacing={1.25}>
      {visibleItems.map((item, index) => renderItem(item, index))}
      {hasMore || canShowLess ? (
        <Stack direction="row" spacing={1}>
          {hasMore ? (
            <Button size="small" onClick={() => setVisibleCount((current) => current + initialVisible)}>
              {showMoreLabel}
            </Button>
          ) : null}
          {canShowLess ? (
            <Button size="small" onClick={() => setVisibleCount(initialVisible)}>
              {showLessLabel}
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  );
}

function SectionAccordion({ title, description, icon, expanded, onChange, children, actions }) {
  return (
    <Accordion expanded={expanded} onChange={onChange} disableGutters sx={{ borderRadius: 1, overflow: "hidden" }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          alignItems={{ xs: "flex-start", md: "center" }}
          justifyContent="space-between"
          sx={{ width: "100%", pr: 1 }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            {icon}
            <Box>
              <Typography fontWeight={700}>{title}</Typography>
              {description ? <Typography variant="body2" color="text.secondary">{description}</Typography> : null}
            </Box>
          </Stack>
          {actions ? <Box onClick={(event) => event.stopPropagation()}>{actions}</Box> : null}
        </Stack>
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
}

function CompactSubsection({ title, summary, expanded, onChange, defaultExpanded = false, children }) {
  return (
    <Accordion expanded={expanded} onChange={onChange} disableGutters defaultExpanded={defaultExpanded} sx={{ borderRadius: 1.5 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-label={title}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={0.5}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", md: "center" }}
          sx={{ width: "100%" }}
        >
          <Typography fontWeight={700}>{title}</Typography>
          {summary ? <Typography variant="body2" color="text.secondary">{summary}</Typography> : null}
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0 }}>{children}</AccordionDetails>
    </Accordion>
  );
}

function FinanceRecordActions({ row, enqueueSnackbar }) {
  const recordType = inferFinanceRecordType(row);
  const invoiceRowId = row?.invoice_id || row?.id;
  const invoiceSendHref = `/manager/finance-invoices?${new URLSearchParams({
    ...(row?.client_id ? { clientId: String(row.client_id) } : {}),
    invoiceId: String(invoiceRowId),
    action: "send-email",
  }).toString()}`;

  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      <Button
        size="small"
        variant="outlined"
        component={RouterLink}
        to={`/manager/${recordType === "quote" ? "finance-quotes" : recordType === "estimate" ? "finance-estimates" : "finance-invoices"}`}
      >
        Open
      </Button>
      {recordType === "estimate" && row.public_url ? (
        <>
          <Button size="small" onClick={() => window.open(row.public_url, "_blank", "noopener,noreferrer")}>
            View link
          </Button>
          <Button size="small" startIcon={<ContentCopyOutlinedIcon fontSize="small" />} onClick={() => copyText(row.public_url, enqueueSnackbar, "Estimate link copied.")}>
            Copy
          </Button>
          <Button
            size="small"
            component={RouterLink}
            to={`/manager/finance-work-orders?estimateId=${row.id}`}
          >
            Create work order
          </Button>
        </>
      ) : null}
      {recordType === "invoice" ? (
        <>
          <Button size="small" component={RouterLink} to={invoiceSendHref}>
            Send invoice
          </Button>
          {row.hosted_invoice_url ? (
            <>
              <Button size="small" onClick={() => window.open(row.hosted_invoice_url, "_blank", "noopener,noreferrer")}>
                View payment
              </Button>
              <Button size="small" startIcon={<ContentCopyOutlinedIcon fontSize="small" />} onClick={() => copyText(row.hosted_invoice_url, enqueueSnackbar, "Payment link copied.")}>
                Copy
              </Button>
            </>
          ) : null}
        </>
      ) : null}
    </Stack>
  );
}

function EmptyStateCard({ title, description, primaryAction = null, secondaryAction = null }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2.25,
        borderRadius: 1.5,
        background: "linear-gradient(180deg, rgba(249,115,22,0.05) 0%, rgba(255,255,255,0.96) 100%)",
      }}
    >
      <Stack spacing={1.25}>
        <Typography fontWeight={800}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">
          {description}
        </Typography>
        {primaryAction || secondaryAction ? (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {primaryAction}
            {secondaryAction}
          </Stack>
        ) : null}
      </Stack>
    </Paper>
  );
}

function ReadinessCard({ title, entry, primaryAction = null, secondaryAction = null }) {
  const state = entry?.state || "blocked";
  const tone = readinessTone(state);
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.75,
        borderRadius: 1.25,
        height: "100%",
        background: "linear-gradient(180deg, rgba(249,115,22,0.04) 0%, rgba(255,255,255,0.98) 100%)",
      }}
    >
      <Stack spacing={1.1} sx={{ height: "100%" }}>
        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
          <Typography fontWeight={800}>{title || entry?.label || "Action"}</Typography>
          <Chip size="small" label={readinessLabel(state)} variant="outlined" sx={readableChipSx(tone)} />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {entry?.reason || "No status details available."}
        </Typography>
        {entry?.next_step ? (
          <Typography variant="caption" color="text.secondary">
            Next: {entry.next_step}
          </Typography>
        ) : null}
        {(primaryAction || secondaryAction) ? (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: "auto", pt: 0.5 }}>
            {primaryAction}
            {secondaryAction}
          </Stack>
        ) : null}
      </Stack>
    </Paper>
  );
}

function NoteSectionCard({ title, description, accent, children }) {
  return (
    <SectionCard
      title={title}
      description={description}
      sx={{
        height: "100%",
        borderRadius: 1.25,
        border: `1px solid ${accent}`,
        background: `linear-gradient(180deg, ${accent}12 0%, rgba(255,255,255,0.98) 100%)`,
      }}
    >
      {children}
    </SectionCard>
  );
}

function HistoricalEmail({ row, timezone }) {
  const lines = normalizeTextValue(row.note).split("\n");
  const subject = lines.find((line) => /^Subject:/i.test(line));
  const recipient = lines.find((line) => /^To:/i.test(line));
  const status = lines.find((line) => /^Delivery status:/i.test(line));
  return (
    <Paper variant="outlined" sx={{ p: 1.5, overflowWrap: "anywhere" }}>
      <Typography fontWeight={700}>{subject?.slice(8).trim() || "Historical email"}</Typography>
      <Typography variant="body2">{recipient}</Typography>
      <Typography variant="caption" color="text.secondary">
        {[row.staff_name, formatDateTime(row.created_at, timezone), status || "Delivery unknown"].filter(Boolean).join(" · ")}
      </Typography>
    </Paper>
  );
}

function ClientTimeline({ items, timezone }) {
  if (!items?.length) {
    return <Typography color="text.secondary">No timeline activity yet.</Typography>;
  }
  return (
    <Stack spacing={1.25}>
      {items.map((item) => (
        <Paper key={`${item.event_type}-${item.id}-${item.occurred_at || ""}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
            <Stack spacing={0.5}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography fontWeight={700}>{item.title || item.event_type}</Typography>
                <QuickStatusChip label={item.status || item.event_type} status={item.status || item.event_type} />
              </Stack>
              {item.subtitle ? <Typography variant="body2" color="text.secondary">{item.subtitle}</Typography> : null}
              {item.note ? <ExpandableText text={item.note} limit={240} /> : null}
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {formatDateTime(item.occurred_at, timezone)}
            </Typography>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

function TrendCharts({ detail }) {
  const financeCurrency = detail?.currency_context?.finance_default_currency || detail?.summary?.currency || CURRENCY;
  const bookings = useMemo(() => {
    const rows = [...(detail?.bookings?.past || []), ...(detail?.bookings?.upcoming || [])];
    const map = new Map();
    rows.forEach((row) => {
      const bucket = String(row?.date || "").slice(0, 7) || "Unknown";
      if (!map.has(bucket)) {
        map.set(bucket, { label: bucket, total: 0, completed: 0, cancelled: 0, noShow: 0, booked: 0 });
      }
      const slot = map.get(bucket);
      slot.total += 1;
      const status = String(row?.status || "").toLowerCase();
      if (status === "completed") slot.completed += 1;
      else if (status === "cancelled" || status === "canceled") slot.cancelled += 1;
      else if (status === "no_show" || status === "no-show") slot.noShow += 1;
      else slot.booked += 1;
    });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [detail]);

  const financeTrend = useMemo(() => {
    const rows = [
      ...(detail?.finance?.invoices || []).map((row) => ({
        type: "Invoice total",
        date: row.issue_date || row.created_at,
        amount: Number(row.total || 0),
      })),
      ...(detail?.finance?.estimates || []).map((row) => ({
        type: "Estimate total",
        date: row.issue_date || row.created_at,
        amount: Number(row.total || 0),
      })),
    ];
    const map = new Map();
    rows.forEach((row) => {
      const bucket = String(row.date || "").slice(0, 7) || "Unknown";
      if (!map.has(bucket)) {
        map.set(bucket, { label: bucket, invoices: 0, estimates: 0 });
      }
      const slot = map.get(bucket);
      if (row.type === "Invoice total") slot.invoices += row.amount;
      else slot.estimates += row.amount;
    });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [detail]);

  const timelineMix = useMemo(() => {
    const counts = new Map();
    (detail?.timeline || []).forEach((row) => {
      const key = row.event_type || "activity";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [detail]);

  return (
    <Grid container spacing={2}>
      <Grid item xs={12} xl={5}>
        <SectionCard title="Booking activity" description="Recent booking statuses by month.">
          {bookings.length ? (
            <Box sx={{ width: "100%", height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={bookings}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis allowDecimals={false} />
                  <RechartsTooltip />
                  <Legend />
                  <Bar dataKey="completed" fill="#16a34a" name="Completed" />
                  <Bar dataKey="booked" fill="#2563eb" name="Booked / upcoming" />
                  <Bar dataKey="cancelled" fill="#d97706" name="Cancelled" />
                  <Bar dataKey="noShow" fill="#dc2626" name="No-show" />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <Typography color="text.secondary">No appointment trend yet.</Typography>
          )}
        </SectionCard>
      </Grid>
      <Grid item xs={12} xl={4}>
        <SectionCard title="Billing trend" description="Recent estimate and invoice totals by month.">
          {financeTrend.length ? (
            <Box sx={{ width: "100%", height: 280 }}>
              <ResponsiveContainer>
                <LineChart data={financeTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <RechartsTooltip formatter={(value) => formatMoney(value, financeCurrency)} />
                  <Legend />
                  <Line type="monotone" dataKey="invoices" stroke="#2563eb" strokeWidth={2} name="Invoices" />
                  <Line type="monotone" dataKey="estimates" stroke="#7c3aed" strokeWidth={2} name="Estimates" />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <Typography color="text.secondary">No finance trend yet.</Typography>
          )}
        </SectionCard>
      </Grid>
      <Grid item xs={12} xl={3}>
        <SectionCard title="Activity mix" description="Timeline item breakdown.">
          {timelineMix.length ? (
            <Box sx={{ width: "100%", height: 280 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={timelineMix} dataKey="value" nameKey="name" innerRadius={54} outerRadius={88} paddingAngle={2}>
                    {timelineMix.map((entry, index) => (
                      <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <Typography color="text.secondary">No timeline items yet.</Typography>
          )}
        </SectionCard>
      </Grid>
    </Grid>
  );
}

function Client360ListTable({ rows, sort, onOpen, onQuickNote }) {
  const sortDescriptions = {
    next_appointment: "Default order: upcoming appointments first, then recent activity.",
    recent_activity: "Default order: most recently active clients first.",
    name: "Default order: alphabetical by client name.",
    open_balance: "Default order: highest unpaid balance first.",
  };
  return (
    <Paper variant="outlined" sx={{ overflow: "hidden", borderRadius: 2 }}>
      <Box
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: "rgba(37,99,235,0.03)",
        }}
      >
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {sortDescriptions[sort] || sortDescriptions.next_appointment}
        </Typography>
      </Box>
      <Box sx={{ overflowX: "auto" }}>
        <Table sx={{ minWidth: 1240 }}>
          <TableHead>
            <TableRow>
              <TableCell>Client</TableCell>
              <TableCell>Contact</TableCell>
              <TableCell>Bookings</TableCell>
              <TableCell>Finance</TableCell>
              <TableCell>Login</TableCell>
              <TableCell>Last activity</TableCell>
              <TableCell>Next appointment</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                hover
                key={row.client?.id}
                onClick={() => onOpen(row.client?.id)}
                sx={{
                  cursor: "pointer",
                  "& td": { py: 1.75, verticalAlign: "top" },
                }}
              >
                <TableCell sx={{ minWidth: 210 }}>
                  <Stack spacing={0.75}>
                    <Typography fontWeight={700}>{row.display_name || getClientDisplayName(row.client)}</Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      <Chip size="small" label={row.status === "archived" ? "Archived" : "Active"} variant="outlined" />
                      {row.has_card_on_file ? <Chip size="small" label="Card on file" color="success" variant="outlined" /> : null}
                    </Stack>
                  </Stack>
                </TableCell>
                <TableCell sx={{ minWidth: 250 }}>
                  <Stack spacing={0.5}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                        Email
                      </Typography>
                      <Typography variant="body2">{row.email || "No email"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                        Phone
                      </Typography>
                      <Typography variant="body2" color={row.phone ? "text.primary" : "text.secondary"}>
                        {row.phone || "No phone"}
                      </Typography>
                    </Box>
                  </Stack>
                </TableCell>
                <TableCell sx={{ minWidth: 150 }}>
                  <Stack spacing={0.5}>
                    <Typography variant="body2" fontWeight={700}>{row.linked_counts?.appointments ?? 0} total</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {row.linked_counts?.upcoming_appointments ?? 0} upcoming
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {row.linked_counts?.past_appointments ?? 0} past
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell sx={{ minWidth: 190 }}>
                  <Stack spacing={0.5}>
                    <Typography variant="body2" fontWeight={700}>
                      {formatOutstandingBalance(row, row.currency || CURRENCY)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {row.linked_counts?.open_invoices ?? 0} open invoices
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {row.linked_counts?.estimates ?? 0} estimates • {row.linked_counts?.open_work_orders ?? 0} open work orders
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell sx={{ minWidth: 140 }}>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    <Chip size="small" label={row.has_login ? "Portal linked" : "No login"} color={row.has_login ? "success" : "default"} variant="outlined" />
                    <Chip size="small" label={row.login_status || "none"} variant="outlined" />
                  </Stack>
                </TableCell>
                <TableCell sx={{ minWidth: 170 }}>
                  <Typography variant="body2">
                    {row.last_activity_at ? formatDateTime(row.last_activity_at, getUserTimezone()) : "—"}
                  </Typography>
                </TableCell>
                <TableCell sx={{ minWidth: 170 }}>
                  <Typography variant="body2">
                    {row.next_appointment_at ? formatDateTime(row.next_appointment_at, getUserTimezone()) : "—"}
                  </Typography>
                </TableCell>
                <TableCell align="right" sx={{ minWidth: 156 }}>
                  <Stack spacing={1} alignItems="stretch" sx={{ minWidth: 128, ml: "auto" }}>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpen(row.client?.id);
                      }}
                    >
                      Open
                    </Button>
                    <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
                      <Button
                        size="small"
                        variant="outlined"
                        component={RouterLink}
                        to={`/manager/booking-checkout?clientId=${row.client?.id}`}
                        onClick={(event) => event.stopPropagation()}
                        sx={{ flex: 1 }}
                      >
                        Checkout
                      </Button>
                      <RowActionMenu row={row} onQuickNote={onQuickNote} />
                    </Stack>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Paper>
  );
}

export default function ManagerClientsWorkspace() {
  const navigate = useNavigate();
  const { clientId } = useParams();
  const location = useLocation();
  const followUpId = new URLSearchParams(location.search).get("follow_up");
  const { enqueueSnackbar } = useSnackbar();
  const timezone = useMemo(() => getUserTimezone(), []);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("active");
  const [sort, setSort] = useState("next_appointment");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [listPayload, setListPayload] = useState({ items: [], pagination: null });
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState("");
  const [detail, setDetail] = useState(null);
  const canViewEmails = useContext(SentEmailAccess) && detail?.correspondence_enabled === true;
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [noteText, setNoteText] = useState("");
  const [sessionForm, setSessionForm] = useState({ appointment_id: "", summary: "", outcome: "", follow_up: "" });
  const [savingNote, setSavingNote] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [detailSections, setDetailSections] = useState(DEFAULT_DETAIL_SECTIONS);
  const [timelineFilter, setTimelineFilter] = useState("all");
  const [editingClient, setEditingClient] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [bookingBlockOpen, setBookingBlockOpen] = useState(false);
  const [bookingUnblockOpen, setBookingUnblockOpen] = useState(false);
  const [savingClient, setSavingClient] = useState(false);
  const [collectDialogBooking, setCollectDialogBooking] = useState(null);
  const [offlineBooking, setOfflineBooking] = useState(null);
  const [listQuickNoteTarget, setListQuickNoteTarget] = useState(null);
  const [listQuickNoteSaving, setListQuickNoteSaving] = useState(false);
  const [detailQuickNoteOpen, setDetailQuickNoteOpen] = useState(false);
  const [detailQuickSessionOpen, setDetailQuickSessionOpen] = useState(false);
  const [detailQuickEmailOpen, setDetailQuickEmailOpen] = useState(false);
  const [moreActionsAnchor, setMoreActionsAnchor] = useState(null);
  const [billingReadinessExpanded, setBillingReadinessExpanded] = useState(false);
  const [upcomingBookingsExpanded, setUpcomingBookingsExpanded] = useState(true);
  const [recentBookingsExpanded, setRecentBookingsExpanded] = useState(false);
  const [detailEmailDraft, setDetailEmailDraft] = useState(null);
  const [reviewRequestTemplate, setReviewRequestTemplate] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailAttachmentUploading, setEmailAttachmentUploading] = useState(false);
  const [emailTemplates, setEmailTemplates] = useState([]);
  const [emailTemplatesLoading, setEmailTemplatesLoading] = useState(false);
  const [emailTemplatesError, setEmailTemplatesError] = useState("");
  const [emailTemplateDialogOpen, setEmailTemplateDialogOpen] = useState(false);
  const [emailTemplateDialogMode, setEmailTemplateDialogMode] = useState("create");
  const [emailTemplateDraft, setEmailTemplateDraft] = useState(null);
  const [emailTemplateSaving, setEmailTemplateSaving] = useState(false);
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [createClientForm, setCreateClientForm] = useState({ name: "", email: "", phone: "" });
  const [createClientSaving, setCreateClientSaving] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [photosError, setPhotosError] = useState("");
  const [photoSummary, setPhotoSummary] = useState({ total: 0, employee_uploaded: 0, manager_uploaded: 0, ready: 0, processing: 0 });
  const [photoEntitlement, setPhotoEntitlement] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoNote, setPhotoNote] = useState("");
  const [photoUploading, setPhotoUploading] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState(null);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState({});
  const [photoShareLink, setPhotoShareLink] = useState(null);
  const [photoShareLoading, setPhotoShareLoading] = useState(false);
  const [photoShareEmailSending, setPhotoShareEmailSending] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState("");
  const [documentPreviewUrls, setDocumentPreviewUrls] = useState({});
  const [documentFile, setDocumentFile] = useState(null);
  const [documentCategory, setDocumentCategory] = useState("other");
  const [documentNote, setDocumentNote] = useState("");
  const [documentUploading, setDocumentUploading] = useState(false);
  const [deletingDocumentId, setDeletingDocumentId] = useState(null);
  const [documentRequests, setDocumentRequests] = useState([]);
  const [documentRequestsLoading, setDocumentRequestsLoading] = useState(false);
  const [documentRequestsError, setDocumentRequestsError] = useState("");
  const [requestDocumentOpen, setRequestDocumentOpen] = useState(false);
  const [requestDocumentDraft, setRequestDocumentDraft] = useState(null);
  const [requestDocumentSaving, setRequestDocumentSaving] = useState(false);
  const [cancellingRequestId, setCancellingRequestId] = useState(null);
  const [requestTemplateLabels, setRequestTemplateLabels] = useState({});
  const photosSectionRef = useRef(null);
  const documentsSectionRef = useRef(null);

  useEffect(() => {
    setReviewRequestTemplate(null);
  }, [clientId]);

  const loadList = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      const payload = await listManagerClient360({
        q: query || undefined,
        status,
        sort,
        page,
        per_page: perPage,
      });
      setListPayload({
        items: Array.isArray(payload?.items) ? payload.items : [],
        pagination: payload?.pagination || null,
      });
    } catch (err) {
      setListPayload({ items: [], pagination: null });
      setListError(err?.response?.data?.error || err?.message || "Unable to load clients.");
    } finally {
      setListLoading(false);
    }
  }, [page, perPage, query, sort, status]);

  const loadDetail = useCallback(async () => {
    if (!clientId) return;
    setDetailLoading(true);
    setDetailError("");
    try {
      const payload = await getManagerClient360(clientId);
      setDetail(payload || null);
      return payload || null;
    } catch (err) {
      setDetail(null);
      setDetailError(err?.response?.data?.error || err?.message || "Unable to load client workspace.");
      return null;
    } finally {
      setDetailLoading(false);
    }
  }, [clientId]);

  const loadDocuments = useCallback(async () => {
    if (!clientId) return [];
    setDocumentsLoading(true);
    setDocumentsError("");
    try {
      const payload = await listManagerClient360Documents(clientId);
      const rows = Array.isArray(payload?.documents) ? payload.documents : [];
      setDocuments(rows);
      return rows;
    } catch (err) {
      setDocuments([]);
      setDocumentsError(err?.response?.data?.error || err?.message || "Unable to load client documents.");
      return [];
    } finally {
      setDocumentsLoading(false);
    }
  }, [clientId]);

  const loadPhotos = useCallback(async () => {
    if (!clientId) return [];
    setPhotosLoading(true);
    setPhotosError("");
    try {
      const payload = await listManagerClient360FieldPhotos(clientId, { page: 1, page_size: 48, source: "all" });
      const rows = Array.isArray(payload?.items) ? payload.items : [];
      setPhotos(rows);
      setPhotoSummary(payload?.summary || { total: rows.length, employee_uploaded: 0, manager_uploaded: 0, ready: 0, processing: 0 });
      setPhotoEntitlement(payload?.entitlement || null);
      return rows;
    } catch (err) {
      setPhotos([]);
      setPhotoSummary({ total: 0, employee_uploaded: 0, manager_uploaded: 0, ready: 0, processing: 0 });
      setPhotoEntitlement(null);
      setPhotosError(err?.response?.data?.error || err?.message || "Unable to load client photos.");
      return [];
    } finally {
      setPhotosLoading(false);
    }
  }, [clientId]);

  const loadPhotoShareLink = useCallback(async () => {
    if (!clientId) return null;
    try {
      const payload = await getManagerClient360PhotoShareLink(clientId);
      const row = payload?.share_link || null;
      setPhotoShareLink(row);
      return row;
    } catch {
      setPhotoShareLink(null);
      return null;
    }
  }, [clientId]);

  const loadEmailTemplates = useCallback(async () => {
    setEmailTemplatesLoading(true);
    setEmailTemplatesError("");
    try {
      const payload = await listManagerClient360EmailTemplates();
      const rows = Array.isArray(payload?.templates) ? payload.templates : [];
      setEmailTemplates(rows);
      return rows;
    } catch (err) {
      setEmailTemplates([]);
      setEmailTemplatesError(err?.response?.data?.error || err?.message || "Unable to load email templates.");
      return [];
    } finally {
      setEmailTemplatesLoading(false);
    }
  }, []);

  const loadDocumentRequests = useCallback(async () => {
    if (!clientId) return [];
    setDocumentRequestsLoading(true);
    setDocumentRequestsError("");
    try {
      const payload = await listManagerClient360DocumentRequests(clientId);
      const rows = Array.isArray(payload?.requests) ? payload.requests : [];
      setDocumentRequests(rows);
      return rows;
    } catch (err) {
      setDocumentRequests([]);
      setDocumentRequestsError(err?.response?.data?.error || err?.message || "Unable to load document requests.");
      return [];
    } finally {
      setDocumentRequestsLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (clientId) loadDetail();
  }, [clientId, loadDetail]);

  useEffect(() => {
    if (!clientId) {
      setPhotos([]);
      setPhotosError("");
      setPhotoSummary({ total: 0, employee_uploaded: 0, manager_uploaded: 0, ready: 0, processing: 0 });
      setPhotoPreviewUrls({});
      setDocuments([]);
      setDocumentsError("");
      setDocumentPreviewUrls({});
      setDocumentRequests([]);
      setDocumentRequestsError("");
      setEmailTemplates([]);
      setEmailTemplatesError("");
      return;
    }
    loadPhotos();
    loadPhotoShareLink();
    loadDocuments();
    loadDocumentRequests();
    loadEmailTemplates();
  }, [clientId, loadPhotos, loadPhotoShareLink, loadDocuments, loadDocumentRequests, loadEmailTemplates]);

  useEffect(() => {
    setDetailSections(DEFAULT_DETAIL_SECTIONS);
    setDetailQuickEmailOpen(false);
    setDetailEmailDraft(null);
    setMoreActionsAnchor(null);
    setBillingReadinessExpanded(false);
    setUpcomingBookingsExpanded(true);
    setRecentBookingsExpanded(false);
    setPhotoFile(null);
    setPhotoNote("");
    setPhotoPreviewUrls({});
    setDocumentFile(null);
    setDocumentPreviewUrls({});
    setDocumentCategory("other");
    setDocumentNote("");
    setRequestDocumentOpen(false);
    setRequestDocumentDraft(null);
    setRequestTemplateLabels({});
  }, [clientId]);

  const listItems = useMemo(() => listPayload.items || [], [listPayload.items]);
  const pagination = listPayload.pagination || null;
  const profile = detail?.client || {};
  const bookingAccess = profile?.booking_access || {};
  const summary = detail?.summary || {};
  const companyCurrency = detail?.currency_context?.finance_default_currency || summary.currency || CURRENCY;
  const auth = detail?.auth || {};
  const cardOnFile = detail?.card_on_file || {};
  const notes = useMemo(() => detail?.notes || [], [detail]);
  const sortedNotes = useMemo(
    () =>
      [...notes].sort((a, b) =>
        String(b?.created_at || b?.updated_at || "").localeCompare(String(a?.created_at || a?.updated_at || ""))
      ),
    [notes]
  );
  const sessionHistory = useMemo(
    () =>
      [...(detail?.session_history || [])].sort((a, b) =>
        String(b?.created_at || b?.updated_at || "").localeCompare(String(a?.created_at || a?.updated_at || ""))
      ),
    [detail]
  );
  const allBookings = useMemo(() => ([...(detail?.bookings?.upcoming || []), ...(detail?.bookings?.past || [])]), [detail]);
  const financeRows = useMemo(
    () =>
      [
        ...(detail?.finance?.quote_requests || []),
        ...(detail?.finance?.estimates || []),
        ...(detail?.finance?.invoices || []),
      ].sort((a, b) => String(b.created_at || b.issue_date || "").localeCompare(String(a.created_at || a.issue_date || ""))),
    [detail]
  );
  const emailHistoryNotes = useMemo(
    () => sortedNotes.filter((row) => !row.correspondence_id && isClientEmailAuditNote(row?.note)),
    [sortedNotes]
  );
  const managerNotes = useMemo(
    () =>
      sortedNotes.filter((row) => {
        const text = normalizeTextValue(row?.note).toLowerCase();
        return !text.startsWith("client booking note:") && !row.correspondence_id && !isClientEmailAuditNote(row?.note);
      }),
    [sortedNotes]
  );
  const clientBookingNotes = useMemo(
    () => sortedNotes.filter((row) => normalizeTextValue(row?.note).toLowerCase().startsWith("client booking note:")),
    [sortedNotes]
  );
  const sortedDocuments = useMemo(
    () =>
      [...documents].sort((a, b) =>
        String(b?.created_at || b?.updated_at || "").localeCompare(String(a?.created_at || a?.updated_at || ""))
      ),
    [documents]
  );

  useEffect(() => {
    let cancelled = false;
    const generatedUrls = [];
    const loadDocumentPreviews = async () => {
      const imageRowsNeedingPreview = sortedDocuments.filter((row) => {
        if (!row?.id) return false;
        if (row.thumbnail_url || row.direct_file_url) return false;
        const contentType = String(row?.content_type || "").toLowerCase();
        return contentType.startsWith("image/") && !documentPreviewUrls[row.id];
      });
      for (const row of imageRowsNeedingPreview) {
        try {
          const res = await api.get(row.download_url, { responseType: "blob" });
          const contentType = res?.headers?.["content-type"] || row.content_type || "image/*";
          const objectUrl = window.URL.createObjectURL(new Blob([res.data], { type: contentType }));
          generatedUrls.push(objectUrl);
          if (!cancelled) {
            setDocumentPreviewUrls((prev) => (prev[row.id] ? prev : { ...prev, [row.id]: objectUrl }));
          }
        } catch (_err) {
          // Leave preview empty if the file is not previewable yet.
        }
      }
    };
    if (sortedDocuments.length) loadDocumentPreviews();
    return () => {
      cancelled = true;
      generatedUrls.forEach((url) => window.URL.revokeObjectURL(url));
    };
  }, [sortedDocuments, documentPreviewUrls]);
  const sortedPhotos = useMemo(
    () =>
      [...photos].sort((a, b) =>
        String(b?.created_at || b?.captured_at || "").localeCompare(String(a?.created_at || a?.captured_at || ""))
      ),
    [photos]
  );

  useEffect(() => {
    let cancelled = false;
    const loadProtectedPreviews = async () => {
      const employeeRowsNeedingPreview = sortedPhotos.filter(
        (row) => ["employee_field_photo", "manager_field_photo"].includes(row?.source) && row?.id && !photoPreviewUrls[row.id]
      );
      for (const row of employeeRowsNeedingPreview) {
        try {
          const res = await api.get(`/manager/field-photos/${row.id}/download`);
          const url = res?.data?.url;
          if (!cancelled && url) {
            setPhotoPreviewUrls((prev) => (prev[row.id] ? prev : { ...prev, [row.id]: url }));
          }
        } catch (_err) {
          // Leave preview empty when the secured download is not ready yet.
        }
      }
    };
    if (sortedPhotos.length) loadProtectedPreviews();
    return () => {
      cancelled = true;
    };
  }, [sortedPhotos, photoPreviewUrls]);
  const sortedDocumentRequests = useMemo(
    () =>
      [...documentRequests].sort((a, b) => {
        const aMeta = documentRequestStateMeta(a);
        const bMeta = documentRequestStateMeta(b);
        if (aMeta.priority !== bMeta.priority) return aMeta.priority - bMeta.priority;
        return String(b?.created_at || "").localeCompare(String(a?.created_at || ""));
      }),
    [documentRequests]
  );
  const pendingDocumentRequests = useMemo(
    () => sortedDocumentRequests.filter((row) => documentRequestStateMeta(row).key === "pending"),
    [sortedDocumentRequests]
  );
  const completedDocumentRequests = useMemo(
    () => sortedDocumentRequests.filter((row) => documentRequestStateMeta(row).key !== "pending"),
    [sortedDocumentRequests]
  );
  const filteredTimeline = useMemo(() => {
    const emailNotes = new Set(sortedNotes
      .filter((note) => note.correspondence_id || isClientEmailAuditNote(note.note))
      .map((note) => String(note.id)));
    const rows = !canViewEmails ? detail?.timeline || [] : (detail?.timeline || []).filter((item) =>
      !item.correspondence_id && !isClientEmailAuditNote(item.note) &&
      !(item.event_type === "note_added" && emailNotes.has(String(item.ref_id)))
    );
    if (timelineFilter === "all") return rows;
    return rows.filter((item) => timelineCategory(item) === timelineFilter);
  }, [canViewEmails, detail, sortedNotes, timelineFilter]);
  const actionReadiness = detail?.action_readiness || {};
  const bookingById = useMemo(
    () => new Map(allBookings.map((row) => [String(row.id), row])),
    [allBookings]
  );

  const clientAlerts = useMemo(() => {
    if (!detail) return [];
    const alerts = [];
    if (Number(summary.open_invoice_count || 0) > 0 || hasOutstandingBalance(summary)) {
      alerts.push({ key: "billing", label: "Billing follow-up", tone: "warning", helper: `${summary.open_invoice_count || 0} open invoices • ${formatOutstandingBalance(summary, companyCurrency)} unpaid` });
    }
    if (Number(summary.no_show_count || 0) > 0) {
      alerts.push({ key: "no_show", label: "Attendance risk", tone: "default", helper: `${summary.no_show_count || 0} no-shows on record.` });
    }
    if (bookingAccess.blocked) {
      alerts.push({ key: "booking_blocked", label: "Booking blocked", tone: "warning", helper: "New bookings are blocked for this client until a manager restores access." });
    }
    if (!String(profile.email || "").trim()) {
      alerts.push({ key: "missing_email", label: "Missing client email", tone: "warning", helper: "Email-based reminders and secure links are unavailable until an email address is added." });
    }
    if (Number(pendingDocumentRequests.length || 0) > 0) {
      alerts.push({ key: "documents", label: "Pending document request", tone: "info", helper: `${pendingDocumentRequests.length} document request${pendingDocumentRequests.length === 1 ? "" : "s"} still waiting on the client.` });
    }
    if (cardOnFile?.expired) {
      alerts.push({ key: "card_expired", label: "Card expired", tone: "warning", helper: "Request a fresh saved card before relying on later charges." });
    } else if (cardOnFile?.update_required) {
      alerts.push({ key: "card_update", label: "Card update required", tone: "warning", helper: "The current saved card can no longer be used until the client replaces it." });
    }
    if (!auth.has_login) {
      alerts.push({ key: "portal", label: "No portal login", tone: "default", helper: "Client history exists without a portal-linked login." });
    }
    return alerts;
  }, [auth.has_login, bookingAccess.blocked, cardOnFile?.expired, cardOnFile?.update_required, companyCurrency, detail, pendingDocumentRequests.length, profile.email, summary]);

  const secondaryOverviewChips = useMemo(() => ([
    {
      key: "no_show",
      label: `${summary.no_show_count ?? 0} no-show${Number(summary.no_show_count || 0) === 1 ? "" : "s"}`,
      tone: Number(summary.no_show_count || 0) > 0 ? "warning" : "default",
    },
    {
      key: "cancelled",
      label: `${summary.cancelled_count ?? 0} cancelled`,
      tone: Number(summary.cancelled_count || 0) > 0 ? "default" : "default",
    },
    {
      key: "revenue",
      label: `Lifetime revenue ${formatMoney(summary.ltv || summary.gross || 0, companyCurrency)}`,
      tone: "success",
    },
    {
      key: "package",
      label: "Package status not tracked",
      tone: "default",
    },
  ]), [companyCurrency, summary]);

  const pageMetrics = useMemo(() => ({
    total: Number(pagination?.total || listItems.length || 0),
    withUpcoming: listItems.filter((row) => Number(row?.linked_counts?.upcoming_appointments || 0) > 0).length,
    withOpenInvoices: listItems.filter((row) => Number(row?.linked_counts?.open_invoices || 0) > 0).length,
    withLogins: listItems.filter((row) => row?.has_login).length,
  }), [listItems, pagination]);

  const handleOpenClient = (id) => {
    if (!id) return;
    navigate(`/manager/clients/${id}`);
  };

  const openCollectDialogForBooking = useCallback((booking) => {
    if (!booking?.id) return;
    setCollectDialogBooking(booking);
  }, []);

  const handleCreateClient = async () => {
    const payload = buildClientCreatePayload(createClientForm);
    if (!payload.first_name || !payload.email) {
      enqueueSnackbar("Client name and email are required.", { variant: "error" });
      return;
    }
    setCreateClientSaving(true);
    try {
      const response = await api.post("/finance/clients", payload);
      const created = response?.data?.client || response?.data || {};
      if (response?.data?.reused) {
        enqueueSnackbar("Existing client reused.", { variant: "info" });
      } else {
        enqueueSnackbar("Client created.", { variant: "success" });
      }
      setCreateClientOpen(false);
      setCreateClientForm({ name: "", email: "", phone: "" });
      await loadList();
      if (created?.id) {
        navigate(`/manager/clients/${created.id}`);
      }
    } catch (err) {
      const conflict = err?.response?.data;
      if (conflict?.error === "client_phone_conflict" && conflict?.suggested_client?.id) {
        enqueueSnackbar(
          `Possible existing client found: ${conflict.suggested_client.name || conflict.suggested_client.email || `#${conflict.suggested_client.id}`}. Opening the existing client.`,
          { variant: "warning" }
        );
        setCreateClientOpen(false);
        navigate(`/manager/clients/${conflict.suggested_client.id}`);
      } else {
        enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to create client.", { variant: "error" });
      }
    } finally {
      setCreateClientSaving(false);
    }
  };

  const toggleSection = (key) => (_, expanded) => {
    setDetailSections((prev) => ({ ...prev, [key]: expanded }));
  };

  const handleCreateNote = async (overrideNote = "") => {
    const resolved = String(overrideNote || noteText || "").trim();
    if (!clientId || !resolved) return;
    setSavingNote(true);
    try {
      await createManagerClient360Note(clientId, { note: resolved });
      setNoteText("");
      setDetailQuickNoteOpen(false);
      enqueueSnackbar("Client note added.", { variant: "success" });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to add note.", { variant: "error" });
    } finally {
      setSavingNote(false);
    }
  };

  const handleCreateSessionNote = async (overrideForm = null) => {
    if (!clientId) return;
    const source = overrideForm || sessionForm;
    const payload = {
      appointment_id: source.appointment_id ? Number(source.appointment_id) : undefined,
      summary: source.summary?.trim() || "",
      outcome: source.outcome?.trim() || "",
      follow_up: source.follow_up?.trim() || "",
    };
    if (!payload.summary && !payload.outcome && !payload.follow_up) {
      enqueueSnackbar("Add at least a summary, outcome, or follow-up note.", { variant: "warning" });
      return;
    }
    setSavingSession(true);
    try {
      await createManagerClient360SessionNote(clientId, payload);
      setSessionForm({ appointment_id: "", summary: "", outcome: "", follow_up: "" });
      setDetailQuickSessionOpen(false);
      enqueueSnackbar("Session note added.", { variant: "success" });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to add session note.", { variant: "error" });
    } finally {
      setSavingSession(false);
    }
  };

  const handleSendEmail = async (overrideForm = null) => {
    if (!clientId) return;
    const source = overrideForm || {};
    const payload = {
      subject: String(source.subject || "").trim(),
      body: String(source.body || "").trim(),
      client_document_ids: Array.isArray(source.client_document_ids)
        ? source.client_document_ids.map((value) => Number(value)).filter((value) => Number.isFinite(value))
        : [],
    };
    if (source.template_key === "google_review_request" && reviewRequestTemplate?.review_url) {
      payload.cta_url = reviewRequestTemplate.review_url;
      payload.cta_label = reviewRequestTemplate.cta_text || "Leave a Google review";
    }
    if (!payload.subject) {
      enqueueSnackbar("Email subject is required.", { variant: "warning" });
      return;
    }
    if (!payload.body) {
      enqueueSnackbar("Email body is required.", { variant: "warning" });
      return;
    }
    setSendingEmail(true);
    try {
      const result = await sendManagerClient360Email(clientId, payload);
      setDetailQuickEmailOpen(false);
      setDetailEmailDraft(null);
      const feedback = emailFeedback(result?.email, "Client email");
      enqueueSnackbar(feedback.message, { variant: feedback.variant });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to send client email.", { variant: "error" });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleOpenEmailTemplateManager = useCallback((mode = "create", template = null) => {
    if (mode === "delete" && template?.template_id) {
      if (typeof window !== "undefined" && !window.confirm(`Archive template "${template.name || template.label || "this template"}"?`)) {
        return;
      }
      setEmailTemplateSaving(true);
      deleteManagerClient360EmailTemplate(template.template_id)
        .then(async () => {
          enqueueSnackbar("Email template archived.", { variant: "success" });
          await loadEmailTemplates();
          setDetailEmailDraft((prev) => (
            prev?.template_key === `custom:${template.template_id}`
              ? { ...prev, template_key: "" }
              : prev
          ));
        })
        .catch((err) => {
          enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to delete email template.", { variant: "error" });
        })
        .finally(() => setEmailTemplateSaving(false));
      return;
    }
    if (mode === "default" && template?.template_id) {
      setEmailTemplateSaving(true);
      setManagerClient360EmailTemplateDefault(template.template_id)
        .then(async (payload) => {
          const saved = payload?.template;
          enqueueSnackbar("Default email template updated.", { variant: "success" });
          await loadEmailTemplates();
          if (saved?.id) {
            setDetailEmailDraft((prev) => (
              prev?.template_key === `custom:${saved.id}`
                ? { ...prev, template_key: `custom:${saved.id}` }
                : prev
            ));
          }
        })
        .catch((err) => {
          enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to set default template.", { variant: "error" });
        })
        .finally(() => setEmailTemplateSaving(false));
      return;
    }
    setEmailTemplateDialogMode(mode);
    setEmailTemplateDraft(template || null);
    setEmailTemplateDialogOpen(true);
  }, [enqueueSnackbar, loadEmailTemplates]);

  const handleSaveEmailTemplate = async (overrideForm = null) => {
    const source = overrideForm || emailTemplateDraft || {};
    const payload = {
      name: String(source.name || "").trim(),
      subject: String(source.subject || "").trim(),
      body: String(source.body || "").trim(),
      category: String(source.category || "custom").trim() || "custom",
      is_default: Boolean(source.is_default),
      is_active: true,
    };
    if (!payload.name || !payload.subject || !payload.body) {
      enqueueSnackbar("Template name, subject, and body are required.", { variant: "warning" });
      return;
    }
    setEmailTemplateSaving(true);
    try {
      const res = emailTemplateDialogMode === "edit" && emailTemplateDraft?.template_id
        ? await updateManagerClient360EmailTemplate(emailTemplateDraft.template_id, payload)
        : await createManagerClient360EmailTemplate(payload);
      const saved = res?.template || null;
      enqueueSnackbar(
        emailTemplateDialogMode === "edit" ? "Email template updated." : "Email template saved.",
        { variant: "success" }
      );
      setEmailTemplateDialogOpen(false);
      setEmailTemplateDraft(null);
      await loadEmailTemplates();
      if (saved?.id) {
        setDetailEmailDraft((prev) => ({
          ...(prev || {}),
          template_key: `custom:${saved.id}`,
          subject: payload.subject,
          body: payload.body,
        }));
      }
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to save email template.", { variant: "error" });
    } finally {
      setEmailTemplateSaving(false);
    }
  };

  const uploadClientVaultDocument = useCallback(async (file, { category = "other", note = "" } = {}) => {
    if (!clientId || !file) {
      throw new Error("Choose a file to upload first.");
    }
    const form = new FormData();
    form.append("file", file);
    form.append("category", category || "other");
    form.append("note", note?.trim() || "");
    const response = await api.post(`/api/manager/client-360/${clientId}/documents`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response?.data?.document || response?.document || response;
  }, [clientId]);

  const handleUploadDocument = async () => {
    if (!clientId || !documentFile) {
      enqueueSnackbar("Choose a file to upload first.", { variant: "warning" });
      return;
    }
    setDocumentUploading(true);
    setDocumentsError("");
    try {
      await uploadClientVaultDocument(documentFile, {
        category: documentCategory || "other",
        note: documentNote?.trim() || "",
      });
      setDocumentFile(null);
      setDocumentCategory("other");
      setDocumentNote("");
      enqueueSnackbar("Client document uploaded.", { variant: "success" });
      await loadDocuments();
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to upload client document.";
      setDocumentsError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setDocumentUploading(false);
    }
  };

  const handleUploadEmailAttachment = async (file) => {
    if (!file) return;
    setEmailAttachmentUploading(true);
    try {
      const created = await uploadClientVaultDocument(file, { category: "other", note: "Uploaded from client email modal." });
      const rows = await loadDocuments();
      const resolvedId = String(created?.id || rows?.[0]?.id || "");
      setDetailEmailDraft((prev) => ({
        ...(prev || {}),
        client_document_ids: resolvedId
          ? [...new Set([...(prev?.client_document_ids || []), resolvedId])]
          : (prev?.client_document_ids || []),
      }));
      enqueueSnackbar("Document uploaded and ready to attach.", { variant: "success" });
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to upload attachment from device.", { variant: "error" });
    } finally {
      setEmailAttachmentUploading(false);
    }
  };

  const handleGoToDocumentsFromEmail = useCallback(() => {
    setDetailSections((prev) => ({ ...prev, documents: true }));
    setDetailQuickEmailOpen(false);
    setTimeout(() => {
      documentsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, []);

  const handleGoToPhotos = useCallback(() => {
    setDetailSections((prev) => ({ ...prev, photos: true }));
    setTimeout(() => {
      photosSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, []);

  const handleUploadPhoto = async () => {
    if (!clientId || !photoFile) {
      enqueueSnackbar("Choose a photo to upload first.", { variant: "warning" });
      return;
    }
    setPhotoUploading(true);
    setPhotosError("");
    try {
      await uploadManagerClient360PhotoFromDevice(clientId, photoFile, {
        note: photoNote?.trim() || "",
        directUploadEnabled: photoEntitlement?.direct_upload_enabled,
        fallbackMaxBytes: photoEntitlement?.max_image_bytes,
      });
      setPhotoFile(null);
      setPhotoNote("");
      enqueueSnackbar("Client photo uploaded.", { variant: "success" });
      await loadPhotos();
    } catch (err) {
      const message = err?.response?.data?.message || err?.response?.data?.error || err?.message || "Unable to upload client photo.";
      setPhotosError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleSelectPhoto = (file) => {
    const maxBytes = Number(photoEntitlement?.direct_upload_enabled ? photoEntitlement?.max_input_bytes : photoEntitlement?.max_image_bytes) || 10 * 1024 * 1024;
    try {
      if (file) validateFieldPhoto(file, maxBytes);
    } catch (error) {
      const message = error.message;
      setPhotoFile(null);
      setPhotosError(message);
      enqueueSnackbar(message, { variant: "error" });
      return;
    }
    setPhotosError("");
    setPhotoFile(file || null);
  };

  const handleDeletePhoto = async (row) => {
    if (!clientId || !row?.id || !["manager_client_photo", "manager_field_photo"].includes(row?.source)) return;
    setDeletingPhotoId(row.id);
    try {
      if (row.source === "manager_field_photo") {
        await deleteManagerClient360FieldPhoto(clientId, row.id);
      } else {
        await deleteManagerClient360Document(clientId, row.id);
      }
      enqueueSnackbar("Client photo removed.", { variant: "success" });
      await loadPhotos();
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to remove client photo.";
      setPhotosError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const handleOpenPhoto = async (row) => {
    if (!row?.id) return;
    try {
      if (row.source === "manager_client_photo") {
        const directUrl = row.direct_file_url || row.thumbnail_url || row.download_url;
        if (directUrl) {
          window.open(directUrl, "_blank", "noopener,noreferrer");
          return;
        }
      }
      if (["employee_field_photo", "manager_field_photo"].includes(row.source)) {
        const res = await api.get(`/manager/field-photos/${row.id}/download`);
        const url = res?.data?.url;
        if (url) {
          window.open(url, "_blank", "noopener,noreferrer");
          return;
        }
      }
      if (row.download_url) {
        const res = await api.get(row.download_url, { responseType: "blob" });
        const contentType = res?.headers?.["content-type"] || "application/octet-stream";
        const objectUrl = window.URL.createObjectURL(new Blob([res.data], { type: contentType }));
        window.open(objectUrl, "_blank", "noopener,noreferrer");
        window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 30_000);
        return;
      }
      throw new Error("Photo is not available yet.");
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Photo is not available yet.";
      setPhotosError(message);
      enqueueSnackbar(message, { variant: "error" });
    }
  };

  const handleCreateOrCopyPhotoShareLink = async () => {
    if (!clientId) return;
    setPhotoShareLoading(true);
    try {
      const payload = photoShareLink?.public_url ? { share_link: photoShareLink } : await createManagerClient360PhotoShareLink(clientId);
      const row = payload?.share_link || null;
      setPhotoShareLink(row);
      if (row?.public_url) {
        await copyText(row.public_url, enqueueSnackbar, "Client photo gallery link copied.");
      }
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to create the photo gallery link.";
      setPhotosError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setPhotoShareLoading(false);
    }
  };

  const handleRevokePhotoShareLink = async () => {
    if (!clientId || !photoShareLink?.public_url) return;
    setPhotoShareLoading(true);
    try {
      await revokeManagerClient360PhotoShareLink(clientId);
      setPhotoShareLink(null);
      enqueueSnackbar("Client photo gallery link revoked.", { variant: "success" });
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to revoke the photo gallery link.";
      setPhotosError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setPhotoShareLoading(false);
    }
  };

  const handleSendPhotoShareLinkEmail = async () => {
    if (!clientId) return;
    setPhotoShareEmailSending(true);
    try {
      const payload = await sendManagerClient360PhotoShareLinkEmail(clientId);
      const row = payload?.share_link || null;
      setPhotoShareLink(row);
      const feedback = emailFeedback(payload, "Photo gallery email");
      enqueueSnackbar(feedback.message, { variant: feedback.variant });
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to send the photo gallery email.";
      setPhotosError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setPhotoShareEmailSending(false);
    }
  };

  const handleDeleteDocument = async (documentId) => {
    if (!clientId || !documentId) return;
    setDeletingDocumentId(documentId);
    try {
      await deleteManagerClient360Document(clientId, documentId);
      enqueueSnackbar("Client document removed.", { variant: "success" });
      await loadDocuments();
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to remove client document.";
      setDocumentsError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setDeletingDocumentId(null);
    }
  };

  const handleOpenDocument = async (row) => {
    if (!row?.id) return;
    try {
      const directUrl = row.direct_file_url || row.thumbnail_url;
      if (directUrl) {
        window.open(directUrl, "_blank", "noopener,noreferrer");
        return;
      }
      if (row.download_url) {
        const res = await api.get(row.download_url, { responseType: "blob" });
        const contentType = res?.headers?.["content-type"] || row.content_type || "application/octet-stream";
        const objectUrl = window.URL.createObjectURL(new Blob([res.data], { type: contentType }));
        window.open(objectUrl, "_blank", "noopener,noreferrer");
        window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 30_000);
        return;
      }
      throw new Error("Document is not available yet.");
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to open client document.";
      setDocumentsError(message);
      enqueueSnackbar(message, { variant: "error" });
    }
  };

  const handleCreateDocumentRequest = async (form) => {
    if (!clientId) return;
    setRequestDocumentSaving(true);
    setDocumentRequestsError("");
    try {
      const payload = {
        title: String(form.title || "").trim(),
        category: String(form.category || "other"),
        message: String(form.message || "").trim(),
        expiry_days: Number(form.expiry_days || 7),
        attachments: Array.from(form.attachments || []),
      };
      const res = await createManagerClient360DocumentRequest(clientId, payload);
      if (res?.request?.id && requestDocumentDraft?.templateLabel) {
        setRequestTemplateLabels((prev) => ({ ...prev, [res.request.id]: requestDocumentDraft.templateLabel }));
      }
      setRequestDocumentOpen(false);
      setRequestDocumentDraft(null);
      enqueueSnackbar(res?.emailed ? "Document request sent." : "Document request created. Copy the upload link to share.", {
        variant: "success",
      });
      await loadDocumentRequests();
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to create document request.";
      setDocumentRequestsError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setRequestDocumentSaving(false);
    }
  };

  const openRequestDocumentPreset = useCallback((template = null) => {
    setRequestDocumentDraft(
      template
        ? {
            title: template.title,
            category: template.category,
            message: template.message,
            expiry_days: template.expiry_days,
            templateLabel: template.dialogLabel,
            requestKind: template.key === "signed_agreement" ? "signed" : "general",
          }
        : {
            title: "",
            category: "other",
            message: "",
            expiry_days: 7,
            templateLabel: "",
            requestKind: "general",
          }
    );
    setRequestDocumentOpen(true);
  }, []);

  const handleOpenSignedDocumentRequest = useCallback(() => {
    openRequestDocumentPreset(getClientDocumentRequestTemplate("signed_agreement"));
  }, [openRequestDocumentPreset]);

  const handleCancelDocumentRequest = async (requestId) => {
    if (!clientId || !requestId) return;
    setCancellingRequestId(requestId);
    try {
      await cancelManagerClient360DocumentRequest(clientId, requestId);
      enqueueSnackbar("Document request cancelled.", { variant: "success" });
      await loadDocumentRequests();
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || "Unable to cancel document request.";
      setDocumentRequestsError(message);
      enqueueSnackbar(message, { variant: "error" });
    } finally {
      setCancellingRequestId(null);
    }
  };

  const applySessionTemplate = (template) => {
    setSessionForm((prev) => ({
      ...prev,
      summary: template.summary,
      outcome: template.outcome,
      follow_up: template.follow_up,
    }));
  };

  const handleSaveClient = async (form) => {
    if (!profile?.id) return;
    setSavingClient(true);
    try {
      await updateFinanceClient(profile.id, {
        first_name: form.first_name,
        last_name: form.last_name || "-",
        email: form.email,
        phone: form.phone,
        notes: form.notes,
      });
      setEditingClient(false);
      enqueueSnackbar("Client updated.", { variant: "success" });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to update client.", { variant: "error" });
    } finally {
      setSavingClient(false);
    }
  };

  const handleArchiveClient = async () => {
    if (!profile?.id) return;
    setSavingClient(true);
    try {
      await archiveFinanceClient(profile.id);
      setArchiveOpen(false);
      enqueueSnackbar("Client archived.", { variant: "success" });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to archive client.", { variant: "error" });
    } finally {
      setSavingClient(false);
    }
  };

  const handleRestoreClient = async () => {
    if (!profile?.id) return;
    setSavingClient(true);
    try {
      await updateFinanceClient(profile.id, { status: "active" });
      setRestoreOpen(false);
      enqueueSnackbar("Client restored.", { variant: "success" });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to restore client.", { variant: "error" });
    } finally {
      setSavingClient(false);
    }
  };

  const handleBlockClientBookings = async (payload) => {
    if (!profile?.id) return;
    setSavingClient(true);
    try {
      await blockManagerClient360Bookings(profile.id, payload);
      setBookingBlockOpen(false);
      enqueueSnackbar("New bookings blocked for this client.", { variant: "success" });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to block new bookings.", { variant: "error" });
    } finally {
      setSavingClient(false);
    }
  };

  const handleUnblockClientBookings = async () => {
    if (!profile?.id) return;
    setSavingClient(true);
    try {
      await unblockManagerClient360Bookings(profile.id);
      setBookingUnblockOpen(false);
      enqueueSnackbar("Booking access restored.", { variant: "success" });
      await Promise.all([loadDetail(), loadList()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to restore booking access.", { variant: "error" });
    } finally {
      setSavingClient(false);
    }
  };

  const handleMarkBookingComplete = async (bookingId) => {
    try {
      await api.post(`/api/manager/bookings/${bookingId}/complete`, {});
      enqueueSnackbar("Booking marked completed.", { variant: "success" });
      await loadDetail();
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to mark booking completed.", { variant: "error" });
    }
  };

  const handleStandaloneOfflinePaymentRecorded = async (result) => {
    const recordedCents = result?.payment?.total_cents;
    const recordedCurrency = result?.payment?.currency || offlineBooking?.currency || companyCurrency;
    const amountLabel = Number.isInteger(recordedCents)
      ? ` ${(recordedCents / 100).toFixed(2)} ${recordedCurrency}`
      : "";
    enqueueSnackbar(`Offline payment recorded.${amountLabel}`, { variant: "success" });
    await Promise.all([loadDetail(), loadList()]);
  };

  const handleOfflineCorrectionSaved = async () => {
    await Promise.all([loadDetail(), loadList()]);
    enqueueSnackbar("Erroneous payment entry corrected. No money was returned.", { variant: "success" });
  };

  const handleOfflineCorrectionRefreshError = () => enqueueSnackbar(
    "Correction was saved, but Client 360 could not refresh. Use Refresh now before trying again.",
    { variant: "warning" },
  );

  const handleListQuickNote = async (note) => {
    if (!listQuickNoteTarget?.client?.id || !String(note || "").trim()) return;
    setListQuickNoteSaving(true);
    try {
      await createManagerClient360Note(listQuickNoteTarget.client.id, { note: String(note).trim() });
      enqueueSnackbar("Client note added.", { variant: "success" });
      setListQuickNoteTarget(null);
      await Promise.all([loadList(), clientId === String(listQuickNoteTarget.client.id) ? loadDetail() : Promise.resolve()]);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to add note.", { variant: "error" });
    } finally {
      setListQuickNoteSaving(false);
    }
  };

  const prepareFollowUp = useCallback((row) => {
    if (!row.can_follow_up || String(row.client_id) !== String(clientId) ||
      !profile.email || row.recipient?.trim().toLowerCase() !== profile.email.trim().toLowerCase()) {
      enqueueSnackbar("Follow-up unavailable for this client.", { variant: "warning" });
      return;
    }
    setDetailEmailDraft({ subject: row.subject ? "Re: " + row.subject : "", body: "" });
    setDetailQuickEmailOpen(true);
  }, [clientId, enqueueSnackbar, profile.email]);

  useEffect(() => {
    if (!canViewEmails || !followUpId || !profile.id || String(profile.id) !== String(clientId)) return;
    const controller = new AbortController();
    api.get(emailPath(followUpId), { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) prepareFollowUp(data);
    }).catch(() => {
      if (!controller.signal.aborted) enqueueSnackbar("Follow-up unavailable.", { variant: "warning" });
    }).finally(() => {
      if (!controller.signal.aborted) navigate(location.pathname, { replace: true });
    });
    return () => controller.abort();
  }, [canViewEmails, followUpId, profile.id, clientId, prepareFollowUp, enqueueSnackbar, navigate, location.pathname]);

  const openNotesComposer = (mode = "note", draft = null) => {
    if (mode === "email") {
      const defaultCustomTemplate = emailTemplates.find((row) => row?.is_active && row?.is_default) || null;
      const baseDraft = draft || (defaultCustomTemplate
        ? {
            template_key: `custom:${defaultCustomTemplate.id}`,
            subject: defaultCustomTemplate.subject || "",
            body: defaultCustomTemplate.body || "",
          }
        : {});
      setDetailEmailDraft(baseDraft);
      setDetailQuickEmailOpen(true);
      return;
    }
    if (mode === "session") {
      setDetailQuickSessionOpen(true);
      return;
    }
    setDetailQuickNoteOpen(true);
  };

  const builtInEmailTemplateOptions = useMemo(() => {
    const clientName = getClientDisplayName(profile) || "there";
    const companyName = profile?.company_name || detail?.company_name || "Schedulaa team";
    const nextBookingLabel = formatShortDate(summary.next_appointment, timezone);
    const pendingRequestTitles = pendingDocumentRequests
      .map((row) => row?.title || getClientDocumentCategoryLabel(row?.requested_category))
      .filter(Boolean);
    const pendingRequestText = pendingRequestTitles.length
      ? pendingRequestTitles.slice(0, 3).join(", ")
      : "the requested document";
    const openInvoiceCount = Number(summary.open_invoice_count || 0);
    const unpaidBalance = formatOutstandingBalance(summary, companyCurrency);
    const estimateCount = Number(detail?.finance?.estimates?.length || 0);
    const estimateTitle = detail?.finance?.estimates?.[0]?.title || detail?.finance?.estimates?.[0]?.estimate_number || "the estimate";

    const byKey = {
      google_review_request: {
        subject: reviewRequestTemplate?.subject || `${clientName} review request`,
        body: normalizeReviewEmailDraftBody(
          reviewRequestTemplate?.body ||
            `Hi ${detail?.client?.first_name || clientName},\n\n` +
            `Thank you for your recent visit. If you have a moment, we would appreciate a Google review about your experience with ${companyName}.\n\n` +
            `Thank you,\n${companyName}\n\n` +
            `${reviewRequestTemplate?.cta_text || "Leave a Google review"}:\n${reviewRequestTemplate?.review_url || ""}`,
          reviewRequestTemplate?.review_url || "",
          reviewRequestTemplate?.cta_text || "Leave a Google review"
        ),
      },
      payment_reminder: {
        subject: `${clientName} payment reminder`,
        body:
          `Hi ${clientName},\n\nThis is a friendly reminder about your outstanding balance of ${unpaidBalance}. ` +
          `If you need us to resend your payment details or help you complete payment, reply to this email and ${companyName} will help.\n\nBest,\n${companyName}`,
      },
      document_reminder: {
        subject: `${clientName} document reminder`,
        body:
          `Hi ${clientName},\n\nThis is a reminder to upload ${pendingRequestText}. ` +
          `If you need a fresh secure upload link or have any questions, reply to this email and ${companyName} will help.\n\nBest,\n${companyName}`,
      },
      appointment_follow_up: {
        subject: `${clientName} appointment follow-up`,
        body:
          `Hi ${clientName},\n\nThank you for your recent appointment. We wanted to check in and see how you are doing after your visit. ` +
          `If you have any questions before ${nextBookingLabel}, reply to this email and ${companyName} will help.\n\nBest,\n${companyName}`,
      },
      post_service_instructions: {
        subject: `${clientName} post-service instructions`,
        body:
          `Hi ${clientName},\n\nHere are your post-service follow-up instructions. ` +
          `Please review the attached document if one was included, and reply if you have any questions.\n\nBest,\n${companyName}`,
      },
      estimate_follow_up: {
        subject: `${clientName} estimate follow-up`,
        body:
          `Hi ${clientName},\n\nWe are following up on ${estimateTitle}. ` +
          `${estimateCount > 1 ? "You still have estimate details available for review. " : ""}` +
          `If you would like us to walk through the estimate or next steps, reply to this email and ${companyName} will help.\n\nBest,\n${companyName}`,
      },
      invoice_follow_up: {
        subject: `${clientName} invoice follow-up`,
        body:
          `Hi ${clientName},\n\nWe are following up on your invoice${openInvoiceCount > 1 ? "s" : ""}. ` +
          `Current outstanding balance: ${unpaidBalance}. If you need us to resend the invoice or payment link, reply to this email and ${companyName} will help.\n\nBest,\n${companyName}`,
      },
      rebooking_reminder: {
        subject: `${clientName} rebooking follow-up`,
        body:
          `Hi ${clientName},\n\nThank you for your recent visit. If you would like to schedule your next appointment, we can help you find a time that works for you. ` +
          `Reply to this email if you would like help rebooking.\n\nBest,\n${companyName}`,
      },
      general_follow_up: {
        subject: `${clientName} follow-up`,
        body:
          `Hi ${clientName},\n\nThis is a quick follow-up from ${companyName}. ` +
          `If you need anything related to your booking, documents, or billing, reply to this email and we will help.\n\nBest,\n${companyName}`,
      },
    };

    return CLIENT_EMAIL_TEMPLATE_DEFS.map((template) => ({
      key: template.key,
      label: template.label,
      name: template.label,
      subject: byKey[template.key]?.subject || `${clientName} follow-up`,
      body: byKey[template.key]?.body || `Hi ${clientName},\n\nBest,\n${companyName}`,
      category: template.key,
      is_custom: false,
      is_default: false,
    }));
  }, [
    detail?.company_name,
    detail?.finance?.estimates,
    pendingDocumentRequests,
    profile,
    reviewRequestTemplate,
    summary,
    timezone,
  ]);

  const customEmailTemplateOptions = useMemo(
    () =>
      emailTemplates
        .filter((row) => row?.is_active)
        .map((row) => ({
          key: `custom:${row.id}`,
          label: `${row.name}${row.is_default ? " (Default)" : ""}`,
          name: row.name,
          subject: row.subject || "",
          body: row.body || "",
          category: row.category || "custom",
          is_custom: true,
          is_default: Boolean(row.is_default),
          template_id: row.id,
        })),
    [emailTemplates]
  );

  const emailTemplateOptions = useMemo(
    () => [...builtInEmailTemplateOptions, ...customEmailTemplateOptions],
    [builtInEmailTemplateOptions, customEmailTemplateOptions]
  );

  const buildEmailTemplate = useCallback((templateKey) => {
    const template = emailTemplateOptions.find((row) => row.key === templateKey);
    if (!template) return null;
    return {
      template_key: template.key,
      subject: template.subject,
      body: template.body,
    };
  }, [emailTemplateOptions]);

  const selectedEmailTemplate = useMemo(
    () => emailTemplateOptions.find((row) => row.key === detailEmailDraft?.template_key) || null,
    [detailEmailDraft?.template_key, emailTemplateOptions]
  );

  const explainActionState = useCallback((entry, fallback = "Action not ready yet.") => {
    const reason = entry?.reason || fallback;
    const nextStep = entry?.next_step ? ` ${entry.next_step}` : "";
    enqueueSnackbar(`${reason}${nextStep}`, {
      variant: entry?.state === "blocked" ? "warning" : "info",
    });
  }, [enqueueSnackbar]);

  const openCreateEstimateAction = useCallback((entry = actionReadiness.create_estimate) => {
    if (!profile?.id) return;
    if (entry?.state === "blocked") {
      explainActionState(entry, "Estimate workflow is not ready yet.");
      return;
    }
    const params = new URLSearchParams({ clientId: String(profile.id), action: "create" });
    if (entry?.quote_request_id) params.set("quoteRequestId", String(entry.quote_request_id));
    navigate(`/manager/finance-estimates?${params.toString()}`);
  }, [actionReadiness.create_estimate, explainActionState, navigate, profile?.id]);

  const openGoogleReviewRequestAction = useCallback(async (entry = actionReadiness.request_google_review) => {
    if (!profile?.id) return;
    if (entry?.state === "blocked") {
      explainActionState(entry, "Google review request is not ready yet.");
      return;
    }
    try {
      const payload = await getManagerClient360ReviewRequestDraft(profile.id);
      if (!payload?.status?.ready) {
        enqueueSnackbar(payload?.status?.reason || "Google review request is not ready yet.", { variant: "warning" });
        return;
      }
      const reviewUrl = payload?.draft?.review_url || "";
      const ctaText = payload?.draft?.cta_text || "Leave a Google review";
      const draft = {
        template_key: payload?.draft?.template_key || "google_review_request",
        subject: payload?.draft?.subject || "",
        body: normalizeReviewEmailDraftBody(payload?.draft?.body || "", reviewUrl, ctaText),
      };
      setReviewRequestTemplate({
        key: "google_review_request",
        label: "Google review request",
        name: "Google review request",
        subject: draft.subject,
        body: draft.body,
        category: "google_review_request",
        is_custom: false,
        is_default: false,
        review_url: reviewUrl || null,
        cta_text: ctaText,
      });
      openNotesComposer("email", draft);
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || "Unable to prepare the Google review request.", { variant: "error" });
    }
  }, [actionReadiness.request_google_review, enqueueSnackbar, explainActionState, openNotesComposer, profile?.id]);

  const openCreateInvoiceAction = useCallback((entry = actionReadiness.create_invoice) => {
    if (!profile?.id) return;
    if (entry?.state === "blocked") {
      explainActionState(entry, "Invoice workflow is not ready yet.");
      return;
    }
    const params = new URLSearchParams({ clientId: String(profile.id) });
    if (entry?.appointment_id) params.set("appointmentId", String(entry.appointment_id));
    if (entry?.estimate_id) params.set("estimateId", String(entry.estimate_id));
    if (entry?.state === "recommended") params.set("action", "create");
    navigate(`/manager/finance-invoices?${params.toString()}`);
  }, [actionReadiness.create_invoice, explainActionState, navigate, profile?.id]);

  const openCollectPaymentAction = useCallback((entry = actionReadiness.collect_payment) => {
    if (!profile?.id) return;
    if (!entry?.appointment_id || entry?.state === "blocked") {
      explainActionState(entry, "No booking is ready for payment collection yet.");
      return;
    }
    const booking = bookingById.get(String(entry.appointment_id));
    if (booking) {
      openCollectDialogForBooking(booking);
      return;
    }
    navigate(`/manager/booking-checkout?${bookingActionParams(entry.appointment_id, { clientId: profile.id })}`);
  }, [actionReadiness.collect_payment, bookingById, explainActionState, navigate, openCollectDialogForBooking, profile?.id]);

  const openMarkPaidOfflineAction = useCallback((entry = actionReadiness.mark_paid_offline) => {
    if (!entry?.appointment_id || entry?.state === "blocked") {
      explainActionState(entry, "No booking is ready for an offline payment entry.");
      return;
    }
    const booking = bookingById.get(String(entry.appointment_id));
    if (booking) {
      setOfflineBooking(booking);
      return;
    }
    navigate(`/manager/booking-checkout?${bookingActionParams(entry.appointment_id, { clientId: profile.id })}`);
  }, [actionReadiness.mark_paid_offline, bookingById, explainActionState, navigate, profile?.id]);

  const handleSmartPaymentLink = useCallback((entry = actionReadiness.send_payment_link) => {
    if (!profile?.id) return;
    if (entry?.invoice_id) {
      navigate(`/manager/finance-invoices?clientId=${profile.id}&invoiceId=${entry.invoice_id}&action=send-email`);
      return;
    }
    if (entry?.state === "ready" && entry?.payment_url) {
      window.open(entry.payment_url, "_blank", "noopener,noreferrer");
      return;
    }
    if (entry?.estimate_id) {
      explainActionState(entry, "Open the estimate and continue it into invoicing first.");
      navigate(`/manager/finance-estimates?clientId=${profile.id}&estimateId=${entry.estimate_id}`);
      return;
    }
    if (entry?.appointment_id) {
      explainActionState(entry, "Open the invoice workflow or booking checkout for this appointment.");
      navigate(`/manager/finance-invoices?clientId=${profile.id}&appointmentId=${entry.appointment_id}&action=create`);
      return;
    }
    explainActionState(entry, "There is no payment link ready yet.");
  }, [actionReadiness.send_payment_link, explainActionState, navigate, profile?.id]);

  const openFollowUpAction = useCallback((entry = actionReadiness.send_follow_up) => {
    if (entry?.state === "blocked") {
      explainActionState(entry, "Follow-up email is not ready yet.");
      return;
    }
    const templateKey = hasOutstandingBalance(summary)
      ? "payment_reminder"
      : summary.next_appointment
        ? "appointment_follow_up"
        : "rebooking_reminder";
    openNotesComposer("email", buildEmailTemplate(templateKey));
  }, [
    actionReadiness.send_follow_up,
    buildEmailTemplate,
    explainActionState,
    summary.unpaid_balance,
    summary.unpaid_balance_by_currency,
    summary.next_appointment,
  ]);

  const billingReadinessItems = useMemo(() => {
    const items = [
      {
        key: "send_payment_link",
        title: "Payment link",
        entry: actionReadiness.send_payment_link,
        primaryAction: (
          <Button size="small" variant="contained" onClick={() => handleSmartPaymentLink()}>
            {actionReadiness.send_payment_link?.payment_url ? "Open link" : "Review"}
          </Button>
        ),
        secondaryAction: actionReadiness.send_payment_link?.payment_url ? (
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopyOutlinedIcon fontSize="small" />}
            onClick={() => copyText(actionReadiness.send_payment_link?.payment_url, enqueueSnackbar, "Payment link copied.")}
          >
            Copy
          </Button>
        ) : null,
      },
      {
        key: "create_invoice",
        title: "Invoice readiness",
        entry: actionReadiness.create_invoice,
        primaryAction: (
          <Button size="small" variant="contained" onClick={() => openCreateInvoiceAction()}>
            Create invoice
          </Button>
        ),
      },
      {
        key: "collect_payment",
        title: "Checkout readiness",
        entry: actionReadiness.collect_payment,
        primaryAction: (
          <Button size="small" variant="contained" onClick={() => openCollectPaymentAction()}>
            Open checkout
          </Button>
        ),
        secondaryAction: (
          <Button size="small" variant="outlined" onClick={() => openMarkPaidOfflineAction()}>
            Offline paid
          </Button>
        ),
      },
    ];
    const priority = { blocked: 0, recommended: 1, ready: 2, done_recently: 3 };
    return items.sort((a, b) => (priority[a.entry?.state] ?? 4) - (priority[b.entry?.state] ?? 4));
  }, [actionReadiness.collect_payment, actionReadiness.create_invoice, actionReadiness.send_payment_link, enqueueSnackbar, handleSmartPaymentLink, openCollectPaymentAction, openCreateInvoiceAction, openMarkPaidOfflineAction]);

  const billingReadinessSummary = useMemo(() => {
    const counts = billingReadinessItems.reduce((acc, item) => {
      const key = String(item.entry?.state || "blocked");
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
    if ((counts.ready || 0) === billingReadinessItems.length) {
      return "Billing ready";
    }
    const parts = [];
    if (counts.recommended) parts.push(`${counts.recommended} recommended`);
    if (counts.ready) parts.push(`${counts.ready} ready`);
    if (counts.blocked) parts.push(`${counts.blocked} blocked`);
    if (counts.done_recently) parts.push(`${counts.done_recently} done recently`);
    return parts.join(" · ");
  }, [billingReadinessItems]);

  const handleOpenMoreActions = useCallback((event) => {
    setMoreActionsAnchor(event.currentTarget);
  }, []);

  const handleCloseMoreActions = useCallback(() => {
    setMoreActionsAnchor(null);
  }, []);

  const runMoreAction = useCallback((callback) => {
    handleCloseMoreActions();
    callback?.();
  }, [handleCloseMoreActions]);

  const requestCardUpdate = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const payload = await sendManagerClient360CardUpdateRequest(profile.id);
      const feedback = emailFeedback(payload?.email, "Secure card update email");
      enqueueSnackbar(feedback.message, { variant: feedback.variant });
      await loadDetail();
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error || err?.message || "Unable to send the secure card update request.",
        { variant: "error" }
      );
    }
  }, [enqueueSnackbar, loadDetail, profile?.id]);

  if (clientId) {
    return (
      <ManagementFrame
        title="Client 360"
        subtitle="Client bookings, billing, notes, work orders, and analytics in one compact manager workspace."
        fullWidth
        contentVariant={false}
      >
        <Stack spacing={2.5}>
          {detailLoading ? <CircularProgress /> : null}
          {detailError ? <Alert severity="error">{detailError}</Alert> : null}
          {detail ? (
            <>
              <SectionAccordion
                title="Overview"
                description="Profile, status, and client summary."
                icon={<TimelineOutlinedIcon color="primary" />}
                expanded={detailSections.overview}
                onChange={toggleSection("overview")}
                actions={
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button size="small" startIcon={<RefreshOutlinedIcon fontSize="small" />} onClick={() => Promise.all([loadDetail(), loadList()])}>
                      Refresh
                    </Button>
                    <Button size="small" startIcon={<EditOutlinedIcon fontSize="small" />} onClick={() => setEditingClient(true)}>
                      Edit
                    </Button>
                    {profile.status === "archived" || profile.archived_at ? (
                      <Button size="small" color="success" startIcon={<RestoreFromTrashOutlinedIcon fontSize="small" />} onClick={() => setRestoreOpen(true)}>
                        Restore
                      </Button>
                    ) : (
                      <Button size="small" color="warning" startIcon={<ArchiveOutlinedIcon fontSize="small" />} onClick={() => setArchiveOpen(true)}>
                        Archive
                      </Button>
                    )}
                    {bookingAccess.blocked ? (
                      <Button size="small" color="success" startIcon={<LinkOffOutlinedIcon fontSize="small" />} onClick={() => setBookingUnblockOpen(true)}>
                        Allow bookings
                      </Button>
                    ) : (
                      <Button size="small" color="warning" startIcon={<LinkOffOutlinedIcon fontSize="small" />} onClick={() => setBookingBlockOpen(true)}>
                        Block new bookings
                      </Button>
                    )}
                    <Button size="small" component={RouterLink} to="/manager/finance-clients">
                      Open finance
                    </Button>
                  </Stack>
                }
              >
                <Stack spacing={2.5}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} lg={5}>
                      <SectionCard title={getClientDisplayName(profile)} description="Client identity, important state, and saved-card details.">
                        <Stack spacing={1.5}>
                          <Typography variant="body2">{profile.email || "No email"}{profile.phone ? ` • ${profile.phone}` : ""}</Typography>
                          {clientAlerts.length ? (
                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                              {clientAlerts.map((alert) => (
                                <Chip
                                  key={alert.key}
                                  label={alert.label}
                                  color={alert.tone}
                                  variant="outlined"
                                  sx={readableChipSx(alert.tone)}
                                  title={alert.helper}
                                />
                              ))}
                            </Stack>
                          ) : null}
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            <Chip size="small" label={profile.status === "archived" || profile.archived_at ? "Archived" : "Active"} variant="outlined" />
                            {bookingAccess.blocked ? <Chip size="small" label="Booking blocked" color="warning" variant="outlined" /> : null}
                            <Chip size="small" label={auth.has_login ? "Portal linked" : "No portal login"} color={auth.has_login ? "success" : "default"} variant="outlined" />
                            <Chip
                              size="small"
                              label={summary.has_card_on_file ? (cardOnFile?.status_label ? `Card on file: ${cardOnFile.status_label}` : "Card on file") : "No card on file"}
                              color={summary.has_card_on_file ? "success" : "default"}
                              variant="outlined"
                            />
                          </Stack>
                          {summary.has_card_on_file ? (
                            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                              <Stack spacing={0.5}>
                                <Typography variant="body2" fontWeight={700}>Card on file status</Typography>
                                <Typography variant="body2">
                                  {cardOnFile?.brand && cardOnFile?.last4
                                    ? `${cardOnFile.brand} •••• ${cardOnFile.last4} — ${cardOnFile.status_label || "Saved"}`
                                    : cardOnFile?.status_label || "Saved"}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {cardOnFile?.exp_month && cardOnFile?.exp_year
                                    ? `Expires ${cardOnFile.exp_month}/${cardOnFile.exp_year}`
                                    : "No live expiry details available."}
                                  {cardOnFile?.verified_at ? ` • Verified ${formatDateTime(cardOnFile.verified_at, timezone)}` : ""}
                                  {cardOnFile?.consent_accepted_at ? ` • Consent recorded ${formatDateTime(cardOnFile.consent_accepted_at, timezone)}` : ""}
                                </Typography>
                                <Box sx={{ pt: 0.5 }}>
                                  <Button size="small" variant="outlined" onClick={requestCardUpdate} disabled={!profile?.email}>
                                    Request card update
                                  </Button>
                                </Box>
                              </Stack>
                            </Paper>
                          ) : (
                            <Button size="small" variant="outlined" onClick={requestCardUpdate} disabled={!profile?.email}>
                              Send secure card update link
                            </Button>
                          )}
                          <Typography variant="body2" color="text.secondary">Auth email</Typography>
                          <Typography variant="body2">{auth.auth_email || "No linked auth email"}</Typography>
                          {auth.membership_id ? (
                            <>
                              <Typography variant="body2" color="text.secondary">Membership</Typography>
                              <Typography variant="body2">#{auth.membership_id}</Typography>
                            </>
                          ) : null}
                          {profile.notes ? (
                            <>
                              <Typography variant="body2" color="text.secondary">Client profile notes</Typography>
                              <ExpandableText text={profile.notes} />
                            </>
                          ) : null}
                        </Stack>
                      </SectionCard>
                    </Grid>
                    <Grid item xs={12} lg={7}>
                      <Stack spacing={2}>
                        <Grid container spacing={1.5}>
                          <Grid item xs={12} sm={6}>
                            <FinanceMetricCard
                              label="Next appointment"
                              value={summary.next_appointment ? formatDateTime(summary.next_appointment, timezone) : "Not booked"}
                              helper={summary.next_appointment ? "Scheduled client visit." : "No upcoming booking on file."}
                              accent="primary"
                            />
                          </Grid>
                          <Grid item xs={12} sm={6}>
                            <FinanceMetricCard
                              label="Total visits"
                              value={String(summary.appointments ?? 0)}
                              helper={`${summary.upcoming_appointments ?? 0} upcoming appointment${Number(summary.upcoming_appointments || 0) === 1 ? "" : "s"}`}
                              accent="success"
                            />
                          </Grid>
                          <Grid item xs={12} sm={6}>
                            <FinanceMetricCard
                              label="Outstanding balance"
                              value={formatOutstandingBalance(summary, companyCurrency)}
                              helper={`${summary.open_invoice_count ?? 0} open invoice${Number(summary.open_invoice_count || 0) === 1 ? "" : "s"}`}
                              accent="warning"
                            />
                          </Grid>
                          <Grid item xs={12} sm={6}>
                            <FinanceMetricCard
                              label="Open work orders"
                              value={String(summary.open_work_order_count ?? 0)}
                              helper={summary.open_work_order_count ? "Assigned work still in progress." : "No active work orders."}
                              accent="info"
                            />
                          </Grid>
                        </Grid>
                        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            {secondaryOverviewChips.map((chip) => (
                              <Chip key={chip.key} size="small" label={chip.label} variant="outlined" sx={readableChipSx(chip.tone)} />
                            ))}
                          </Stack>
                        </Paper>
                      </Stack>
                    </Grid>
                  </Grid>
                </Stack>
              </SectionAccordion>

              <SectionAccordion
                title="Quick Actions"
                description="Jump into booking, billing, notes, and work-order flows for this client."
                icon={<WorkOutlineOutlinedIcon color="primary" />}
                expanded={detailSections.quickActions}
                onChange={toggleSection("quickActions")}
              >
                <SectionCard title="Manager actions" description="Use the client booking flow for booking on the client's behalf, and keep broader manager booking tools one click away.">
                  <Stack spacing={1.5}>
                    <Stack direction={{ xs: "column", lg: "row" }} spacing={1.25} flexWrap="wrap" useFlexGap>
                      <Button variant="contained" component={RouterLink} to={`/manager/advanced-management?panel=client-bookings&clientId=${profile.id}`} disabled={bookingAccess.blocked}>
                        Book service for client
                      </Button>
                      <Button
                        variant={actionReadiness.collect_payment?.state === "recommended" ? "contained" : "outlined"}
                        color={actionReadiness.collect_payment?.state === "recommended" ? "warning" : "primary"}
                        onClick={() => openCollectPaymentAction()}
                      >
                        Collect payment
                      </Button>
                      <Button
                        variant={actionReadiness.create_invoice?.state === "recommended" ? "contained" : "outlined"}
                        color={actionReadiness.create_invoice?.state === "recommended" ? "warning" : "primary"}
                        onClick={() => openCreateInvoiceAction()}
                      >
                        Create invoice
                      </Button>
                      <Button
                        id="client-360-more-actions"
                        aria-haspopup="menu"
                        aria-expanded={Boolean(moreActionsAnchor)}
                        aria-controls={moreActionsAnchor ? "client-360-more-actions-menu" : undefined}
                        variant="outlined"
                        endIcon={<MoreHorizOutlinedIcon fontSize="small" />}
                        onClick={handleOpenMoreActions}
                      >
                        More actions
                      </Button>
                    </Stack>
                    <CompactSubsection
                      title="Billing readiness"
                      summary={billingReadinessSummary}
                      expanded={billingReadinessExpanded}
                      onChange={() => setBillingReadinessExpanded((current) => !current)}
                    >
                      <Grid container spacing={1.5} sx={{ pt: 0.5 }}>
                        {billingReadinessItems.map((item) => (
                          <Grid item xs={12} md={6} xl={4} key={item.key}>
                            <ReadinessCard
                              title={item.title}
                              entry={item.entry}
                              primaryAction={item.primaryAction}
                              secondaryAction={item.secondaryAction}
                            />
                          </Grid>
                        ))}
                      </Grid>
                    </CompactSubsection>
                  </Stack>
                </SectionCard>
                <Menu
                  id="client-360-more-actions-menu"
                  anchorEl={moreActionsAnchor}
                  open={Boolean(moreActionsAnchor)}
                  onClose={handleCloseMoreActions}
                  MenuListProps={{ "aria-labelledby": "client-360-more-actions" }}
                >
                  <MenuItem onClick={() => runMoreAction(() => openCreateEstimateAction())}>Create estimate</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => navigate(`/manager/finance-work-orders?clientId=${profile.id}&action=create`))}>Create work order</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => navigate(`/manager/advanced-management?panel=manager-bookings&clientId=${profile.id}`))}>Open manager bookings</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openCollectPaymentAction())}>Open checkout</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openMarkPaidOfflineAction())}>Record offline payment</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => handleSmartPaymentLink())}>Send invoice</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openNotesComposer("email"))} disabled={!String(profile.email || "").trim()}>Send email</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openFollowUpAction())}>Send follow-up</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openNotesComposer("email", buildEmailTemplate("payment_reminder")))}>Send payment reminder</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openNotesComposer("email", buildEmailTemplate("document_reminder")))} disabled={!pendingDocumentRequests.length}>Send document reminder</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openGoogleReviewRequestAction())} disabled={actionReadiness.request_google_review?.state === "blocked"}>Request Google review</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openNotesComposer("note"))}>Add note</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => openNotesComposer("session"))}>Add session note</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => handleGoToPhotos())}>Client photos</MenuItem>
                  <MenuItem onClick={() => runMoreAction(() => navigate("/manager/finance-clients"))}>Open Finance</MenuItem>
                </Menu>
              </SectionAccordion>

              <SectionAccordion
                title="Bookings & Checkout"
                description="Compact client-only booking agenda with payment and completion actions."
                icon={<CalendarMonthOutlinedIcon color="primary" />}
                expanded={detailSections.bookings}
                onChange={toggleSection("bookings")}
              >
                <Stack spacing={2}>
                  <CompactSubsection
                    title={`Upcoming bookings · ${detail?.bookings?.upcoming?.length || 0}`}
                    summary={detail?.bookings?.upcoming?.length ? "Client-only booking rows with checkout actions." : "No upcoming bookings yet."}
                    expanded={upcomingBookingsExpanded}
                    onChange={() => setUpcomingBookingsExpanded((current) => !current)}
                  >
                    <Stack spacing={1.25} sx={{ pt: 0.5 }}>
                      <PagedStackList
                        items={detail?.bookings?.upcoming || []}
                        initialVisible={3}
                        renderItem={(row) => {
                          const paymentMeta = bookingPaymentStateMeta(row);
                          const isPaid = paymentMeta.label === "Paid";
                          const isCompleted = String(row.status || "").toLowerCase() === "completed";
                          const invoiceHref = `/manager/finance-invoices?clientId=${profile.id}&appointmentId=${row.id}&action=create`;
                          const displayNote = sanitizeBookingDisplayNote(row.notes);
                          return (
                            <Paper key={`upcoming-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                              <Stack spacing={1.25}>
                                <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
                                  <Stack spacing={0.5}>
                                    <Typography fontWeight={700}>{row.service || "Appointment"}</Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      {formatApptWhen(row, timezone)} • {row.provider || "No provider"}
                                    </Typography>
                                    {displayNote ? <ExpandableText text={displayNote} /> : null}
                                  </Stack>
                                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    <QuickStatusChip status={row.status} />
                                    {row.payment_status ? <Chip size="small" label={formatStatusLabel(row.payment_status)} variant="outlined" sx={readableChipSx(statusTone(row.payment_status))} /> : null}
                                    <Chip size="small" label={paymentMeta.label} variant="outlined" sx={readableChipSx(paymentMeta.tone)} />
                                  </Stack>
                                </Stack>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                  <Button size="small" variant="outlined" component={RouterLink} to={`/manager/booking-checkout?${bookingActionParams(row.id, { clientId: profile.id })}`}>
                                    Open booking
                                  </Button>
                                  {!isPaid ? (
                                    <Button size="small" variant={isCompleted ? "contained" : "outlined"} color={isCompleted ? "warning" : "primary"} onClick={() => openCollectDialogForBooking(row)}>
                                      Collect payment
                                    </Button>
                                  ) : null}
                                  {!isPaid ? (
                                    <Button size="small" onClick={() => setOfflineBooking(row)}>
                                      Record offline payment
                                    </Button>
                                  ) : null}
                                  {isCompleted && !isPaid ? (
                                    <Button size="small" variant="outlined" component={RouterLink} to={invoiceHref}>
                                      Create invoice
                                    </Button>
                                  ) : null}
                                  {!isCompleted ? (
                                    <Button size="small" onClick={() => handleMarkBookingComplete(row.id)}>
                                      Mark complete
                                    </Button>
                                  ) : null}
                                </Stack>
                                <OfflinePaymentHistory
                                  booking={row}
                                  onCorrected={handleOfflineCorrectionSaved}
                                  onRefreshError={handleOfflineCorrectionRefreshError}
                                />
                              </Stack>
                            </Paper>
                          );
                        }}
                      />
                      {!detail?.bookings?.upcoming?.length ? (
                        <EmptyStateCard
                          title="No upcoming bookings yet"
                          description="Start a new appointment for this client or open the client-scoped checkout view."
                          primaryAction={(
                            <Button variant="contained" size="small" component={RouterLink} to={`/manager/advanced-management?panel=client-bookings&clientId=${profile.id}`} disabled={bookingAccess.blocked}>
                              Book service for client
                            </Button>
                          )}
                          secondaryAction={(
                            <Button variant="outlined" size="small" component={RouterLink} to={`/manager/booking-checkout?clientId=${profile.id}`}>
                              Open checkout
                            </Button>
                          )}
                        />
                      ) : null}
                    </Stack>
                  </CompactSubsection>
                  <CompactSubsection
                    title={`Recent bookings · ${detail?.bookings?.past?.length || 0}`}
                    summary="Past appointment history with compact actions."
                    expanded={recentBookingsExpanded}
                    onChange={() => setRecentBookingsExpanded((current) => !current)}
                  >
                    <Stack spacing={1.25} sx={{ pt: 0.5 }}>
                      <PagedStackList
                        items={(detail?.bookings?.past || []).slice(0, 12)}
                        initialVisible={3}
                        renderItem={(row) => {
                          const paymentMeta = bookingPaymentStateMeta(row);
                          const isPaid = paymentMeta.label === "Paid";
                          const isCompleted = String(row.status || "").toLowerCase() === "completed";
                          const invoiceHref = `/manager/finance-invoices?clientId=${profile.id}&appointmentId=${row.id}&action=create`;
                          const displayNote = sanitizeBookingDisplayNote(row.notes);
                          return (
                            <Paper key={`past-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                              <Stack spacing={1.25}>
                                <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
                                  <Stack spacing={0.5}>
                                    <Typography fontWeight={700}>{row.service || "Appointment"}</Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      {formatApptWhen(row, timezone)} • {row.provider || "No provider"}
                                    </Typography>
                                    {displayNote ? <ExpandableText text={displayNote} /> : null}
                                  </Stack>
                                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    <QuickStatusChip status={row.status} />
                                    {row.payment_status ? <Chip size="small" label={formatStatusLabel(row.payment_status)} variant="outlined" sx={readableChipSx(statusTone(row.payment_status))} /> : null}
                                    <Chip size="small" label={paymentMeta.label} variant="outlined" sx={readableChipSx(paymentMeta.tone)} />
                                  </Stack>
                                </Stack>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                  <Button size="small" variant="outlined" component={RouterLink} to={`/manager/booking-checkout?${bookingActionParams(row.id, { clientId: profile.id })}`}>
                                    Open booking
                                  </Button>
                                  {!isPaid ? (
                                    <Button size="small" variant={isCompleted ? "contained" : "outlined"} color={isCompleted ? "warning" : "primary"} onClick={() => openCollectDialogForBooking(row)}>
                                      Collect payment
                                    </Button>
                                  ) : null}
                                  {!isPaid ? (
                                    <Button size="small" onClick={() => setOfflineBooking(row)}>
                                      Record offline payment
                                    </Button>
                                  ) : null}
                                  {isCompleted && !isPaid ? (
                                    <Button size="small" variant="outlined" component={RouterLink} to={invoiceHref}>
                                      Create invoice
                                    </Button>
                                  ) : null}
                                  {!isCompleted ? (
                                    <Button size="small" onClick={() => handleMarkBookingComplete(row.id)}>
                                      Mark complete
                                    </Button>
                                  ) : null}
                                </Stack>
                                <OfflinePaymentHistory
                                  booking={row}
                                  onCorrected={handleOfflineCorrectionSaved}
                                  onRefreshError={handleOfflineCorrectionRefreshError}
                                />
                              </Stack>
                            </Paper>
                          );
                        }}
                      />
                      {!detail?.bookings?.past?.length ? <Typography color="text.secondary">No past bookings for this client.</Typography> : null}
                    </Stack>
                  </CompactSubsection>
                </Stack>
              </SectionAccordion>

              <SectionAccordion
                title="Finance & Work Orders"
                description="Quotes, estimates, invoices, payment links, and work-order actions."
                icon={<ReceiptLongOutlinedIcon color="primary" />}
                expanded={detailSections.finance}
                onChange={toggleSection("finance")}
              >
                <Stack spacing={2}>
                  <SectionCard title="Finance records" description="Recent quote requests, estimates, and invoices.">
                    <Stack spacing={1.25}>
                      <PagedStackList
                        items={financeRows.slice(0, 16)}
                        initialVisible={4}
                        renderItem={(row) => {
                          const recordType = inferFinanceRecordType(row);
                          return (
                            <Paper key={`finance-${recordType}-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                              <Stack spacing={1.25}>
                                <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
                                  <Stack spacing={0.5}>
                                    <Typography fontWeight={700}>
                                      {row.invoice_number || row.estimate_number || row.title || `Record #${row.id}`}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      {recordType === "quote" ? "Quote request" : recordType === "estimate" ? "Estimate" : "Invoice"}
                                      {row.title ? ` • ${row.title}` : ""}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      {(row.issue_date || row.created_at) ? formatDateTime(row.issue_date || row.created_at, timezone) : "—"}
                                    </Typography>
                                  </Stack>
                                  <Stack alignItems={{ xs: "flex-start", md: "flex-end" }} spacing={0.75}>
                                    <QuickStatusChip status={row.status} />
                                    {"total" in row ? <Typography fontWeight={700}>{formatMoney(row.total || 0, row.currency || CURRENCY)}</Typography> : null}
                                  </Stack>
                                </Stack>
                                <FinanceRecordActions row={row} enqueueSnackbar={enqueueSnackbar} />
                              </Stack>
                            </Paper>
                          );
                        }}
                      />
                      {!financeRows.length ? (
                        <EmptyStateCard
                          title="No finance records yet"
                          description="Create an estimate first or open invoices for this client."
                          primaryAction={(
                            <Button variant="contained" size="small" component={RouterLink} to={`/manager/finance-estimates?clientId=${profile.id}&action=create`}>
                              Create estimate
                            </Button>
                          )}
                          secondaryAction={(
                            <Button variant="outlined" size="small" component={RouterLink} to={`/manager/finance-invoices?clientId=${profile.id}`}>
                              Open invoices
                            </Button>
                          )}
                        />
                      ) : null}
                    </Stack>
                  </SectionCard>
                  <SectionCard title="Work orders" description="Recent work orders and assignment counts.">
                    <Stack spacing={1.25}>
                      <PagedStackList
                        items={(detail?.work_orders || []).slice(0, 12)}
                        initialVisible={4}
                        renderItem={(row) => (
                          <Paper key={`work-order-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                            <Stack spacing={1.25}>
                              <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
                                <Stack spacing={0.5}>
                                  <Typography fontWeight={700}>{row.work_order_number || `WO-${row.id}`}</Typography>
                                  <Typography variant="body2" color="text.secondary">{row.title || "Work order"}</Typography>
                                  <Typography variant="body2" color="text.secondary">
                                    {(row.start_date || row.updated_at) ? formatDateTime(row.start_date || row.updated_at, timezone) : "—"}
                                  </Typography>
                                </Stack>
                                <Stack alignItems={{ xs: "flex-start", md: "flex-end" }} spacing={0.75}>
                                  <QuickStatusChip status={row.status} />
                                  <Chip size="small" label={`${row.assignment_count || 0} assigned`} variant="outlined" sx={readableChipSx("info")} />
                                </Stack>
                              </Stack>
                              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                <Button size="small" variant="outlined" component={RouterLink} to="/manager/finance-work-orders">
                                  Open
                                </Button>
                              </Stack>
                            </Stack>
                          </Paper>
                        )}
                      />
                      {!detail?.work_orders?.length ? (
                        <EmptyStateCard
                          title="No work orders yet"
                          description="Create a work order directly for this client or start from an estimate."
                          primaryAction={(
                            <Button variant="contained" size="small" component={RouterLink} to={`/manager/finance-work-orders?clientId=${profile.id}&action=create`}>
                              Create work order
                            </Button>
                          )}
                          secondaryAction={(
                            <Button variant="outlined" size="small" component={RouterLink} to={`/manager/finance-estimates?clientId=${profile.id}&action=create`}>
                              Create estimate first
                            </Button>
                          )}
                        />
                      ) : null}
                    </Stack>
                  </SectionCard>
                </Stack>
              </SectionAccordion>

              {canViewEmails && (
              <SectionAccordion
                title="Communication History"
                description="Review this client’s emails, delivery events and attachments."
                icon={<TimelineOutlinedIcon color="primary" />}
                expanded={detailSections.communication}
                onChange={toggleSection("communication")}
              >
                {detailSections.communication && (
                  <Stack spacing={2}>
                    <SentEmails key={clientId} clientId={clientId} onFollowUp={prepareFollowUp} />
                    {emailHistoryNotes.length > 0 && (
                      <SectionCard title="Historical email notes" description="Limited records from earlier client activity.">
                        <PagedStackList items={emailHistoryNotes} initialVisible={3}
                          renderItem={(row) => <HistoricalEmail row={row} timezone={timezone} />} />
                      </SectionCard>
                    )}
                  </Stack>
                )}
              </SectionAccordion>
              )}

              <SectionAccordion
                title="Notes & Session Notes"
                description="Internal notes, mirrored client booking notes, and session history."
                icon={<AddCommentOutlinedIcon color="primary" />}
                expanded={detailSections.notes}
                onChange={toggleSection("notes")}
              >
                <Stack spacing={2.5}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} md={6} xl={canViewEmails ? 4 : 3}>
                      <NoteSectionCard title="Manager notes" description="Staff-created internal notes." accent="rgba(37,99,235,0.28)">
                        <PagedStackList
                          items={managerNotes}
                          initialVisible={3}
                          renderItem={(row) => (
                            <Paper key={`note-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                              <ExpandableText text={row.note} />
                              <Typography variant="caption" color="text.secondary">
                                {row.staff_name || "System"} • {formatDateTime(row.created_at, timezone)}
                              </Typography>
                            </Paper>
                          )}
                          empty={(
                            <Paper variant="outlined" sx={{ p: 2, borderRadius: 1.5 }}>
                              <Stack spacing={1}>
                                <Typography fontWeight={700}>No manager notes yet</Typography>
                                <Typography variant="body2" color="text.secondary">
                                  Add the first internal note for this client.
                                </Typography>
                                <Stack direction="row">
                                  <Button variant="contained" size="small" onClick={() => setDetailQuickNoteOpen(true)}>
                                    Add first note
                                  </Button>
                                </Stack>
                              </Stack>
                            </Paper>
                          )}
                        />
                      </NoteSectionCard>
                    </Grid>
                    {!canViewEmails && (
                      <Grid item xs={12} md={6} xl={3}>
                        <NoteSectionCard title="Email history" description="Historical email activity." accent="rgba(124,58,237,0.28)">
                          <PagedStackList items={emailHistoryNotes} initialVisible={3}
                            renderItem={(row) => <HistoricalEmail row={row} timezone={timezone} />}
                            empty={<Typography color="text.secondary">No client emails recorded.</Typography>} />
                        </NoteSectionCard>
                      </Grid>
                    )}
                    <Grid item xs={12} md={6} xl={canViewEmails ? 4 : 3}>
                      <NoteSectionCard title="Client booking notes" description="Mirrored notes submitted by the client during booking flows." accent="rgba(217,119,6,0.28)">
                        <PagedStackList
                          items={clientBookingNotes}
                          initialVisible={3}
                          renderItem={(row) => (
                            <Paper key={`client-note-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                              <ExpandableText text={row.note} />
                              <Typography variant="caption" color="text.secondary">
                                {row.staff_name || "Client booking"} • {formatDateTime(row.created_at, timezone)}
                              </Typography>
                            </Paper>
                          )}
                          empty={<Typography color="text.secondary">No client-submitted booking notes yet.</Typography>}
                        />
                      </NoteSectionCard>
                    </Grid>
                    <Grid item xs={12} md={6} xl={canViewEmails ? 4 : 3}>
                      <NoteSectionCard title="Session notes" description="Operational session history and follow-up notes." accent="rgba(22,163,74,0.28)">
                        <PagedStackList
                          items={sessionHistory}
                          initialVisible={3}
                          renderItem={(row) => (
                            <Paper key={`session-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                              <Typography fontWeight={700}>{normalizeTextValue(row.summary) || "Session note"}</Typography>
                              {row.outcome ? <ExpandableText text={row.outcome} limit={160} /> : null}
                              {row.follow_up ? <Typography variant="body2" color="text.secondary">Follow-up: {normalizeTextValue(row.follow_up)}</Typography> : null}
                              <Typography variant="caption" color="text.secondary">
                                {row.staff_name || "Staff"} • {formatDateTime(row.created_at, timezone)}
                              </Typography>
                            </Paper>
                          )}
                          empty={<Typography color="text.secondary">No session notes yet.</Typography>}
                        />
                      </NoteSectionCard>
                    </Grid>
                  </Grid>

                  <Grid container spacing={2}>
                    <Grid item xs={12} lg={6}>
                      <SectionCard title="Add internal note" description="Save a manager-facing note to this client profile.">
                        <Stack spacing={1.25}>
                          <TextField
                            multiline
                            minRows={3}
                            fullWidth
                            label="Internal note"
                            value={noteText}
                            onChange={(event) => setNoteText(event.target.value)}
                          />
                          <Stack direction="row" justifyContent="space-between">
                            <Button variant="text" onClick={loadDetail}>Refresh notes</Button>
                            <Button variant="contained" onClick={() => handleCreateNote()} disabled={savingNote || !noteText.trim()}>
                              {savingNote ? "Saving..." : "Add note"}
                            </Button>
                          </Stack>
                        </Stack>
                      </SectionCard>
                    </Grid>
                    <Grid item xs={12} lg={6}>
                      <SectionCard title="Add session note" description="Save session summary, outcome, and follow-up steps.">
                        <Stack spacing={1.25}>
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            {SESSION_NOTE_TEMPLATES.map((template) => (
                              <Chip key={template.key} size="small" label={template.label} onClick={() => applySessionTemplate(template)} variant="outlined" />
                            ))}
                          </Stack>
                          <FormControl fullWidth>
                            <InputLabel>Linked appointment</InputLabel>
                            <Select
                              label="Linked appointment"
                              value={sessionForm.appointment_id}
                              onChange={(event) => setSessionForm((prev) => ({ ...prev, appointment_id: event.target.value }))}
                            >
                              <MenuItem value="">No appointment link</MenuItem>
                              {allBookings.slice(0, 12).map((row) => (
                                <MenuItem key={row.id} value={String(row.id)}>
                                  #{row.id} • {formatApptWhen(row, timezone)}
                                </MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                          <TextField
                            fullWidth
                            label="Summary"
                            value={sessionForm.summary}
                            onChange={(event) => setSessionForm((prev) => ({ ...prev, summary: event.target.value }))}
                          />
                          <TextField
                            multiline
                            minRows={2}
                            fullWidth
                            label="Outcome"
                            value={sessionForm.outcome}
                            onChange={(event) => setSessionForm((prev) => ({ ...prev, outcome: event.target.value }))}
                          />
                          <TextField
                            multiline
                            minRows={2}
                            fullWidth
                            label="Follow-up"
                            value={sessionForm.follow_up}
                            onChange={(event) => setSessionForm((prev) => ({ ...prev, follow_up: event.target.value }))}
                          />
                          <Stack direction="row" justifyContent="space-between">
                            <Button variant="text" onClick={loadDetail}>Refresh session notes</Button>
                            <Button variant="contained" onClick={() => handleCreateSessionNote()} disabled={savingSession}>
                              {savingSession ? "Saving..." : "Add session note"}
                            </Button>
                          </Stack>
                        </Stack>
                      </SectionCard>
                    </Grid>
                  </Grid>
                </Stack>
              </SectionAccordion>

              <SectionAccordion
                title="Client Photos"
                description="Employee field photos and manager-added project photos in one place."
                icon={<PhotoCameraOutlinedIcon color="primary" />}
                expanded={detailSections.photos}
                onChange={toggleSection("photos")}
              >
                <Stack spacing={2}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} lg={7}>
                      <SectionCard title="Upload photos" description="Add manager photos directly to the client record without using the employee shift flow.">
                        <Stack spacing={1.5}>
                          {photosError ? <Alert severity="error">{photosError}</Alert> : null}
                          {photoEntitlement && !photoEntitlement.upload_enabled ? (
                            <Alert
                              severity="warning"
                              action={<Button color="inherit" size="small" component={RouterLink} to="/manager/field-photos">Open Field Photos</Button>}
                            >
                              {photoEntitlement.read_only
                                ? "Field Photos is read-only. Existing private photos remain available, but new uploads are disabled."
                                : "Activate the Field Photos add-on before managers or employees upload client photos."}
                            </Alert>
                          ) : null}
                          <Grid container spacing={2}>
                            <Grid item xs={12} md={5}>
                              <Button
                                component="label"
                                variant="outlined"
                                startIcon={<UploadFileOutlinedIcon />}
                                fullWidth
                                disabled={photoUploading || !photoEntitlement?.upload_enabled}
                                sx={{ justifyContent: "flex-start", py: 1.4 }}
                              >
                                {photoFile ? photoFile.name : "Choose photo"}
                                <input
                                  hidden
                                  type="file"
                                  accept={FIELD_PHOTO_ACCEPT}
                                  onChange={(event) => handleSelectPhoto(event.target.files?.[0] || null)}
                                />
                              </Button>
                            </Grid>
                            <Grid item xs={12} md={7}>
                              <TextField
                                fullWidth
                                label="Photo note (optional)"
                                value={photoNote}
                                onChange={(event) => setPhotoNote(event.target.value)}
                              />
                            </Grid>
                          </Grid>
                          <Stack direction="row" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                            <Typography variant="caption" color="text.secondary">
                              {photoEntitlement?.direct_upload_enabled ? FIELD_PHOTO_HELP : `JPG, PNG, WebP, HEIC, or HEIF. Maximum ${photoEntitlement?.max_image_mb || 10} MB per photo.`}
                            </Typography>
                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                              <Button variant="text" onClick={loadPhotos} disabled={photosLoading || photoUploading}>
                                Refresh photos
                              </Button>
                              <Button variant="contained" onClick={handleUploadPhoto} disabled={!photoFile || photoUploading || !photoEntitlement?.upload_enabled}>
                                {photoUploading ? "Uploading..." : "Upload photo"}
                              </Button>
                            </Stack>
                          </Stack>
                        </Stack>
                      </SectionCard>
                    </Grid>
                    <Grid item xs={12} lg={5}>
                      <SectionCard title="Photo summary" description="Recent client-facing image activity, newest first.">
                        <Stack spacing={1.25}>
                          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                            <Chip size="small" label={`${photoSummary.total || 0} total`} variant="outlined" sx={readableChipSx("default")} />
                            <Chip size="small" label={`${photoSummary.employee_uploaded || 0} employee`} variant="outlined" sx={readableChipSx("info")} />
                            <Chip size="small" label={`${photoSummary.manager_uploaded || 0} manager`} variant="outlined" sx={readableChipSx("primary")} />
                            <Chip size="small" label={`${photoSummary.ready || 0} ready`} variant="outlined" sx={readableChipSx("success")} />
                            {(photoSummary.processing || 0) > 0 ? (
                              <Chip size="small" label={`${photoSummary.processing || 0} processing`} variant="outlined" sx={readableChipSx("warning")} />
                            ) : null}
                          </Stack>
                          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, bgcolor: "background.default" }}>
                            <Stack spacing={0.75}>
                              <Typography variant="subtitle2" fontWeight={700}>
                                Why this is easier
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Employee field photos linked through appointments or work orders appear here automatically.
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Manager uploads stay with the client profile and can be reviewed in the same gallery.
                              </Typography>
                            </Stack>
                          </Paper>
                        </Stack>
                      </SectionCard>
                    </Grid>
                  </Grid>

                  <Box ref={photosSectionRef}>
                    <SectionCard
                      title="Recent photos"
                      description="Open, review, and manage employee field photos plus manager-added client photos."
                    >
                      <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between" sx={{ mb: 1.5 }}>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} flexWrap="wrap" useFlexGap>
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<ContentCopyOutlinedIcon fontSize="small" />}
                            onClick={handleCreateOrCopyPhotoShareLink}
                            disabled={photoShareLoading}
                          >
                            {photoShareLoading ? "Working..." : photoShareLink?.public_url ? "Copy share link" : "Create share link"}
                          </Button>
                          {photoShareLink?.public_url ? (
                            <>
                              <Button
                                size="small"
                                variant="text"
                                startIcon={<MailOutlineOutlinedIcon fontSize="small" />}
                                onClick={handleSendPhotoShareLinkEmail}
                                disabled={photoShareEmailSending}
                              >
                                {photoShareEmailSending ? "Sending..." : "Send to client"}
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<OpenInNewOutlinedIcon fontSize="small" />}
                                onClick={() => window.open(photoShareLink.public_url, "_blank", "noopener,noreferrer")}
                              >
                                Open gallery
                              </Button>
                              <Button
                                size="small"
                                color="warning"
                                variant="text"
                                startIcon={<LinkOffOutlinedIcon fontSize="small" />}
                                onClick={handleRevokePhotoShareLink}
                                disabled={photoShareLoading}
                              >
                                Revoke link
                              </Button>
                            </>
                          ) : null}
                        </Stack>
                      </Stack>
                      {photoShareLink?.public_url ? (
                        <Stack spacing={0.5} sx={{ mb: 1.5 }}>
                          <TextField
                            fullWidth
                            size="small"
                            label="Client photo gallery link"
                            value={photoShareLink.public_url}
                            InputProps={{ readOnly: true }}
                          />
                          <Typography variant="caption" color="text.secondary">
                            This private gallery expires {formatDateTime(photoShareLink.expires_at, timezone)}. Revoke it sooner whenever access is no longer needed.
                          </Typography>
                        </Stack>
                      ) : null}
                      {photosLoading ? (
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 1 }}>
                          <CircularProgress size={18} />
                          <Typography color="text.secondary">Loading client photos...</Typography>
                        </Stack>
                      ) : null}
                      {!photosLoading ? (
                        <PagedStackList
                          items={sortedPhotos}
                          initialVisible={6}
                          renderItem={(row) => (
                            <Paper key={`client-photo-${row.source}-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                              <Stack spacing={1.25}>
                                <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
                                  {(row.source === "manager_client_photo"
                                    ? (row.thumbnail_url || row.direct_file_url || row.download_url)
                                    : photoPreviewUrls[row.id] || row.thumbnail_url || row.download_url) ? (
                                    <Box
                                      component="img"
                                      src={
                                        row.source === "manager_client_photo"
                                          ? (row.thumbnail_url || row.direct_file_url || row.download_url)
                                          : (photoPreviewUrls[row.id] || row.thumbnail_url || row.download_url)
                                      }
                                      alt={row.file_name || "Client photo"}
                                      sx={{
                                        width: { xs: "100%", md: 120 },
                                        height: { xs: 180, md: 120 },
                                        objectFit: "cover",
                                        borderRadius: 1.25,
                                        border: "1px solid",
                                        borderColor: "divider",
                                        bgcolor: "background.default",
                                        flexShrink: 0,
                                      }}
                                    />
                                  ) : (
                                    <Stack
                                      alignItems="center"
                                      justifyContent="center"
                                      sx={{
                                        width: { xs: "100%", md: 120 },
                                        height: { xs: 180, md: 120 },
                                        borderRadius: 1.25,
                                        border: "1px dashed",
                                        borderColor: "divider",
                                        color: "text.secondary",
                                        flexShrink: 0,
                                      }}
                                    >
                                      <PhotoCameraOutlinedIcon />
                                      <Typography variant="caption">No preview</Typography>
                                    </Stack>
                                  )}
                                  <Stack spacing={1} sx={{ minWidth: 0, flex: 1 }}>
                                    <Stack direction={{ xs: "column", lg: "row" }} spacing={1} justifyContent="space-between">
                                      <Stack spacing={0.5}>
                                        <Typography fontWeight={700}>{row.file_name || row.original_filename || "Photo"}</Typography>
                                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                          <Chip
                                            size="small"
                                            label={["manager_client_photo", "manager_field_photo"].includes(row.source) ? "Manager upload" : "Employee field photo"}
                                            variant="outlined"
                                            sx={readableChipSx(["manager_client_photo", "manager_field_photo"].includes(row.source) ? "primary" : "info")}
                                          />
                                          {row.security_status_label ? (
                                            <Chip size="small" label={row.security_status_label} variant="outlined" sx={readableChipSx(statusTone(row.scan_status || row.security_status_label))} />
                                          ) : null}
                                          {row.category ? (
                                            <Chip size="small" label={getClientDocumentCategoryLabel(row.category)} variant="outlined" sx={readableChipSx("default")} />
                                          ) : null}
                                        </Stack>
                                      </Stack>
                                      <Typography variant="body2" color="text.secondary">
                                        {formatDateTime(row.created_at || row.captured_at, timezone)}
                                      </Typography>
                                    </Stack>
                                    <Typography variant="body2" color="text.secondary">
                                      Uploaded by {getClientPhotoUploaderLabel(row)}
                                    </Typography>
                                    {row?.work_order?.work_order_number ? (
                                      <Typography variant="body2" color="text.secondary">
                                        Work order: {[row.work_order.work_order_number, row.work_order.title].filter(Boolean).join(" • ")}
                                      </Typography>
                                    ) : null}
                                    {row.note ? <ExpandableText text={row.note} limit={180} /> : null}
                                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                      <Button
                                        size="small"
                                        variant="outlined"
                                        startIcon={<DownloadOutlinedIcon />}
                                        onClick={() => handleOpenPhoto(row)}
                                      >
                                        Open / download
                                      </Button>
                                      {["manager_client_photo", "manager_field_photo"].includes(row.source) ? (
                                        <Button
                                          size="small"
                                          color="error"
                                          variant="text"
                                          startIcon={<DeleteOutlineOutlinedIcon />}
                                          onClick={() => handleDeletePhoto(row)}
                                          disabled={deletingPhotoId === row.id}
                                        >
                                          {deletingPhotoId === row.id ? "Removing..." : "Remove"}
                                        </Button>
                                      ) : (
                                        <Button
                                          size="small"
                                          variant="text"
                                          component={RouterLink}
                                          to={row?.work_order?.id ? `/manager/field-photos?work_order_id=${row.work_order.id}` : "/manager/field-photos"}
                                        >
                                          Open Field Photos
                                        </Button>
                                      )}
                                    </Stack>
                                  </Stack>
                                </Stack>
                              </Stack>
                            </Paper>
                          )}
                          empty={(
                            <EmptyStateCard
                              title="No photos yet"
                              description="Employee field photos linked to this client will appear here, and managers can add more photos directly."
                              primaryAction={(
                                <Button component="label" variant="contained" size="small" startIcon={<UploadFileOutlinedIcon />} disabled={!photoEntitlement?.upload_enabled}>
                                  Choose photo
                                  <input
                                    hidden
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp,image/heic,image/heif,.heic,.heif"
                                    onChange={(event) => handleSelectPhoto(event.target.files?.[0] || null)}
                                  />
                                </Button>
                              )}
                            />
                          )}
                        />
                      ) : null}
                    </SectionCard>
                  </Box>
                </Stack>
              </SectionAccordion>

              <SectionAccordion
                title="Documents"
                description="Consent forms, treatment plans, invoice support files, and other client documents."
                icon={<FolderOpenOutlinedIcon color="primary" />}
                expanded={detailSections.documents}
                onChange={toggleSection("documents")}
              >
                <Stack spacing={2}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} lg={7}>
                      <SectionCard title="Upload document" description="Keep client files in one place without leaving Client 360.">
                        <Stack spacing={1.5}>
                          {documentsError ? <Alert severity="error">{documentsError}</Alert> : null}
                          <Grid container spacing={2}>
                            <Grid item xs={12} md={4}>
                              <Button
                                component="label"
                                variant="outlined"
                                startIcon={<UploadFileOutlinedIcon />}
                                fullWidth
                                disabled={documentUploading}
                                sx={{ justifyContent: "flex-start", py: 1.4 }}
                              >
                                {documentFile ? documentFile.name : "Choose file"}
                                <input
                                  hidden
                                  type="file"
                                  onChange={(event) => setDocumentFile(event.target.files?.[0] || null)}
                                />
                              </Button>
                            </Grid>
                            <Grid item xs={12} md={3}>
                              <FormControl fullWidth>
                                <InputLabel>Category</InputLabel>
                                <Select
                                  label="Category"
                                  value={documentCategory}
                                  onChange={(event) => setDocumentCategory(event.target.value)}
                                >
                                  {CLIENT_DOCUMENT_CATEGORIES.map(([value, label]) => (
                                    <MenuItem key={value} value={value}>
                                      {label}
                                    </MenuItem>
                                  ))}
                                </Select>
                              </FormControl>
                            </Grid>
                            <Grid item xs={12} md={5}>
                              <TextField
                                fullWidth
                                label="Note (optional)"
                                value={documentNote}
                                onChange={(event) => setDocumentNote(event.target.value)}
                              />
                            </Grid>
                          </Grid>
                          <Stack direction="row" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                            <Typography variant="caption" color="text.secondary">
                              Upload supported files, then keep them attached to this client profile.
                            </Typography>
                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                              <Button variant="text" onClick={loadDocuments} disabled={documentsLoading || documentUploading}>
                                Refresh documents
                              </Button>
                              <Button
                                variant="contained"
                                onClick={handleUploadDocument}
                                disabled={!documentFile || documentUploading}
                              >
                                {documentUploading ? "Uploading..." : "Upload document"}
                              </Button>
                            </Stack>
                          </Stack>
                        </Stack>
                      </SectionCard>
                    </Grid>
                    <Grid item xs={12} lg={5}>
                      <SectionCard title="Send upload request" description="Send a secure link so the client can upload a file without signing in.">
                        <Stack spacing={1.5}>
                          {documentRequestsError ? <Alert severity="error">{documentRequestsError}</Alert> : null}
                          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, bgcolor: "background.default" }}>
                            <Stack spacing={0.75}>
                              <Typography variant="subtitle2" fontWeight={700}>
                                What happens next
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                1. We send a secure upload link.
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                2. The client uploads the requested file.
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                3. The returned file appears below in Stored documents.
                              </Typography>
                            </Stack>
                          </Paper>
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            <Button variant="contained" onClick={handleOpenSignedDocumentRequest}>
                              Request signed document
                            </Button>
                            <Button variant="outlined" onClick={() => openRequestDocumentPreset()}>
                              Request document
                            </Button>
                            <Button variant="text" onClick={loadDocumentRequests} disabled={documentRequestsLoading || requestDocumentSaving}>
                              Refresh requests
                            </Button>
                          </Stack>
                        </Stack>
                      </SectionCard>
                    </Grid>
                  </Grid>

                  <Box ref={documentsSectionRef}>
                  <SectionCard
                    title="Stored documents"
                    description="Open, download, remove, or attach client files to email."
                  >
                    {documentsLoading ? (
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 1 }}>
                        <CircularProgress size={18} />
                        <Typography color="text.secondary">Loading client documents...</Typography>
                      </Stack>
                    ) : null}
                    {!documentsLoading ? (
                      <PagedStackList
                        items={sortedDocuments}
                        initialVisible={4}
                        renderItem={(row) => (
                          <Paper key={`client-document-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                            <Stack spacing={1.1}>
                              <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
                                {(row.thumbnail_url || row.direct_file_url || documentPreviewUrls[row.id]) ? (
                                  <Box
                                    component="img"
                                    src={row.thumbnail_url || row.direct_file_url || documentPreviewUrls[row.id]}
                                    alt={row.original_filename || "Document preview"}
                                    sx={{
                                      width: { xs: "100%", md: 120 },
                                      height: { xs: 180, md: 120 },
                                      objectFit: "cover",
                                      borderRadius: 1.25,
                                      border: "1px solid",
                                      borderColor: "divider",
                                      bgcolor: "background.default",
                                      flexShrink: 0,
                                    }}
                                  />
                                ) : null}
                                <Stack spacing={1.1} sx={{ minWidth: 0, flex: 1 }}>
                                  <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
                                    <Stack spacing={0.5}>
                                      <Typography fontWeight={700}>{row.original_filename || "Document"}</Typography>
                                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                        <Chip
                                          size="small"
                                          label={getClientDocumentCategoryLabel(row.category)}
                                          variant="outlined"
                                          sx={readableChipSx("info")}
                                        />
                                        <Chip
                                          size="small"
                                          label={row.is_email_attachable ? "Attachable" : "Not attachable"}
                                          variant="outlined"
                                          sx={readableChipSx(getDocumentAttachabilityTone(row))}
                                        />
                                        {row.scan_status ? (
                                          <Chip
                                            size="small"
                                            label={formatStatusLabel(row.scan_status)}
                                            variant="outlined"
                                            sx={readableChipSx(statusTone(row.scan_status))}
                                          />
                                        ) : null}
                                      </Stack>
                                    </Stack>
                                    <Typography variant="body2" color="text.secondary">
                                      {formatDateTime(row.created_at, timezone)}
                                    </Typography>
                                  </Stack>
                                  {row.email_attachability_reason ? (
                                    <Typography variant="caption" color="text.secondary">
                                      {row.email_attachability_reason}
                                    </Typography>
                                  ) : null}
                                  {row.note ? <ExpandableText text={row.note} limit={180} /> : null}
                                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    <Button
                                      size="small"
                                      variant="outlined"
                                      startIcon={<DownloadOutlinedIcon />}
                                      onClick={() => handleOpenDocument(row)}
                                    >
                                      Open / download
                                    </Button>
                                    <Button
                                      size="small"
                                      color="error"
                                      variant="text"
                                      startIcon={<DeleteOutlineOutlinedIcon />}
                                      onClick={() => handleDeleteDocument(row.id)}
                                      disabled={deletingDocumentId === row.id}
                                    >
                                      {deletingDocumentId === row.id ? "Removing..." : "Remove"}
                                    </Button>
                                  </Stack>
                                </Stack>
                              </Stack>
                            </Stack>
                          </Paper>
                        )}
                        empty={(
                          <EmptyStateCard
                            title="No documents yet"
                            description="Upload a file or request one from the client."
                            primaryAction={(
                              <Button component="label" variant="contained" size="small" startIcon={<UploadFileOutlinedIcon />}>
                                Choose file
                                <input
                                  hidden
                                  type="file"
                                  onChange={(event) => setDocumentFile(event.target.files?.[0] || null)}
                                />
                              </Button>
                            )}
                          />
                        )}
                      />
                    ) : null}
                  </SectionCard>
                  </Box>

                  <SectionCard title="Request status" description="Track each upload request and see when the returned file comes back.">
                    {documentRequestsLoading ? (
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 1 }}>
                        <CircularProgress size={18} />
                        <Typography color="text.secondary">Loading document requests...</Typography>
                      </Stack>
                    ) : null}
                    {!documentRequestsLoading ? (
                      <Stack spacing={2}>
                        {sortedDocumentRequests.length ? (
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            <Chip size="small" label={`${pendingDocumentRequests.length} waiting`} variant="outlined" sx={readableChipSx("primary")} />
                            <Chip size="small" label={`${completedDocumentRequests.filter((row) => documentRequestStateMeta(row).key === "uploaded").length} uploaded`} variant="outlined" sx={readableChipSx("success")} />
                            <Chip size="small" label={`${completedDocumentRequests.filter((row) => documentRequestStateMeta(row).key === "expired").length} expired`} variant="outlined" sx={readableChipSx("warning")} />
                            <Chip size="small" label={`${completedDocumentRequests.filter((row) => documentRequestStateMeta(row).key === "cancelled").length} cancelled`} variant="outlined" sx={readableChipSx("default")} />
                          </Stack>
                        ) : null}
                        <Box>
                          <Typography variant="subtitle2" sx={{ mb: 1 }}>
                            Waiting for client
                          </Typography>
                          <PagedStackList
                            items={pendingDocumentRequests}
                            initialVisible={4}
                            showMoreLabel="Show more waiting requests"
                            showLessLabel="Show fewer waiting requests"
                            renderItem={(row) => {
                              const stateMeta = documentRequestStateMeta(row);
                              const attachmentSummary = getDocumentRequestAttachmentSummary(row);
                              return (
                                <Paper key={`client-document-request-pending-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                                  <Stack spacing={1.1}>
                                    <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
                                      <Stack spacing={0.5}>
                                        <Typography fontWeight={700}>{row.title || "Document request"}</Typography>
                                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                          <Chip size="small" label={stateMeta.label} variant="outlined" sx={readableChipSx(stateMeta.tone)} />
                                          {row.requested_category ? (
                                            <Chip size="small" label={getClientDocumentCategoryLabel(row.requested_category)} variant="outlined" sx={readableChipSx("info")} />
                                          ) : null}
                                          {requestTemplateLabels[row.id] ? (
                                            <Chip size="small" label={`Template: ${requestTemplateLabels[row.id]}`} variant="outlined" sx={readableChipSx("default")} />
                                          ) : null}
                                        </Stack>
                                      </Stack>
                                      <Stack alignItems={{ xs: "flex-start", md: "flex-end" }} spacing={0.5}>
                                        <Typography variant="body2" color="text.secondary">
                                          Requested {formatDateTime(row.created_at, timezone)}
                                        </Typography>
                                        {row.requested_by_name ? (
                                          <Typography variant="caption" color="text.secondary">
                                            Requested by {row.requested_by_name}
                                          </Typography>
                                        ) : null}
                                        <Typography variant="caption" color="text.secondary">
                                          Expires {row.expires_at ? formatDateTime(row.expires_at, timezone) : "—"}
                                        </Typography>
                                      </Stack>
                                    </Stack>
                                    <Typography variant="body2" color="text.secondary">
                                      {stateMeta.helper}
                                    </Typography>
                                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                      {attachmentSummary ? (
                                        <Chip size="small" label={attachmentSummary} variant="outlined" sx={readableChipSx("default")} />
                                      ) : null}
                                      {row.upload_url ? (
                                        <Chip size="small" label="Secure link ready" variant="outlined" sx={readableChipSx("info")} />
                                      ) : null}
                                    </Stack>
                                    {row.message ? <ExpandableText text={row.message} limit={180} /> : null}
                                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                      {row.upload_url ? (
                                        <Button
                                          size="small"
                                          variant="contained"
                                          startIcon={<ContentCopyOutlinedIcon />}
                                          onClick={() => copyText(row.upload_url, enqueueSnackbar, "Upload link copied.")}
                                        >
                                          Copy upload link
                                        </Button>
                                      ) : null}
                                      <Button
                                        size="small"
                                        color="error"
                                        variant="text"
                                        onClick={() => handleCancelDocumentRequest(row.id)}
                                        disabled={cancellingRequestId === row.id}
                                      >
                                        {cancellingRequestId === row.id ? "Cancelling..." : "Cancel request"}
                                      </Button>
                                    </Stack>
                                  </Stack>
                                </Paper>
                              );
                            }}
                            empty={<Typography color="text.secondary">No active upload requests.</Typography>}
                          />
                        </Box>
                        <Box>
                          <Typography variant="subtitle2" sx={{ mb: 1 }}>
                            Uploaded or closed requests
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }}>
                            Returned documents appear in the document vault.
                          </Typography>
                          <PagedStackList
                            items={completedDocumentRequests}
                            initialVisible={4}
                            showMoreLabel="Show more history"
                            showLessLabel="Show fewer history items"
                            renderItem={(row) => {
                              const stateMeta = documentRequestStateMeta(row);
                              const attachmentSummary = getDocumentRequestAttachmentSummary(row);
                              return (
                                <Paper key={`client-document-request-history-${row.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                                  <Stack spacing={1.1}>
                                    <Stack direction={{ xs: "column", md: "row" }} spacing={1} justifyContent="space-between">
                                      <Stack spacing={0.5}>
                                        <Typography fontWeight={700}>{row.title || "Document request"}</Typography>
                                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                          <Chip size="small" label={stateMeta.label} variant="outlined" sx={readableChipSx(stateMeta.tone)} />
                                          {row.requested_category ? (
                                            <Chip size="small" label={getClientDocumentCategoryLabel(row.requested_category)} variant="outlined" sx={readableChipSx("info")} />
                                          ) : null}
                                          {requestTemplateLabels[row.id] ? (
                                            <Chip size="small" label={`Template: ${requestTemplateLabels[row.id]}`} variant="outlined" sx={readableChipSx("default")} />
                                          ) : null}
                                        </Stack>
                                      </Stack>
                                      <Stack alignItems={{ xs: "flex-start", md: "flex-end" }} spacing={0.5}>
                                        <Typography variant="body2" color="text.secondary">
                                          Requested {formatDateTime(row.created_at, timezone)}
                                        </Typography>
                                        {row.requested_by_name ? (
                                          <Typography variant="caption" color="text.secondary">
                                            Requested by {row.requested_by_name}
                                          </Typography>
                                        ) : null}
                                        <Typography variant="caption" color="text.secondary">
                                          Expires {row.expires_at ? formatDateTime(row.expires_at, timezone) : "—"}
                                        </Typography>
                                        {row.uploaded_at ? (
                                          <Typography variant="caption" color="text.secondary">
                                            Uploaded {formatDateTime(row.uploaded_at, timezone)}
                                          </Typography>
                                        ) : null}
                                      </Stack>
                                    </Stack>
                                    <Typography variant="body2" color="text.secondary">
                                      {stateMeta.helper}
                                    </Typography>
                                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                      {attachmentSummary ? (
                                        <Chip size="small" label={attachmentSummary} variant="outlined" sx={readableChipSx("default")} />
                                      ) : null}
                                      {row.uploaded_document?.original_filename ? (
                                        <Chip size="small" label={`Returned file: ${row.uploaded_document.original_filename}`} variant="outlined" sx={readableChipSx("success")} />
                                      ) : null}
                                    </Stack>
                                    {row.message ? <ExpandableText text={row.message} limit={180} /> : null}
                                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                      {row.upload_url ? (
                                        <Button
                                          size="small"
                                          variant="outlined"
                                          startIcon={<ContentCopyOutlinedIcon />}
                                          onClick={() => copyText(row.upload_url, enqueueSnackbar, "Upload link copied.")}
                                        >
                                          Copy upload link
                                        </Button>
                                      ) : null}
                                      {row.uploaded_document?.download_url ? (
                                        <Button
                                          size="small"
                                          variant="outlined"
                                          component="a"
                                          href={row.uploaded_document.download_url}
                                          target="_blank"
                                          rel="noreferrer"
                                          startIcon={<DownloadOutlinedIcon />}
                                        >
                                          Open uploaded file
                                        </Button>
                                      ) : null}
                                    </Stack>
                                  </Stack>
                                </Paper>
                              );
                            }}
                            empty={<Typography color="text.secondary">No completed or closed requests yet.</Typography>}
                          />
                        </Box>
                        {!sortedDocumentRequests.length ? (
                          <EmptyStateCard
                            title="No document requests yet"
                            description="Send a secure upload request. Returned files will appear here and in the document vault."
                            primaryAction={(
                              <Button variant="contained" size="small" onClick={handleOpenSignedDocumentRequest}>
                                Request signed document
                              </Button>
                            )}
                          />
                        ) : null}
                      </Stack>
                    ) : null}
                  </SectionCard>
                </Stack>
              </SectionAccordion>

              <SectionAccordion
                title="Timeline"
                description="Compact activity stream across booking, finance, work orders, and notes."
                icon={<TimelineOutlinedIcon color="primary" />}
                expanded={detailSections.timeline}
                onChange={toggleSection("timeline")}
              >
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {[
                      ["all", "All"],
                      ["bookings", "Bookings"],
                      ["finance", "Finance"],
                      ["work_orders", "Work orders"],
                      ...(!canViewEmails ? [["emails", "Emails"]] : []),
                      ["notes", "Notes"],
                    ].map(([key, label]) => (
                      <Chip
                        key={key}
                        label={label}
                        color={timelineFilter === key ? "primary" : "default"}
                        variant={timelineFilter === key ? "filled" : "outlined"}
                        onClick={() => setTimelineFilter(key)}
                      />
                    ))}
                  </Stack>
                  <PagedStackList
                    items={filteredTimeline.slice(0, 40)}
                    initialVisible={8}
                    showMoreLabel="Show more activity"
                    showLessLabel="Show less activity"
                    renderItem={(item) => <ClientTimeline items={[item]} timezone={timezone} />}
                  />
                </Stack>
              </SectionAccordion>

              <SectionAccordion
                title="Insights"
                description="Keep analytics visible without making it the main focus."
                icon={<PaymentsOutlinedIcon color="primary" />}
                expanded={detailSections.insights}
                onChange={toggleSection("insights")}
              >
                <TrendCharts detail={detail} />
              </SectionAccordion>
            </>
          ) : null}
        </Stack>

        <ClientEditorDialog
          open={editingClient}
          onClose={() => setEditingClient(false)}
          initialValues={profile}
          onSubmit={handleSaveClient}
          saving={savingClient}
        />
        <ConfirmClientDialog
          open={archiveOpen}
          onClose={() => setArchiveOpen(false)}
          onConfirm={handleArchiveClient}
          saving={savingClient}
          title="Archive client"
          body={`Archive ${getClientDisplayName(profile)} so it no longer appears in the active client list? Existing bookings and finance records will remain intact.`}
          confirmLabel="Archive client"
          confirmColor="warning"
        />
        <ConfirmClientDialog
          open={restoreOpen}
          onClose={() => setRestoreOpen(false)}
          onConfirm={handleRestoreClient}
          saving={savingClient}
          title="Restore client"
          body={`Restore ${getClientDisplayName(profile)} to the active client list?`}
          confirmLabel="Restore client"
          confirmColor="success"
        />
        <ClientBookingAccessDialog
          open={bookingBlockOpen}
          onClose={() => setBookingBlockOpen(false)}
          onConfirm={handleBlockClientBookings}
          saving={savingClient}
        />
        <ConfirmClientDialog
          open={bookingUnblockOpen}
          onClose={() => setBookingUnblockOpen(false)}
          onConfirm={handleUnblockClientBookings}
          saving={savingClient}
          title="Allow bookings again?"
          body="This Client will be able to create and receive new appointments again."
          confirmLabel="Allow bookings"
          confirmColor="success"
        />
        <Client360CollectPaymentDialog
          open={Boolean(collectDialogBooking)}
          booking={collectDialogBooking}
          clientProfile={profile}
          onClose={() => setCollectDialogBooking(null)}
          onSuccess={async (bookingId) => {
            const [detailPayload] = await Promise.all([loadDetail(), loadList()]);
            if (bookingId && detailPayload) {
              const refreshedBookings = [
                ...(detailPayload?.bookings?.upcoming || []),
                ...(detailPayload?.bookings?.past || []),
              ];
              const nextBooking = refreshedBookings.find((row) => String(row.id) === String(bookingId));
              if (nextBooking) {
                setCollectDialogBooking(nextBooking);
              }
            }
            return detailPayload;
          }}
        />
        <OfflineBookingPaymentDialog
          open={Boolean(offlineBooking)}
          booking={offlineBooking}
          initialBaseCents={0}
          initialExtraCents={0}
          initialTipCents={0}
          initialCurrency={offlineBooking?.currency || companyCurrency}
          onClose={() => setOfflineBooking(null)}
          onRecorded={handleStandaloneOfflinePaymentRecorded}
          onRefreshError={() => enqueueSnackbar(
            "Offline payment was saved, but Client 360 could not refresh. Refresh before trying again.",
            { variant: "warning" },
          )}
          onNavigateFinance={(path) => {
            setOfflineBooking(null);
            navigate(path);
          }}
        />
        <QuickNoteDialog
          open={detailQuickNoteOpen}
          client={{ display_name: getClientDisplayName(profile), client: profile }}
          saving={savingNote}
          onClose={() => setDetailQuickNoteOpen(false)}
          onSubmit={handleCreateNote}
        />
        <QuickSessionDialog
          open={detailQuickSessionOpen}
          client={{ display_name: getClientDisplayName(profile), client: profile }}
          bookings={allBookings}
          saving={savingSession}
          onClose={() => setDetailQuickSessionOpen(false)}
          onSubmit={handleCreateSessionNote}
        />
        <QuickEmailDialog
          open={detailQuickEmailOpen}
          client={{ display_name: getClientDisplayName(profile), client: profile }}
          saving={sendingEmail}
          initialForm={detailEmailDraft}
          documents={sortedDocuments}
          templateOptions={emailTemplateOptions}
          selectedTemplate={selectedEmailTemplate}
          customTemplateCount={customEmailTemplateOptions.length}
          templateLoading={emailTemplatesLoading}
          templateError={emailTemplatesError}
          onOpenTemplateManager={handleOpenEmailTemplateManager}
          uploadingAttachment={emailAttachmentUploading}
          onUploadAttachment={handleUploadEmailAttachment}
          onGoToDocuments={handleGoToDocumentsFromEmail}
          onClose={() => {
            setDetailQuickEmailOpen(false);
            setDetailEmailDraft(null);
          }}
          onSubmit={handleSendEmail}
        />
        <RequestDocumentDialog
          open={requestDocumentOpen}
          saving={requestDocumentSaving}
          initialValues={requestDocumentDraft}
          onClose={() => {
            setRequestDocumentOpen(false);
            setRequestDocumentDraft(null);
          }}
          onSubmit={handleCreateDocumentRequest}
        />
        <EmailTemplateManagerDialog
          open={emailTemplateDialogOpen}
          mode={emailTemplateDialogMode}
          saving={emailTemplateSaving}
          initialValues={emailTemplateDraft}
          onClose={() => {
            setEmailTemplateDialogOpen(false);
            setEmailTemplateDraft(null);
          }}
          onSubmit={handleSaveEmailTemplate}
        />
      </ManagementFrame>
    );
  }

  return (
    <ManagementFrame
      title="Clients"
      subtitle="Open one client and manage bookings, billing, notes, and work orders in one place."
      fullWidth
      contentVariant={false}
    >
      <Stack spacing={2.5}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <FinanceMetricCard label="Clients" value={String(pageMetrics.total)} helper="Current result set across active or archived filters." accent="primary" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FinanceMetricCard label="With upcoming bookings" value={String(pageMetrics.withUpcoming)} helper="Clients who still have upcoming appointment activity." accent="success" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FinanceMetricCard label="With open invoices" value={String(pageMetrics.withOpenInvoices)} helper="Clients who still need billing follow-up." accent="warning" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FinanceMetricCard label="Portal linked" value={String(pageMetrics.withLogins)} helper="Clients already linked to a portal login." accent="info" />
          </Grid>
        </Grid>

        <SectionCard title="Client directory" description="Search by name, email, or phone. Open a client profile to manage bookings, billing, notes, and work orders.">
          <Stack spacing={2}>
            <Grid container spacing={1.5} alignItems="stretch">
              <Grid item xs={12} lg={7}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search clients"
                  placeholder="Name, email, or phone"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") loadList();
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={4} lg={2}>
                <FormControl size="small" fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={status}
                    label="Status"
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
                  >
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="archived">Archived</MenuItem>
                    <MenuItem value="all">All</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4} lg={2}>
                <FormControl size="small" fullWidth>
                  <InputLabel>Sort by</InputLabel>
                  <Select
                    value={sort}
                    label="Sort by"
                    onChange={(event) => {
                      setSort(event.target.value);
                      setPage(1);
                    }}
                  >
                    {CLIENT_DIRECTORY_SORT_OPTIONS.map(([value, label]) => (
                      <MenuItem key={value} value={value}>
                        {label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6} sm={6} lg={1.5}>
                <Button fullWidth variant="contained" onClick={() => setCreateClientOpen(true)} sx={{ height: "100%" }}>
                  Add client
                </Button>
              </Grid>
              <Grid item xs={6} sm={6} lg={1.5}>
                <Button fullWidth variant="outlined" onClick={loadList} sx={{ height: "100%" }}>
                  Refresh
                </Button>
              </Grid>
            </Grid>

            {listLoading ? <CircularProgress size={28} /> : null}
            {listError ? <Alert severity="error">{listError}</Alert> : null}
            {!listLoading && !listError && !listItems.length ? (
              <Typography color="text.secondary">No clients matched the current search and status filters.</Typography>
            ) : null}
            {!!listItems.length ? <Client360ListTable rows={listItems} sort={sort} onOpen={handleOpenClient} onQuickNote={setListQuickNoteTarget} /> : null}
            <FinancePagination
              pagination={pagination}
              page={page}
              perPage={perPage}
              onPageChange={setPage}
              onPerPageChange={(next) => {
                setPerPage(next);
                setPage(1);
              }}
            />
          </Stack>
        </SectionCard>

        <QuickNoteDialog
          open={Boolean(listQuickNoteTarget)}
          client={listQuickNoteTarget}
          saving={listQuickNoteSaving}
          onClose={() => setListQuickNoteTarget(null)}
          onSubmit={handleListQuickNote}
        />
        <ClientQuickCreateDialog
          open={createClientOpen}
          onClose={() => setCreateClientOpen(false)}
          onSubmit={handleCreateClient}
          form={createClientForm}
          setForm={setCreateClientForm}
          loading={createClientSaving}
          title="Add client"
          description="Create the client profile used for bookings, notes, invoices, and work orders."
          submitLabel="Create client"
        />
      </Stack>
    </ManagementFrame>
  );
}
