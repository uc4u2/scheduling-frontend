import React, { useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import { dateText, hours, timeText, titleFor } from "./ApprovalPresentation";

function planFor(item) {
  const { entries, employees, dates, local_time, total, pending_leave_warnings } = item.preview || {};
  let rows = entries || item.display_entries;
  if (!rows && employees?.length && dates?.length && local_time) {
    const [start_time, end_time] = local_time.split(" – ");
    rows = employees.flatMap(employee => {
      const [name, department, timezone, key] = employee.split(" · ");
      return dates.map(date => ({
        employee: name, employee_id: key, department, timezone, date, start_time, end_time,
        pending_leave: pending_leave_warnings?.includes(employee + " · " + date),
      }));
    });
  }
  if (!Array.isArray(rows) || !rows.length || rows.length !== total ||
      rows.some(row => !row?.employee || !row.timezone || !row.date || !row.start_time || !row.end_time ||
        (entries && (!Number.isInteger(row.minutes) || row.minutes <= 0)))) return null;
  const processed = item.result?.selected_indices;
  return {
    item, rows: rows.map((row, index) => ({ ...row, index })).filter(row => !processed || processed.includes(row.index)),
    individual: Boolean(entries),
  };
}

function Summary({ rows, locale }) {
  const people = new Map();
  for (const row of rows) {
    const key = row.employee_id || row.employee + row.department;
    const entry = people.get(key) || { ...row, minutes: 0 };
    entry.minutes = Number.isFinite(row.minutes) ? entry.minutes + row.minutes : NaN;
    people.set(key, entry);
  }
  const total = rows.reduce((minutes, row) => minutes + row.minutes, 0);
  return (
    <Box sx={{ bgcolor: "action.selected", p: 1.5, borderRadius: 2 }}>
      <Typography fontWeight={700} aria-live="polite">
        {rows.length} {rows.length === 1 ? "shift" : "shifts"} · {people.size} {people.size === 1 ? "employee" : "employees"}
        {Number.isFinite(total) && " · " + hours(total, locale) + " scheduled"}
      </Typography>
      {Number.isFinite(total) && <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 230px),1fr))", gap: 0.5, mt: 1 }}>
        {Array.from(people, ([key, person]) => (
          <Typography key={key} variant="body2">{person.employee} · {person.department} · {hours(person.minutes, locale)}</Typography>
        ))}
      </Box>}
    </Box>
  );
}

