import React, { useState } from "react";
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, MenuItem, Stack, TextField, Typography,
} from "@mui/material";
import { DateTime } from "luxon";
import TimezoneSelect from "../../../components/TimezoneSelect";
import { ThemedTimeField } from "../../../components/ui/ThemedDateField";
import { availabilityPlan, MAX_AVAILABILITY_WRITES } from "./smartShiftPlanning";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function TeamAvailabilitySetup({ employees, selected, availability, timezone, onClose, onConfirm, saving }) {
  const [ids, setIds] = useState(selected);
  const [days, setDays] = useState([0, 1, 2, 3, 4]);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [zone, setZone] = useState(timezone);
  const [missingOnly, setMissingOnly] = useState(true);
  const [review, setReview] = useState(false);
  const validZone = Boolean(zone && DateTime.now().setZone(zone).isValid);
  const validTime = validZone && Boolean(start && end && end > start);
  const plan = availabilityPlan(ids, availability, { days, start, end, timezone: validZone ? zone : "", missingOnly });
  const affected = employees.filter(e => plan.some(rule => rule.recruiter_id === Number(e.id)));
  const skipped = employees.filter(e => ids.includes(Number(e.id))).map(employee => {
    const id = Number(employee.id);
    const name = employee.name || [employee.first_name, employee.last_name].join(" ");
    if (missingOnly && availability.recorded.has(id)) return `${name} (existing availability record)`;
    const occupied = days.filter(day => availability.weekdays.has(id + ":" + day));
    return occupied.length ? `${name} (${occupied.map(day => weekdays[day]).join(", ")})` : null;
  }).filter(Boolean);
  const tooMany = plan.length > MAX_AVAILABILITY_WRITES;
  const valid = plan.length > 0 && !tooMany;
  const summary = `${affected.length} employees · ${plan.length} new weekly rules`;
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose} aria-labelledby="availability-setup-title">
      <DialogTitle id="availability-setup-title">{review ? "Confirm team availability" : "Set team availability"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Up to {MAX_AVAILABILITY_WRITES} new weekly rules per confirmation. Each employee and weekday counts as one rule.
          </Typography>
          {review ? (
            <>
              <Typography fontWeight={700}>{summary}</Typography>
              <Typography>{start}–{end} · {zone}</Typography>
              {affected.map(e => (
                <Typography key={e.id} variant="body2">
                  {e.name || [e.first_name, e.last_name].join(" ")} · {plan
                    .filter(rule => rule.recruiter_id === Number(e.id))
                    .map(rule => weekdays[rule.day_of_week]).join(", ")}
                </Typography>
              ))}
              <Alert severity="info">These recurring rules take effect when saved. Existing rules, exceptions and coverage stay intact.</Alert>
            </>
          ) : (
            <>
              <TextField select label="Employees" value={ids} SelectProps={{ multiple: true,
                renderValue: value => value.length + " selected" }} onChange={e => setIds(e.target.value)}>
                {employees.map(e => (
                  <MenuItem value={Number(e.id)} key={e.id}>
                    <Checkbox checked={ids.includes(Number(e.id))} />
                    {e.name || [e.first_name, e.last_name].join(" ")}
                  </MenuItem>
                ))}
              </TextField>
              <FormControlLabel control={<Checkbox checked={missingOnly} onChange={e => setMissingOnly(e.target.checked)} />}
                label="Only employees with no rules or exceptions on file" />
              <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
                {weekdays.map((label, day) => (
                  <Button key={label} aria-pressed={days.includes(day)}
                    variant={days.includes(day) ? "contained" : "outlined"} size="small" sx={{ minWidth: 46 }}
                    onClick={() => setDays(previous => previous.includes(day)
                      ? previous.filter(d => d !== day) : [...previous, day].sort())}>{label}</Button>
                ))}
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <ThemedTimeField label="Start time" value={start} onChange={e => setStart(e.target.value)} />
                <ThemedTimeField label="End time" value={end} onChange={e => setEnd(e.target.value)} />
              </Stack>
              <TimezoneSelect value={zone} onChange={setZone} showQuickAction={false} />
              <Typography variant="body2">Days with an existing rule are skipped. Exceptions continue to apply. No shifts will be created.</Typography>
              <Typography fontWeight={700} aria-live="polite">{summary}</Typography>
              {tooMany && <Alert severity="warning">Select fewer employees or days before reviewing.</Alert>}
              {!validTime && <Alert severity="warning">Choose a valid timezone and an end time after the start time.</Alert>}
              {validTime && !plan.length && <Typography variant="body2">Select employees and days without existing rules.</Typography>}
            </>
          )}
          {validTime && days.length > 0 && skipped.length > 0 && (
            <Alert severity="info">
              Existing records will be kept. Skipped {ids.length * days.length - plan.length} employee-day combinations.
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{skipped.join(" · ")}</Typography>
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        {review && <Button disabled={saving} onClick={() => setReview(false)}>Back</Button>}
        <Button variant="contained" disabled={!valid || saving}
          onClick={() => review ? onConfirm(plan) : setReview(true)}>
          {review ? (saving ? "Saving…" : "Confirm and create rules") : "Review rules"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
