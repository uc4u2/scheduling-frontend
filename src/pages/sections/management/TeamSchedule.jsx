import React, { useMemo, useState } from "react";
import {
  Avatar, Box, Button, IconButton, Paper, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField,
  Tooltip, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import { ChevronLeft, ChevronRight, Add } from "@mui/icons-material";
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { DateTime } from "luxon";
import { DragPreview, useShiftDrag } from "./ShiftDrag";

// Clock punches can replace clock_in/out. Keep the team's planned span
// independent of attendance, using the original UTC schedule when supplied.
export function scheduledSpan(shift) {
  const { scheduled_clock_in, scheduled_clock_out, clock_source, timezone } = shift;
  const useClock = clock_source !== "clock" && !scheduled_clock_in && !scheduled_clock_out;
  const start = useClock ? shift.clock_in : scheduled_clock_in;
  const end = useClock ? shift.clock_out : scheduled_clock_out;
  if (!start || !end) return null;
  const from = DateTime.fromISO(start, { zone: "utc" }).setZone(timezone);
  const to = DateTime.fromISO(end, { zone: "utc" }).setZone(timezone);
  if (!from.isValid || !to.isValid || to <= from) return null;
  return {
    start: from.toFormat("yyyy-MM-dd'T'HH:mm"),
    end: to.toFormat("yyyy-MM-dd'T'HH:mm"),
    hours: to.diff(from, "hours").hours,
  };
}

export function teamDates(date, week) {
  const day = parseISO(date);
  const first = week ? startOfWeek(day, { weekStartsOn: 1 }) : day;
  return Array.from({ length: week ? 7 : 1 }, (_, i) => format(addDays(first, i), "yyyy-MM-dd"));
}

// Use the local date and time already resolved by Team. An overnight shift
// occupies both dates, but an end exactly at midnight adds no next-day block.
export function shiftSegment(event, date) {
  const start = event.start?.slice(0, 10);
  const end = event.end?.slice(0, 10);
  if (!start || !end || start > date || end < date) return null;
  const from = start < date ? "00:00" : event.start.slice(11, 16);
  const to = end > date ? "24:00" : event.end.slice(11, 16);
  if (end === date && to === "00:00" && start < date) return null;
  return { event, from, to, overnight: start !== end };
}

const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const workStatus = new Set(["assigned", "accepted", "completed", "in_progress"]);

export function scheduleRows({ employees, dates, events, availability, search }) {
  const query = search.trim().toLowerCase();
  const rows = employees.filter(e => e.name.toLowerCase().includes(query)).map(employee => ({
    employee, cells: dates.map(() => ({ shifts: [], slots: [] })), hours: 0, scheduled: false, leave: false,
  }));
  const byId = new Map(rows.map(row => [String(row.employee.id), row]));
  const byDate = new Map(dates.map((date, index) => [date, index]));
  for (const event of events) {
    const props = event.extendedProps;
    const row = byId.get(String(props.recruiter_id));
    if (!row || props.status === "deleted") continue;
    let shown = false;
    for (const [index, date] of dates.entries()) {
      const segment = shiftSegment(event, date);
      if (segment) {
        row.cells[index].shifts.push(segment);
        shown = true;
      }
    }
    if (!shown) continue;
    if (props.timeOff) row.leave = true;
    else if (workStatus.has(props.status) && props.hours != null) {
      row.scheduled = true;
      // Count the entire scheduled shift once, in its local start week.
      if (byDate.has(event.start.slice(0, 10))) row.hours += props.hours;
    }
  }
  for (const slot of availability) {
    const row = byId.get(String(slot.extendedProps.recruiterId));
    const index = byDate.get(slot.start.slice(0, 10));
    if (row && index !== undefined) row.cells[index].slots.push(slot);
  }
  for (const row of rows) {
    for (const cell of row.cells) cell.shifts.sort((a, b) => a.from.localeCompare(b.from));
  }
  return rows;
}

export const displayDate = date => format(parseISO(date), "EEE, MMM d");
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("");

function ShiftBlock({ segment, compact, onEdit, timeline, drag }) {
  const { event, from, to, overnight } = segment;
  const p = event.extendedProps;
  const status = p.timeOff ? p.leave_display_label || "Time off" :
    p.hours == null ? "Schedule unknown" : (p.status || "assigned").replaceAll("_", " ");
  const detail = [p.recruiter_name, displayDate(event.start.slice(0, 10)), p.local_start_time,
    "to", overnight && displayDate(event.end.slice(0, 10)), p.local_end_time, p.timezone, status, p.location].filter(Boolean).join(" ");
  const movable = drag && event.editable;
  const position = timeline && {
    ml: (minutes(from) - timeline.start) / 60 * timeline.scale + "px",
    width: (minutes(to) - minutes(from)) / 60 * timeline.scale + "px",
  };
  return (
    <Tooltip title={detail} arrow disableTouchListener>
      <Box component="button" type="button" aria-label={detail}
        onClick={e => movable ? drag.click(e, onEdit, event) : onEdit(event)}
        onPointerDown={movable ? e => drag.start(e, event, timeline, e.target.dataset.dragHandle || "move") : undefined}
        onPointerMove={movable ? drag.move : undefined}
        onPointerUp={movable ? drag.finish : undefined}
        onPointerCancel={movable ? drag.cancel : undefined}
        onLostPointerCapture={movable ? drag.cancel : undefined}
        sx={{
          textAlign: "left", cursor: movable ? "grab" : "pointer", position: "relative", border: 1,
          ...(movable && { userSelect: "none", opacity: drag.preview?.shift.id === event.id ? 0.5 : 1 }), borderLeftWidth: 4, borderColor: p.timeOff ? "warning.main" : event.borderColor,
          borderRadius: 1, px: 0.75, py: compact ? 0.25 : 0.65, minHeight: compact ? 36 : 46,
          bgcolor: p.timeOff ? "action.hover" : event.backgroundColor, color: "text.primary", width: "100%", ...position,
          textDecoration: p.status === "cancelled" ? "line-through" : undefined,
          "&:hover": { boxShadow: 1 }, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
        }}>
        {movable && timeline && ["start", "end"].map(edge => (
          <Box key={edge} component="span" aria-hidden="true" data-drag-handle={edge}
            sx={{ position: "absolute", [edge === "start" ? "left" : "right"]: 0, top: 0, bottom: 0,
              width: 10, cursor: "ew-resize", touchAction: "none", bgcolor: "action.hover",
              "&:hover": { bgcolor: "action.selected" } }} />
        ))}
        {movable && <Box component="span" data-drag-handle="move" aria-hidden="true"
          sx={{ float: "right", px: 0.75, cursor: "grab", touchAction: "none", fontSize: 14 }}>⠿</Box>}
        <Typography fontSize={13} fontWeight={700} noWrap>{from}–{to}{overnight ? " · Overnight" : ""}</Typography>
        <Typography fontSize={12} textTransform="capitalize" noWrap>{status}{p.location && !compact ? " · " + p.location : ""}</Typography>
      </Box>
    </Tooltip>
  );
}

function Employee({ row, week, compact }) {
  const e = row.employee;
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <Avatar src={e.profile_image_url || e.avatar || undefined} sx={{ width: compact ? 28 : 34, height: compact ? 28 : 34, fontSize: 13 }}>
        {initials(e.name)}
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography fontWeight={700} fontSize={14} sx={{ overflowWrap: "anywhere" }}>{e.name}</Typography>
        <Typography fontSize={12} color="text.secondary">
          {[e.department_name, week && row.hours > 0 && row.hours.toFixed(1) + " h scheduled"].filter(Boolean).join(" · ")}
        </Typography>
      </Box>
    </Stack>
  );
}

