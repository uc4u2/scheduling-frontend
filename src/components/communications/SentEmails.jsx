import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  Alert, Box, Button, ButtonBase, Chip, Dialog, DialogActions,
  DialogContent, DialogTitle, LinearProgress, MenuItem, Pagination, Paper, Stack, TextField, Typography,
} from "@mui/material";
import api from "../../utils/api";
import ClientLookupField from "../../pages/finance/ClientLookupField";
import { dashboardStatusChipProps } from "../../utils/dashboardStatusChip";
import ThemedDateField from "../ui/ThemedDateField";
import BusinessCopySettings from "./BusinessCopySettings";
import SentEmailDetail, { formatTime } from "./SentEmailDetail";
import { emailStatus, emailStatuses } from "./emailStatus";

export const SentEmailAccess = createContext(true);

const pageSize = 20;
const emptyCustomers = [];
const initialFilters = { client_id: "", q: "", from: "", to: "", status: "", category: "", sender_id: "", department_id: "", origin: "" };
const origins = { manual: "Manual", automated: "Automated", ai: "AI", unknown: "Unknown" };
const options = (labels) => Object.entries(labels).map(([key, label]) => ({ key, label }));

function FilterSelect({ label, name, items, filters, onChange }) {
  return (
    <TextField select fullWidth size="small" label={label} value={filters[name]} onChange={(event) => onChange(name, event.target.value)}>
      <MenuItem value="">All</MenuItem>
      {items.map(({ key, label, id, name }) => (
        <MenuItem key={key ?? id} value={key ?? id}>{label ?? name}</MenuItem>
      ))}
    </TextField>
  );
}

