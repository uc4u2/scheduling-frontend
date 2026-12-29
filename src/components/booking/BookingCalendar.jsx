import { useBookingDialog, sheet, summaryPanel, toolbar, useEventPalette, eventStatus, statusLabel } from "../signature/BookingSurfaces";
import React, { useEffect, useMemo, useRef, useState } from "react";
import TeamCalendar from "./TeamCalendar";
import { canBlockInterval, countBookings, groupOverlaps } from "./calendarPresentation";
import FullCalendar from "@fullcalendar/react";
import moment from "moment-timezone";
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Drawer,
  IconButton, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery,
} from "@mui/material";
import ChevronLeft from "@mui/icons-material/ChevronLeft";
import ChevronRight from "@mui/icons-material/ChevronRight";
import CalendarToday from "@mui/icons-material/CalendarToday";
import { calendarDateKey } from "../../utils/bookingCheckout";
import { getAuthedCompanyId } from "../../utils/authedCompany";

const views = { timeGridDay: "Day", timeGridWeek: "Week", dayGridMonth: "Month" };
const customer = ({ extendedProps: p }) => p.__kind === "appointment" || p.slotKind === "client_booking";
const available = ({ extendedProps: p }) => !p.booked && !p.protected &&
  (p.slotKind === "available" || p.__kind === "availability");