function Cell({ row, date, index, compact, timeline, onEdit, onAssign, drag }) {
  const cell = row.cells[index];
  const { employee } = row;
  const archived = employee.is_active === false || employee.status === "archived";
  return (
    <Stack spacing={0.5} useFlexGap sx={{ minWidth: timeline ? (timeline.end - timeline.start) / 60 * timeline.scale : 0 }}>
      {cell.shifts.map(segment => (
        <ShiftBlock key={segment.event.id} segment={segment} compact={compact} onEdit={onEdit} timeline={timeline} drag={drag} />
      ))}
      {cell.slots.map(slot => (
        <Typography key={slot.id} fontSize={12} color="text.secondary">
          {slot.extendedProps.booked ? "Booked" : "Availability"} {slot.start.slice(11, 16)}–{slot.end.slice(11, 16)}
        </Typography>
      ))}
      {!cell.shifts.length && !archived && (
        <Button size="small" startIcon={<Add />} onClick={() => onAssign(employee, date)}
          aria-label={`Assign shift to ${employee.name} on ${displayDate(date)}`}
          sx={{ alignSelf: "flex-start", minHeight: 36, px: 1, minWidth: 0, textTransform: "none" }}>
          Assign
        </Button>
      )}
    </Stack>
  );
}

const sticky = { position: "sticky", bgcolor: "background.paper" };