function EmailRow({ row, onOpen }) {
  const status = emailStatus(row.status);
  const tone = {
    delivered: "success", accepted: "info", processing: "info", queued: "info",
    deferred: "warning", bounced: "warning", failed: "warning", suppressed: "warning",
  }[status];
  return (
    <Paper variant="outlined" sx={{ overflow: "hidden" }}>
      <ButtonBase onClick={() => onOpen(row.id)} sx={{
        width: "100%", textAlign: "left", display: "grid", gap: 1.5, p: 1.5,
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 2fr) minmax(0, 1fr) auto" },
        overflowWrap: "anywhere", alignItems: "center",
        "&:hover, &.Mui-focusVisible": { bgcolor: "action.hover" },
      }}>
        <Box>
          <Typography fontWeight={600}>{row.subject || "(No subject)"}</Typography>
          <Typography variant="body2">{[row.client_name, row.recipient].filter(Boolean).join(" · ")}</Typography>
          <Typography variant="caption" color="text.secondary">
            {[row.reference, row.replacement && "Updated version", row.original_id && !row.replacement && "Resent copy",
              row.completeness !== "complete" && "Limited history"].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
        <Box>
          <Typography variant="body2">{row.sender_name || "Sender unavailable"}</Typography>
          <Typography variant="caption" color="text.secondary">
            {[row.category, origins[row.origin]].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
        <Stack spacing={0.5} alignItems={{ xs: "flex-start", md: "flex-end" }}>
          <Chip label={emailStatuses[status]} size="small" {...dashboardStatusChipProps(tone)} />
          <Typography variant="caption" color="text.secondary">
            {formatTime(row.queued_at || row.accepted_at || row.delivered_at || row.created_at)}
          </Typography>
        </Stack>
      </ButtonBase>
    </Paper>
  );
}

export default function SentEmails({ clientId, entityType, entityId, onFollowUp }) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [settings, setSettings] = useState(false);
  const [selected, setSelected] = useState(null);
  const [revision, setRevision] = useState(0);
  const resendKeys = useRef(new Map());
  const invalidDates = filters.from && filters.to && filters.from > filters.to;
  const scoped = clientId || entityType;

  useEffect(() => {
    setError("");
    setLoading(!invalidDates);
    if (invalidDates) return;
    const controller = new AbortController();
    const params = { page, page_size: pageSize };
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params[key] = value;
    });
    if (clientId) params.client_id = clientId;
    if (entityType) {
      params.entity_type = entityType;
      params.entity_id = entityId;
    }
    const timer = setTimeout(() => {
      api.get("/api/manager/communications/sent", { params, signal: controller.signal })
        .then(({ data }) => {
          if (controller.signal.aborted) return;
          setResult(data);
          setLoading(false);
        }).catch((err) => {
          if (controller.signal.aborted) return;
          setResult(null);
          if (err.response?.data?.error === "archive_disabled") setError("Email history is unavailable.");
          else setError(err.response?.status === 403 ? "You do not have access to these emails." : "Unable to load emails.");
          setLoading(false);
        });
    }, filters.q ? 300 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [clientId, entityId, entityType, filters, invalidDates, page, revision]);

  const changeFilter = (name, value) => {
    setFilters({ ...filters, [name]: value });
    setPage(1);
  };
  const choices = result?.filters || {};
  const pages = Math.ceil((result?.total || 0) / pageSize);
  const clear = () => {
    setFilters(initialFilters);
    setPage(1);
  };

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
        <TextField size="small" label={scoped ? "Search emails" : "Search customer, recipient, subject or reference"}
          inputProps={{ maxLength: 120 }} value={filters.q} onChange={(event) => changeFilter("q", event.target.value)}
          sx={{ flex: "1 1 290px" }} />
        <Button onClick={clear}>Clear filters</Button>
        <Button onClick={() => setRevision(revision + 1)}>Refresh</Button>
        {!scoped && result?.can_manage_settings && <Button variant="outlined" onClick={() => setSettings(true)}>Business copies &amp; retention</Button>}
      </Stack>
      <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" } }}>
        {!scoped && result && (
          <ClientLookupField initialOptions={emptyCustomers} label="Customer" value={filters.client_id} onChange={(id) => changeFilter("client_id", id)} />
        )}
        <ThemedDateField label="From date" size="small" value={filters.from} onChange={(event) => changeFilter("from", event.target.value)} />
        <ThemedDateField label="To date" size="small" value={filters.to} onChange={(event) => changeFilter("to", event.target.value)} />
        <FilterSelect label="Status" name="status" items={options(emailStatuses)} filters={filters} onChange={changeFilter} />
        <FilterSelect label="Category" name="category" items={choices.categories || []} filters={filters} onChange={changeFilter} />
        <FilterSelect label="Origin" name="origin" items={options(origins)} filters={filters} onChange={changeFilter} />
        <FilterSelect label="Sender" name="sender_id" items={choices.senders || []} filters={filters} onChange={changeFilter} />
        <FilterSelect label="Department" name="department_id" items={choices.departments || []} filters={filters} onChange={changeFilter} />
      </Box>
      {notice && <Alert severity={notice.variant} onClose={() => setNotice(null)}>{notice.message}</Alert>}
      {invalidDates && <Alert severity="warning">Choose an end date on or after the start date.</Alert>}
      {loading && <LinearProgress aria-label="Loading emails" />}
      {error && <Alert severity="error">{error}</Alert>}
      {!loading && !error && !invalidDates && result && (
        <>
          {result.items.length ? result.items.map((row) => <EmailRow key={row.id} row={row} onOpen={setSelected} />)
            : <Typography color="text.secondary">No matching emails.</Typography>}
          {pages > 1 && <Pagination page={page} count={pages} onChange={(_, next) => setPage(next)} size="small" />}
        </>
      )}
      {settings && <BusinessCopySettings onClose={() => setSettings(false)} />}
      {selected && <SentEmailDetail key={selected} id={selected} resendKeys={resendKeys.current}
        onClose={() => setSelected(null)} onOpenOriginal={setSelected}
        onFollowUp={onFollowUp && ((row) => { setSelected(null); onFollowUp(row); })}
        onResent={(feedback) => {
          setNotice(feedback);
          setSelected(null);
          setPage(1);
          setRevision(revision + 1);
        }} />}
    </Stack>
  );
}

export function EmailHistoryDialog({ onClose, ...scope }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby="email-history-title">
      <DialogTitle id="email-history-title">Communication History</DialogTitle>
      <DialogContent dividers><SentEmails {...scope} /></DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

export function EmailHistoryButton({ entityType, entityId, clientId }) {
  const [open, setOpen] = useState(false);
  const allowed = useContext(SentEmailAccess);
  if (!allowed || (!clientId && !entityId)) return null;
  return (
    <>
      <Button size="small" variant="outlined" onClick={() => setOpen(true)}>Communication History</Button>
      {open && <EmailHistoryDialog clientId={clientId} entityType={entityType} entityId={entityId} onClose={() => setOpen(false)} />}
    </>
  );
}