export function EventLabel({ event, zone, artist, compact, signature }) {
  const p = event.extendedProps;
  const start = moment.tz(event.start, zone);
  const end = moment.tz(event.end, zone);
  const time = `${start.format(start.format("A") === end.format("A") ? "h:mm" : "h:mm A")}–${end.format("h:mm A")}`;
  const booked = customer(event);
  const name = booked && !(p.appointment_ids?.length > 1) && (p.bookingMeta?.client?.full_name || p.candidate_name);
  const service = booked ? p.service_name || p.bookingMeta?.service?.name : "";
  const title = p.appointment_ids?.length > 1 ? `${p.appointment_ids.length} appointments` :
    booked ? name || service || "Appointment" : p.slotKind === "meeting" ? p.meeting_title || event.title : event.title;
  const status = signature && statusLabel[eventStatus(p)];
  const label = status ? title + " · " + status : title;
  if (compact) {
    const line = { whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" };
    return <Box sx={{ px: 0.5, fontSize: signature ? 13 : 12, lineHeight: "14px" }}>
      <Box sx={{ ...line, fontWeight: 700 }}>{label}</Box>
      {compact === "double" && <Box sx={line}>{[name && service, time].filter(Boolean).join(" · ")}</Box>}
    </Box>;
  }
  return (
    <Box sx={{ minWidth: 0, py: 0.25, px: 0.5, lineHeight: 1.25, overflowWrap: "anywhere" }}>
      <Box sx={{ fontSize: signature ? 14 : 13, fontWeight: 700 }}>{label}</Box>
      <Box sx={{ fontSize: signature ? 13 : 12 }}>{[name && service, time].filter(Boolean).join(" · ")}
        {artist && <> · <span>{artist}</span></>}
      </Box>
    </Box>
  );
}

function useCalendarPreference(surface, permissions, valid, fallback) {
  const employee = permissions?.employee_id;
  const company = permissions?.company_id || getAuthedCompanyId({ allowQuery: false, devDefault: null });
  const key = employee && company ? `booking-calendar:${company}:${employee}:${surface}` : null;
  const [selection, setSelection] = useState(null);
  let saved;
  try {
    saved = key && localStorage.getItem(key);
  } catch {
    // Storage may be disabled in a private browser.
  }
  const preferred = selection?.key === key ? selection.view : saved;
  const view = valid(preferred) ? preferred : fallback;
  const change = value => {
    if (!valid(value)) return;
    setSelection({ key, view: value });
    try {
      if (key) localStorage.setItem(key, value);
    } catch {
      // The current tab can still remember the selection.
    }
  };
  return [view, change];
}

export function useCalendarView(surface, permissions, mobile) {
  return useCalendarPreference(surface, permissions,
    value => Object.hasOwn(views, value) || (surface === "team" && value === "team"),
    mobile ? "timeGridDay" : "dayGridMonth");
}

export function initialScroll(events, date, zone, now = new Date(), workingStart = "08:00") {
  const today = calendarDateKey(now, zone) === date;
  const relevant = events.filter(event => calendarDateKey(event.start, zone) === date &&
    (!today || Date.parse(event.end) > +now)).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const first = relevant.find(customer) || relevant.find(available);
  if (!first) return workingStart + ":00";
  const start = moment.tz(first.start, zone);
  const minutes = Math.max(0, start.hours() * 60 + start.minutes() - 30);
  return moment.utc().startOf("day").add(minutes, "minutes").format("HH:mm:ss");
}

export function CalendarPanel({ mobile, title, onClose, children }) {
  const dialog = useBookingDialog();
  const content = (
    <>
      <DialogTitle id="calendar-action-title">{title}</DialogTitle>
      <DialogContent dividers>{children}</DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </>
  );
  return mobile ? (
    <Drawer open anchor="bottom" onClose={onClose} sx={{ zIndex: theme => theme.zIndex.modal + 1 }}
      PaperProps={{ role: "dialog", "aria-labelledby": "calendar-action-title",
        sx: { ...(dialog && sheet), maxHeight: "85dvh", borderRadius: "16px 16px 0 0", pb: "env(safe-area-inset-bottom)" } }}>
      {content}
    </Drawer>
  ) : (
    <Dialog sx={dialog} open fullWidth maxWidth="xs" aria-labelledby="calendar-action-title" onClose={onClose}>
      {content}
    </Dialog>
  );
}

export function SlotActions({ slot, mobile, artist, onClose, onEdit, onDelete, onMeeting, onAdd, onBlock, onBook }) {
  const dialog = useBookingDialog();
  const [confirm, setConfirm] = useState(false);
  const displayTime = value => moment(value, "HH:mm").format("h:mm A");
  return (
    <CalendarPanel mobile={mobile} title={slot.blocked ? "Blocked time" : slot.empty ? "Selected time" : slot.booked ? "Reserved time" : slot.protected ? "Protected slot" : "Available time"} onClose={onClose}>
      <Stack spacing={1.5}>
        {artist && <Typography fontWeight={700} sx={dialog ? summaryPanel : undefined}>{artist}</Typography>}
        <Typography>{moment(slot.localDate).format("ddd, MMM D, YYYY")} · {displayTime(slot.startHH)}{slot.endHH && ` – ${displayTime(slot.endHH)}`}</Typography>
        <Typography variant="body2" color="text.secondary">{slot.tz}</Typography>
        {slot.booked && <Typography>{slot.service_name || slot.meeting_title || "This time is reserved."}</Typography>}
        {slot.protected && !slot.blocked && <Typography>This slot is protected by a booking or a manager. Contact your manager to change it.</Typography>}
        {!slot.empty && !slot.booked && !slot.protected && !onEdit && <Typography>Editing this slot is unavailable.</Typography>}
        {onBook && <Button variant="contained" onClick={onBook}>Book appointment</Button>}
        {onEdit && <Button variant={onBook ? "outlined" : "contained"} onClick={onEdit}>Edit availability</Button>}
        {onBlock && canBlockInterval(slot) && <Button variant="outlined" onClick={onBlock}>Block time</Button>}
        {onMeeting && <Button variant="outlined" onClick={onMeeting}>Add meeting</Button>}
        {onAdd && <Button variant="contained" onClick={onAdd}>Add availability</Button>}
        {onDelete && <Button color="error" onClick={() => setConfirm(true)}>Delete availability</Button>}
      </Stack>
      {confirm && <DeleteSlotDialog onClose={() => setConfirm(false)} onDelete={onDelete}/>}
    </CalendarPanel>
  );
}

export function DeleteSlotDialog({ onClose, onDelete }) {
  const dialog = useBookingDialog();
  return (
    <Dialog open onClose={onClose} sx={{ ...dialog, zIndex: theme => theme.zIndex.modal + 2 }} aria-labelledby="confirm-slot-delete">
      <DialogTitle id="confirm-slot-delete">Delete this availability?</DialogTitle>
      <DialogContent>This removes the selected free slot from your booking calendar.</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" onClick={onDelete}>Delete slot</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function BookingCalendar({ calendarRef, props, mobile, view, changeView, date, selectDate, ready, workingStart, artist, team, failed, onMismatch }) {
  const { events, timeZone: zone, eventClick, weekends } = props;
  const palette = useEventPalette();
  const signature = Boolean(palette);
  const touch = useRef(null);
  const paint = event => palette?.[eventStatus(event.extendedProps)] || event;
  const eventIdentity = event => {
    const p = event.extendedProps;
    return [event.id, p.recruiter_id, p.availability_id, p.appointment_id, p.appointment_ids,
      +new Date(event.start), +new Date(event.end)].join("|");
  };
  const teamView = Boolean(team && view === "team");
  const [density, setDensity] = useCalendarPreference("team-density", team?.permissions,
    value => ["Compact", "Standard", "Comfortable"].includes(value), "Standard");
  const teamGrid = useRef(null);
  const [overlap, setOverlap] = useState(null);
  const calendarEvents = useMemo(() => {
    const rows = mobile && view === "timeGridDay" ? groupOverlaps(events) : events;
    return palette ? rows.map(event => ({ ...event, ...palette[eventStatus(event.extendedProps)] })) : rows;
  }, [events, mobile, view, palette]);
  const openEvent = (event, click) => {
    const started = touch.current;
    touch.current = null;
    if (started && click?.detail && started !== eventIdentity(event)) {
      onMismatch?.();
      return;
    }
    const group = event.extendedProps.overlapGroup;
    if (group) setOverlap(group);
    else {
      setOverlap(null);
      eventClick({ event: { ...event, start: new Date(event.start), end: new Date(event.end) } });
    }
  };
  const month = view === "dayGridMonth";
  const week = view === "timeGridWeek";
  const narrow = useMediaQuery("(max-width: 1199px)");
  const agendaWeek = week && (mobile || (signature && narrow));
  const today = calendarDateKey(new Date(), zone);
  const day = moment(date);
  const start = day.clone().startOf("week");
  const days = Array.from({ length: 7 }, (_, i) => start.clone().add(i, "days"))
    .filter(d => weekends || ![0, 6].includes(d.day()));
  const byDay = useMemo(() => {
    const groups = new Map();
    events.forEach(event => {
      const key = calendarDateKey(event.start, zone);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    });
    groups.forEach(list => list.sort((a, b) => Date.parse(a.start) - Date.parse(b.start)));
    return groups;
  }, [events, zone]);

  const [showPicker, setShowPicker] = useState(false);

  const position = `${view}:${date}:${zone}:${mobile}`;
  const active = useRef(null);
  useEffect(() => {
    const api = calendarRef.current?.getApi?.();
    if (teamView || agendaWeek) {
      active.current = null;
      return;
    }
    if (!api || !ready || active.current === position) return;
    if (api.view?.type !== view) api.changeView(view, date);
    else if (calendarDateKey(api.getDate?.(), zone) !== date) api.gotoDate?.(date);
    if (month) {
      active.current = position;
      return;
    }
    let frame;
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        active.current = position;
        api.updateSize?.();
        api.scrollToTime?.(initialScroll(events, date, zone, new Date(), workingStart));
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [agendaWeek, calendarRef, date, events, mobile, month, position, ready, teamView, view, workingStart, zone]);

  const move = step => selectDate(day.clone().add(step, month ? "month" : week ? "week" : "day").format("YYYY-MM-DD"));
  const selectDay = key => {
    selectDate(key);

  };
  const renderList = items => {
    return (
      <Stack spacing={0.75}>
        {!items.length && !(signature && (!ready || failed)) &&
          <Typography variant="body2" color="text.secondary">No events</Typography>}
        {items.map(event => (
          <Button key={event.id} variant="outlined" fullWidth
            sx={{ justifyContent: "start", textAlign: "left", py: 1, minHeight: 44, textTransform: "none",
              borderInlineStartWidth: 4, borderColor: paint(event).borderColor, color: "text.primary",
              bgcolor: paint(event).backgroundColor, overflowWrap: "anywhere" }}
            onPointerDown={e => { touch.current = e.pointerType === "touch" ? eventIdentity(event) : null; }}
            onPointerCancel={() => { touch.current = null; }}
            onClick={e => openEvent(event, e)}>
            <Box sx={signature ? { minWidth: 0, fontWeight: 500 } : undefined}>
              <EventLabel event={event} zone={zone} artist={artist?.(event.extendedProps)} signature={signature}/>
            </Box>
          </Button>
        ))}
      </Stack>
    );
  };

  const monthCell = info => {
    const key = calendarDateKey(info.date, zone);
    const items = signature && (!ready || failed) ? [] : byDay.get(key) || [];
    const count = countBookings(items);
    const free = items.some(available);
    const other = items.filter(event => !customer(event) && !available(event)).length;
    const status = [count && `${count} appointments`, free && "Available", other && `${other} other events`].filter(Boolean);
    return (
      <Box component="button" type="button" aria-label={`${moment(key).format("MMMM D, YYYY")}: ${signature && (!ready || failed) ? "Unavailable" : status.join(", ") || "No events"}`}
        aria-pressed={key === date} onClick={e => { e.stopPropagation(); selectDay(key); }}
        sx={{ width: "100%", minHeight: 42, background: "transparent", color: "inherit", border: 0,
          cursor: "pointer", p: 0, fontSize: 13, fontWeight: 600 }}>
        {info.dayNumberText}
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0.5, minHeight: 16 }}>
          {count > 0 && <Box sx={{ fontSize: 12, color: "primary.dark" }}>{count}</Box>}
          {free && <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "success.dark" }}/>}
          {other > 0 && <Box sx={{ width: 6, height: 6, bgcolor: "text.secondary" }}/>}
        </Box>
      </Box>
    );
  };

  return (
    <Box sx={{ minWidth: 0, "--fc-today-bg-color": "transparent", ".fc .fc-event": { cursor: "pointer" },
      ".fc .fc-col-header-cell-cushion": { fontSize: mobile ? 12 : undefined, px: 0.25 },
      ".fc .fc-daygrid-day-top": { width: "100%" },
      ".fc .fc-daygrid-day-number": { width: mobile && month ? "100%" : "auto", p: mobile ? 0 : undefined },
      ".fc .calendar-selected": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
      ".fc .fc-timegrid-slot": { height: mobile ? 36 : undefined },
      ".fc .fc-timegrid-col.fc-day-today": { backgroundColor: "background.paper" },
      ".fc .fc-daygrid-day.fc-day-today .fc-daygrid-day-frame": { backgroundColor: "action.selected" },
      ".fc .fc-timegrid-now-indicator-line": { zIndex: 1, pointerEvents: "none" },
      ".fc .fc-timegrid-col-events": { zIndex: 2 },
      ".fc .fc-timegrid-event": { borderLeftWidth: 4, borderRadius: "5px" },
      ".fc .fc-timegrid-event .fc-event-main": { overflow: "hidden" },
      ".fc .fc-daygrid-day-frame": { minHeight: mobile ? "44px !important" : undefined, backgroundColor: "background.paper" },
      ".fc .fc-daygrid-day-events": { display: mobile && month ? "none" : undefined },

      ".fc .fc-scroller-liquid-absolute": { overscrollBehaviorY: "contain" },
      ".fc .fc-timegrid-slot-label-cushion": { fontSize: 11, whiteSpace: "nowrap" } }}>
      <Stack direction={{ xs: "column", md: "row" }} alignItems="stretch" spacing={0.5}
        sx={{ ...(signature && toolbar), mb: 0.75 }}>
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, value) => changeView(value)}
          aria-label="Calendar view" sx={{ "& button": { flex: 1, minHeight: 40, px: team ? 0.5 : 2, textTransform: "none" } }}>
          {Object.entries(team ? { ...views, team: "Team" } : views).map(([key, label]) => <ToggleButton key={key} value={key}>{label}</ToggleButton>)}
        </ToggleButtonGroup>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flex={1}
          sx={signature ? { flexWrap: "wrap", rowGap: 0.5, justifyContent: { md: "flex-end" },
            columnGap: { md: 1.5 }, "& .MuiIconButton-root": { minWidth: 36, px: 0.5 } } : undefined}>
          <IconButton aria-label="Previous" onClick={() => move(-1)}><ChevronLeft/></IconButton>
          <Typography fontWeight={700} variant="body2" aria-live="polite" sx={{ fontSize: { xs: 13, sm: 15 }, textAlign: "center", ...(signature && { minWidth: { md: 175 } }) }}>
            {month ? day.format("MMMM YYYY") : week ? `${start.format("MMM D")} – ${days[days.length - 1].format("MMM D")}` : day.format(mobile ? "ddd, MMM D" : "ddd, MMM D, YYYY")}
          </Typography>
          <IconButton aria-label="Next" onClick={() => move(1)}><ChevronRight/></IconButton>
          <Button size="small" sx={{ minWidth: 0, px: 0.5 }} onClick={() => selectDate(today)}>Today</Button>
          <IconButton aria-label="Choose date" aria-expanded={showPicker} onClick={() => setShowPicker(!showPicker)}>
            <CalendarToday fontSize="small" color="primary"/>
          </IconButton>
          {!month && date === today && !agendaWeek && !(mobile && teamView) && <Button size="small" sx={{ minWidth: 0, px: 0.5 }}
            onClick={() => {
              if (teamView) teamGrid.current?.scrollToNow();
              else calendarRef.current?.getApi()?.scrollToTime(moment.tz(zone).subtract(15, "minutes").format("HH:mm:ss"));
            }}>Now</Button>}
        </Stack>
      </Stack>
      {signature && !ready && <Skeleton variant="rounded" height={48} aria-label="Loading calendar" />}
      {showPicker && <Box component="input" type="date" aria-label="Calendar date" value={date}
        onChange={e => {
          if (e.target.value) selectDate(e.target.value);
        }}
        sx={{ display: "block", mx: "auto", mb: 1, p: 1, border: "1px solid", borderColor: "divider",
          color: "text.primary", bgcolor: "background.paper", borderRadius: 1, fontSize: 16 }}/>}
      {mobile && !teamView && !month && !week && <Stack direction="row" spacing={0.25} sx={{ mb: 0.75 }}>
        {days.map(d => <Button key={d.format("YYYY-MM-DD")} size="small" aria-label={d.format("dddd, MMMM D")}
          aria-pressed={d.isSame(day, "day")} onClick={() => selectDate(d.format("YYYY-MM-DD"))}
          variant={d.isSame(day, "day") ? "contained" : "text"}
          sx={{ flex: 1, minWidth: 0, px: 0, py: 0.5, lineHeight: 1.25, flexDirection: "column", textTransform: "none" }}>
          {d.format("ddd")}<strong>{d.format("D")}</strong>
        </Button>)}
      </Stack>}
      {teamView ? (
        <TeamCalendar date={date} zone={zone} events={team.events} team={team} mobile={mobile}
          gridActions={teamGrid} density={density} setDensity={setDensity} ready={ready} initialScroll={initialScroll}
          onSelect={team.onSelect} renderList={renderList} onEvent={openEvent}
          palette={palette} failed={failed}
          renderLabel={(event, compact) => <EventLabel event={event} zone={zone} compact={compact} signature={signature}/>}/>
      ) : agendaWeek ? (
        <Stack spacing={1.25}>
          {days.map(d => {
            const key = d.format("YYYY-MM-DD");
            const entries = byDay.get(key) || [];
            const count = countBookings(entries);
            return <Box key={key}>
            <Button onClick={() => { selectDate(d.format("YYYY-MM-DD")); changeView("timeGridDay"); }}
              sx={{ textTransform: "none", fontWeight: 700, justifyContent: "space-between", minHeight: 40 }} fullWidth>
              {d.format("ddd, MMM D")} <Typography variant="caption" color="text.secondary">
                {signature && (!ready || failed) ? null : entries.length ? `${count} appointment${count === 1 ? "" : "s"}` : "No events"}
              </Typography>
            </Button>
            {entries.length > 0 && renderList(entries)}
          </Box>;
          })}
        </Stack>
      ) : (
        <FullCalendar ref={calendarRef} {...props} initialDate={date} initialView={view}
          headerToolbar={false} navLinks={false}
          allDaySlot={events.some(event => event.allDay)}
          dayHeaders={month || week || !mobile} scrollTimeReset={false} eventInteractive
          expandRows={!(mobile && month)} eventMinHeight={signature ? 0 : mobile ? 30 : 24}
          dayHeaderFormat={mobile ? { weekday: "short" } : undefined}
          height={month ? (mobile ? "auto" : 540) : mobile ? "max(350px, calc(100dvh - 242px))" : 700}
          events={mobile && month ? [] : calendarEvents}
          eventClick={info => info.event.extendedProps.overlapGroup ? openEvent(info.event) : eventClick(info)}
          eventContent={info => info.event.extendedProps.overlapGroup || signature ?
            <EventLabel event={info.event} zone={zone} signature={signature}
              artist={artist?.(info.event.extendedProps)} /> : props.eventContent(info)}
          dayCellContent={mobile && month ? monthCell : undefined}
          dayCellClassNames={info => calendarDateKey(info.date, zone) === date ? ["calendar-selected"] : []}
          dateClick={info => mobile && month ? selectDay(info.dateStr.slice(0, 10)) : props.dateClick(info)}/>
      )}
      {overlap && <CalendarPanel mobile={mobile} title={countBookings(overlap) === overlap.length ? `${overlap.length} appointments` : `${overlap.length} events`}
        onClose={() => setOverlap(null)}>{renderList(overlap)}</CalendarPanel>}
      {mobile && month && (
        <Box sx={{ mt: 1 }}>
          <Typography variant="caption" color="text.secondary">Number of appointments · Green dot for availability · Square for other events</Typography>
          <Typography fontWeight={700} sx={{ my: 1 }}>{day.format("dddd, MMM D")}
            {(!signature || (ready && !failed)) && <> · {countBookings(byDay.get(date) || [])} appointments</>}
          </Typography>
          {renderList(byDay.get(date) || [])}
        </Box>
      )}
    </Box>
  );
}
