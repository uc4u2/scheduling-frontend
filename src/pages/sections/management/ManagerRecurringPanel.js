import React, { useState } from "react";
import { Alert, Button, Chip, FormControl, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import { bookingLocalDateTime, slotOccurrenceLabel } from "../../../utils/bookingSlots";
import api from "../../../utils/api";

export const MANAGER_MAX_SERIES = 52;
const patterns = [
  ["daily", "Daily"], ["weekly", "Weekly"], ["biweekly", "Every two weeks"],
  ["three_weeks", "Every three weeks"], ["four_weeks", "Every four weeks"],
  ["monthly_date", "Monthly on the same date"], ["monthly_weekday", "Monthly on the same weekday of the month"],
];

function optionLabel(item) {
  const instant = bookingLocalDateTime(item.start_utc, item.timezone);
  return `${item.date} · ${instant.toFormat("HH:mm")}${slotOccurrenceLabel(item.start_utc, item.timezone)} · ${item.timezone}`;
}

export default function ManagerRecurringPanel({ first, others, clientId, auth, onAdd, onClose }) {
  const [pattern, setPattern] = useState("weekly");
  const [count, setCount] = useState(4);
  const [result, setResult] = useState(null);
  const [choices, setChoices] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = result?.occurrences.flatMap(row => {
    const option = row.options.find(item => item.start_utc === choices[row.index]);
    return option ? [option] : [];
  }) || [];
  const unresolved = result?.occurrences.some(row => !choices[row.index]);

  async function check() {
    setBusy(true); setError(""); setResult(null);
    try {
      const { data } = await api.post("/api/manager/booking-draft/recurring-preview", {
        first, other_items: others, client_id: clientId || undefined, pattern, count: Number(count)
      }, auth);
      setResult(data);
      setChoices(Object.fromEntries(data.occurrences.map(row => [row.index,
        row.status === "available" ? row.options[0]?.start_utc || "" : ""])));
    } catch (e) {
      setError(e.response?.data?.error || "Unable to check availability.");
    } finally { setBusy(false); }
  }

  return <Paper variant="outlined" sx={{ p: 2 }}>
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="h6">Repeat Appointment</Typography>
        <Button onClick={onClose} disabled={busy}>Close</Button>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {first.service_name || "Selected service"} · {first.date} {first.start_time} · {first.timezone}
      </Typography>
      <TextField select fullWidth label="Repeat frequency" value={pattern} disabled={busy}
        onChange={e => { setPattern(e.target.value); setResult(null); }}>
        {patterns.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
      </TextField>
      <TextField type="number" label="Total appointments" value={count} disabled={busy}
        inputProps={{ min: 2, max: MANAGER_MAX_SERIES, step: 1 }}
        helperText={`Includes the first appointment. Choose 2–${MANAGER_MAX_SERIES}.`}
        onChange={e => { setCount(e.target.value); setResult(null); }} />
      <Button variant="outlined" disabled={busy || !Number.isInteger(Number(count)) || Number(count) < 2 || Number(count) > MANAGER_MAX_SERIES}
        onClick={check}>{busy ? "Checking availability…" : "Check Availability"}</Button>
      {error && <Alert severity="error">{error}</Alert>}
      {result && <Stack spacing={1}>
        {result.available_credits !== null && result.available_credits !== undefined && (
          <Alert severity={selected.length > result.available_credits ? "warning" : "info"}>
            {result.available_credits} package credits available for this series. {selected.length} selected.
          </Alert>
        )}
        <Stack spacing={1} sx={{ maxHeight: { xs: 420, md: 520 }, overflowY: "auto", p: 0.5 }}>
          {result.occurrences.map(row => <Paper key={row.index} variant="outlined" sx={{ p: 1.25 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
              <Typography variant="body2" fontWeight={600}>{row.requested_date} · {row.requested_time}</Typography>
              <Chip size="small" color={row.status === "available" ? "success" : "warning"}
                label={{ available: "Available", missing_date: "Date does not exist", ambiguous: "Choose occurrence", unavailable: "Unavailable" }[row.status]} />
            </Stack>
            <FormControl fullWidth sx={{ mt: 1 }}>
              <TextField select size="small" label="Appointment choice" value={choices[row.index] || ""}
                onChange={e => setChoices(old => ({ ...old, [row.index]: e.target.value }))}>
                <MenuItem value="" disabled>Choose an available time or exclude</MenuItem>
                {row.options.map(item => <MenuItem key={item.start_utc} value={item.start_utc}>{optionLabel(item)}</MenuItem>)}
                <MenuItem value="exclude">Exclude occurrence</MenuItem>
              </TextField>
            </FormControl>
          </Paper>)}
        </Stack>
        {unresolved && <Typography variant="caption" color="text.secondary">Choose an alternative or exclude every unavailable occurrence.</Typography>}
        <Button variant="contained" disabled={unresolved || !selected.length
          || (result.available_credits != null && selected.length > result.available_credits)}
          onClick={() => onAdd(selected)}>Add {selected.length} appointment{selected.length === 1 ? "" : "s"}</Button>
      </Stack>}
    </Stack>
  </Paper>;
}