function ShiftRow({ row, locale, checked, disabled, toggle }) {
  const when = dateText(row.date, locale);
  const period = timeText(row.start_time, locale) + " – " + timeText(row.end_time, locale);
  const content = (
    <Box sx={{ display: "grid", alignItems: "center", gap: { xs: 0.25, md: 1 },
      gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)" }, flex: 1 }}>
      <Box>
        <Typography variant="body2" fontWeight={650}>{row.employee}</Typography>
        <Typography variant="body2" color="text.secondary">{row.department}</Typography>
      </Box>
      <Box>
        <Typography variant="body2">{when}</Typography>
        <Typography variant="body2" color="text.secondary">{row.timezone}</Typography>
      </Box>
      <Box>
        <Typography variant="body2" fontWeight={600}>{period}{Number.isFinite(row.minutes) && " · " + hours(row.minutes, locale)}</Typography>
        {row.pending_leave && <Typography variant="body2" fontWeight={650}>⚠ Pending leave</Typography>}
      </Box>
    </Box>
  );
  return (
    <Stack component={toggle ? "label" : "div"} direction="row" alignItems="center"
      sx={{ px: 0.5, py: 1, borderTop: 1, borderColor: "divider", cursor: toggle ? "pointer" : "default",
        bgcolor: checked ? "action.hover" : "transparent", "&:focus-within": { outline: "2px solid", outlineColor: "primary.main" } }}>
      {toggle && <Checkbox checked={checked} disabled={disabled} onChange={toggle}
        inputProps={{ "aria-label": "Select " + row.employee + " " + when + " " + period }} />}
      {content}
    </Stack>
  );
}

export default function AssignmentReview({ items, locale, busy, decide, onGrant, heading, diagnostics }) {
  const plans = items.map(planFor).filter(Boolean);
  const pending = Boolean(decide);
  const [selection, setSelection] = useState(() => items.length === 1 && plans.length === 1 && pending
    ? { [items[0].id]: plans[0].rows.map(row => row.index) } : {});
  const selected = plans.flatMap(({ item, rows }) => rows.filter(row => selection[item.id]?.includes(row.index)));
  const choices = plans.filter(({ item }) => selection[item.id]?.length).map(({ item, individual }) => ({
    id: item.id, review_hash: item.review_hash, ...(individual && { indices: selection[item.id] }),
  }));
  const pick = (plan, indices) => setSelection(current => ({ ...current, [plan.item.id]: indices }));
  const all = plan => plan.rows.map(row => row.index);
  const overLimit = selected.length > 350;
  const disabled = busy || !selected.length || overLimit || choices.some(choice => !choice.review_hash);
  const warnings = selected.some(row => row.pending_leave);
  return (
    <Stack spacing={1.5}>
      {pending && <>
        <Typography variant="h6">{items.length === 1 ? titleFor(items[0]) : "Review shifts together"}</Typography>
        <Typography variant="body2" color="text.secondary">
          {items.length > 1 && "Choose the separate requests you want to decide together. "}
          Times are local to each employee. Unselected shifts stay pending.
        </Typography>
        <Stack direction="row" gap={1} useFlexGap flexWrap="wrap">
          <Button disabled={busy} onClick={() => setSelection(Object.fromEntries(plans.map(plan => [plan.item.id, all(plan)])))}>Select all</Button>
          <Button disabled={busy || !selected.length} onClick={() => setSelection({})}>Deselect all</Button>
        </Stack>
      </>}
      {plans.length !== items.length && <Alert severity="error">Incomplete preview. Request a new proposal.</Alert>}
      {plans.map((plan, i) => {
        const { item, rows, individual } = plan;
        const picked = selection[item.id] || [];
        const canGrant = pending && onGrant && item.automatic_option?.tool === item.tool_name && Boolean(item.automatic_option);
        return <Box key={item.id} sx={{ border: 1, borderColor: "divider", borderRadius: 2, px: 1, py: 1 }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ px: 0.5, mb: 1 }}>
            {pending && (items.length > 1 || !individual) && <FormControlLabel
              control={<Checkbox checked={picked.length === rows.length} indeterminate={picked.length > 0 && picked.length < rows.length}
                disabled={busy} onChange={event => pick(plan, event.target.checked ? all(plan) : [])} />}
              label={items.length > 1 ? "Request " + (i + 1) : "Entire request"} />}
            {heading(item)}
            {!individual && pending && <Typography variant="body2">Earlier request · Review as one group</Typography>}
          </Stack>
          {rows.map(row => <ShiftRow key={row.index} row={row} locale={locale} disabled={busy} checked={picked.includes(row.index)}
            toggle={pending && individual ? () => pick(plan, picked.includes(row.index)
              ? picked.filter(index => index !== row.index) : [...picked, row.index]) : undefined} />)}
          {diagnostics(item)}
          {canGrant && <Button disabled={disabled || !item.review_hash || rows.length !== item.preview.total ||
            !rows.every(row => picked.includes(row.index))} onClick={() => onGrant(item)}>
            Always allow this assistant to perform this action
          </Button>}
        </Box>;
      })}
      <Summary rows={pending ? selected : plans.flatMap(plan => plan.rows)} locale={locale} />
      {pending && <>
        {warnings && <Alert severity="warning">One or more selected shifts overlap pending leave. Review before applying.</Alert>}
        {overLimit && <Alert severity="warning">Select up to 350 shifts per decision.</Alert>}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button variant="contained" disabled={disabled} onClick={() => decide("approve", choices)}>
            {items.length === 1 && items[0].automatic_option ? "Approve once" : "Approve selected shifts"}
          </Button>
          <Button variant="outlined" disabled={disabled} onClick={() => decide("reject", choices)}>Reject selected shifts</Button>
        </Stack>
      </>}
      {!pending && items[0].result?.remaining_operation && <Button component="a"
        href={"/manager/ai-assistant-approvals?operation=" + encodeURIComponent(items[0].result.remaining_operation)}>
        View remaining shifts
      </Button>}
    </Stack>
  );
}