function ScheduleGrid({ dates, rows, compact, onEdit, onAssign, drag }) {
  const week = dates.length > 1;
  const [allHours, setAllHours] = useState(false);
  const segments = !week && rows.flatMap(row => row.cells[0].shifts);
  const timeline = !week && {
    start: allHours ? 0 : Math.min(480, ...segments.map(s => Math.floor(minutes(s.from) / 60) * 60)),
    end: allHours ? 1440 : Math.max(1080, ...segments.map(s => Math.ceil(minutes(s.to) / 60) * 60)),
    scale: compact ? 70 : 92,
  };
  const widths = week ? (compact ? 132 : 156) : timeline.scale;
  const labelWidth = compact ? 180 : 206;
  const hours = !week && Array.from({ length: (timeline.end - timeline.start) / 60 },
    (_, index) => timeline.start / 60 + index);
  const today = format(new Date(), "yyyy-MM-dd");
  return (
    <>
      {!week && <Button size="small" onClick={() => setAllHours(v => !v)} aria-pressed={allHours}>
        {allHours ? "Working hours" : "Show all 24 hours"}
      </Button>}
      <TableContainer component={Paper} variant="outlined" tabIndex={0} role="region"
        aria-label={week ? "Team week schedule" : "Team day timeline"}
        sx={{ maxHeight: "min(75vh, 920px)", minHeight: 200, overscrollBehaviorX: "contain" }}>
        <Table stickyHeader size="small" sx={{ tableLayout: "fixed",
          minWidth: labelWidth + (week ? dates.length : hours.length) * widths,
          "& .MuiTableCell-root": { p: compact ? 0.65 : 1, borderRight: 1, borderColor: "divider" } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ ...sticky, top: 0, left: 0, zIndex: 4, width: labelWidth, fontWeight: 700 }}>
                Employee
              </TableCell>
              {week ? dates.map((date, index) => (
                <TableCell key={date} sx={{ fontWeight: 700, color: date === today ? "primary.main" : "text.primary" }}>
                  {displayDate(date)}
                  <Typography color="text.secondary" fontSize={12}>
                    {rows.filter(row => row.cells[index].shifts.some(({ event }) =>
                      !event.extendedProps.timeOff && event.extendedProps.hours != null &&
                      workStatus.has(event.extendedProps.status))).length} scheduled
                  </Typography>
                </TableCell>
              )) : (
                <TableCell sx={{ p: "0 !important" }}>
                  <Stack direction="row">
                    {hours.map(hour => <Box key={hour} sx={{ width: widths, flexShrink: 0, pl: 1, py: 1.5, fontWeight: 700 }}>
                      {String(hour).padStart(2, "0")}:00
                    </Box>)}
                  </Stack>
                </TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(row => (
              <TableRow key={row.employee.id}>
                <TableCell component="th" scope="row" sx={{ ...sticky, left: 0, zIndex: 1 }}>
                  <Employee row={row} compact={compact} week={week} />
                </TableCell>
                {dates.map((date, index) => (
                  <TableCell key={date} data-employee={row.employee.id} data-shift-date={date}
                    sx={{ verticalAlign: "top",
                    ...(drag?.preview?.target?.dataset.employee === String(row.employee.id) &&
                      drag.preview.target.dataset.shiftDate === date && {
                        outline: "2px solid", outlineOffset: -2,
                        outlineColor: drag.preview.proposal ? "primary.main" : "error.main",
                        bgcolor: "action.hover",
                      }),
                    ...(timeline && { p: "0 !important", backgroundImage: theme =>
                      `repeating-linear-gradient(to right, transparent 0 ${widths - 1}px, ${theme.palette.divider} ${widths - 1}px ${widths}px)` }),
                  }}>
                    <Cell row={row} date={date} index={index} compact={compact} timeline={timeline}
                      onEdit={onEdit} onAssign={onAssign} drag={drag} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}

export default function TeamSchedule({ search = "", date, view, compact, employees, events, availability, onEdit, onAssign, onDate, loading, error, onMove }) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const week = view === "week" && !phone;
  const drag = useShiftDrag(onMove, employees);
  const dates = useMemo(() => teamDates(date, week), [date, week]);
  const rows = useMemo(() => scheduleRows({ employees, dates, events, availability, search }),
    [employees, dates, events, availability, search]);
  const first = dates[0];
  const last = dates[dates.length - 1];
  const move = step => onDate(format(addDays(parseISO(date), step * (week ? 7 : 1)), "yyyy-MM-dd"));
  const scheduled = rows.filter(row => row.scheduled).length;
  const leave = rows.filter(row => row.leave).length;
  const hours = rows.reduce((sum, row) => sum + row.hours, 0);
  return (
    <Stack spacing={1.5} sx={{ mb: 3, minWidth: 0 }}>
      <Stack direction="row" alignItems="center" gap={1} useFlexGap flexWrap="wrap">
        <IconButton data-shift-week={week ? -1 : undefined} aria-label={week ? "Previous week" : "Previous day"} onClick={() => move(-1)}><ChevronLeft /></IconButton>
        <Typography fontWeight={700} sx={{ fontSize: { xs: 14, sm: 17 } }} aria-live="polite">
          {displayDate(first)}{week && " – " + displayDate(last)}, {last.slice(0, 4)}
        </Typography>
        <IconButton data-shift-week={week ? 1 : undefined} aria-label={week ? "Next week" : "Next day"} onClick={() => move(1)}><ChevronRight /></IconButton>
        <Button onClick={() => onDate(format(new Date(), "yyyy-MM-dd"))}>Today</Button>
        <TextField type="date" size="small" value={date} inputProps={{ "aria-label": "Schedule date" }}
          onChange={e => { if (e.target.value) onDate(e.target.value); }} />
      </Stack>
      <DragPreview preview={drag.preview} />
      {phone && view === "week" && (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.5 }}>
          {teamDates(date, true).map(day => (
            <Button key={day} aria-label={displayDate(day)} aria-pressed={day === date}
              variant={day === date ? "contained" : "text"} onClick={() => onDate(day)}
              sx={{ px: 0, minWidth: 0, minHeight: 48, lineHeight: 1.35, fontSize: 12, textTransform: "none" }}>
              {format(parseISO(day), "EEE")}<br />{Number(day.slice(-2))}
            </Button>
          ))}
        </Box>
      )}
      {loading ? <Typography role="status">Loading schedule…</Typography> : error ?
        <Typography color="error" role="alert">Schedule unavailable. Use Refresh to try again.</Typography> : !rows.length ?
          <Typography color="text.secondary">{search ? "No matching employees." : "No employees in this selection."}</Typography> : (
        <>
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={1.5} alignItems="center">
            <Typography fontWeight={700} fontSize={14}>{scheduled} of {rows.length} scheduled</Typography>
            {week && <Typography fontSize={14}>{hours.toFixed(1)} scheduled hours · shifts starting this week</Typography>}
            {leave > 0 && <Typography fontSize={14}>{leave} with shift-linked leave</Typography>}
            <Typography fontSize={13} color="text.secondary">Employee local time</Typography>
          </Stack>
          <Typography fontSize={13} color="text.secondary">
            {week && "Scheduled hours include the full shift before breaks. Worked and payable hours may differ. "}
            Empty cells show no matching shift. Check availability and leave before assigning.
            {!phone && onMove && " Drag a shift to preview a change. Click it to edit."}
          </Typography>
          {phone ? rows.map(row => (
            <Paper key={row.employee.id} variant="outlined" sx={{ p: compact ? 1 : 1.5 }}>
              <Stack spacing={1}>
                <Employee row={row} compact={compact} />
                <Cell row={row} date={date} index={0} compact={compact} onEdit={onEdit} onAssign={onAssign} />
              </Stack>
            </Paper>
          )) : <ScheduleGrid dates={dates} rows={rows} compact={compact} onEdit={onEdit} onAssign={onAssign} drag={onMove ? drag : null} />}
        </>
      )}
    </Stack>
  );
}
