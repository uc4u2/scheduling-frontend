import React, { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Avatar, Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { eventStatus, statusLabel } from "../signature/BookingSurfaces";
import LockOutlined from "@mui/icons-material/LockOutlined";
import moment from "moment-timezone";
import { availableMinutes, countBookings, durationLabel, groupOverlaps, teamColumns, teamDay } from "./calendarPresentation";

const densityScale = { Compact: 1, Standard: 1.5, Comfortable: 2 };
const hours = Array.from({ length: 25 }, (_, hour) => hour);

function HourChoice({ label, value, min, max, onChange }) {
  return (
    <label>{label}{" "}
      <select value={value} onChange={e => onChange(Number(e.target.value))}>
        {hours.filter(hour => hour >= min && hour <= max).map(hour =>
          <option key={hour} value={hour}>{hour === 24 ? "Midnight" : moment.utc().hour(hour).format("h A")}</option>)}
      </select>
    </label>
  );
}

function ArtistHeading({ artist, start, end, showFree }) {
  const count = countBookings(artist.items);
  const minutes = showFree && availableMinutes(artist.items, start, end);
  const initials = artist.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  return (
    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0 }}>
      <Avatar sx={{ bgcolor: "primary.main", width: 30, height: 30, fontSize: 12 }}>{initials}</Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700} noWrap title={artist.name}>{artist.name}</Typography>
        <Typography variant="caption" color="text.secondary">
          {count} appointment{count === 1 ? "" : "s"}{minutes > 0 && <> · {durationLabel(minutes)} free</>}
        </Typography>
      </Box>
    </Stack>
  );
}

function TeamEvent({ event, artist, zone, offset, height, renderLabel, onEvent, palette }) {
  const y = Math.max(0, offset(event.start));
  const size = Math.min(height, offset(event.end)) - y;
  const p = event.extendedProps;
  const summary = p.overlapGroup;
  const duration = durationLabel(Math.round((Date.parse(event.end) - Date.parse(event.start)) / 60000));
  const single = !summary && !(p.appointment_ids?.length > 1);
  const name = single && (p.bookingMeta?.client?.full_name || p.candidate_name);
  const service = single && (p.bookingMeta?.service?.name || p.service_name);
  const start = moment.tz(event.start, zone);
  const end = moment.tz(event.end, zone);
  const label = palette && statusLabel[eventStatus(p)];
  const description = [artist.name, event.title, name, service || (single && p.meeting_title), label,
    start.format("ddd, MMM D, h:mm A") + " – " + end.format(start.isSame(end, "day") ? "h:mm A" : "MMM D, h:mm A"),
    zone, duration, p.protected && !p.booked && "Protected"]
    .filter(Boolean).join(" · ");
  const color = palette?.[eventStatus(p)] || event;
  const locked = p.protected && !p.booked && !p.blocked;
  return (
    <Tooltip title={description} placement="right" arrow disableTouchListener>
    <Box component="button" type="button" aria-label={description}
      onClick={() => onEvent(event)}
      sx={{ position: "absolute", top: y, height: size, left: 2, right: 2, overflow: "hidden",
        textAlign: "left", cursor: "pointer", border: 0, borderLeft: "4px solid",
        borderColor: color.borderColor, bgcolor: color.backgroundColor, color: "text.primary",
        borderRadius: 0.75, p: 0, pr: locked && size >= 16 ? 2 : 0,
        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", zIndex: 1 } }}>
      {size >= 14 && renderLabel(event, size < 36 ? "single" : "double")}
      {locked && size >= 16 && <LockOutlined sx={{ position: "absolute", top: 2, right: 3, fontSize: 12 }}/>}
      {size >= 68 && !summary && <Typography variant="caption" sx={{ px: 0.5 }}>{duration}</Typography>}
    </Box>
    </Tooltip>
  );
}

export default function TeamCalendar({ date, zone, events, team, mobile, renderList, renderLabel, onEvent,
  density, setDensity, gridActions, ready, initialScroll, palette, failed }) {
  const [from, setFrom] = useState(8);
  const [until, setUntil] = useState(18);
  const [activeOnly, setActiveOnly] = useState(false);
  const grid = useRef(null);
  const position = useRef(null);
  const { rows, start, end } = useMemo(() => teamDay(events, date, zone), [date, zone, events]);
  const columns = useMemo(() => teamColumns(team.artists, rows, {
    query: team.query || "", selected: team.selectedIds || [], activeOnly,
  }).filter(artist => team.selected === "all" || String(artist.id) === String(team.selected)),
  [team.artists, rows, team.query, team.selectedIds, activeOnly, team.selected]);
  const visible = useMemo(() => columns.flatMap(artist => artist.items)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)), [columns]);
  const scale = densityScale[density];
  const height = end.diff(start, "minutes") * scale;
  const offset = value => (+new Date(value) - +start) / 60000 * scale;
  const hourMarks = [];
  for (const tick = start.clone(); tick.isBefore(end); tick.add(1, "hour")) hourMarks.push(tick.clone());
  const top = offset(start.clone().hour(from));
  const bottom = until === 24 ? height : offset(start.clone().hour(until));

  useImperativeHandle(gridActions, () => ({
    scrollToNow() {
      if (grid.current) grid.current.scrollTop = Math.max(0, offset(Date.now()) - 15 * scale);
    },
  }));

  useLayoutEffect(() => {
    const node = grid.current;
    if (!node || !ready) return;
    const key = [date, zone, team.selected, columns.map(c => c.id).join(",")].join(":");
    if (position.current?.key === key) {
      if (position.current.scale !== scale) node.scrollTop *= scale / position.current.scale;
      position.current.scale = scale;
      return;
    }
    // A dialog can mount the grid before it has a measurable viewport.
    // Only position once per visible roster and date, preserving manual scroll on refresh.
    const openAtWork = () => {
      if (!node.clientHeight || node.scrollHeight <= node.clientHeight) return;
      const at = initialScroll(visible, date, zone, new Date(), String(from).padStart(2, "0") + ":00");
      const target = moment.tz(date + " " + at, zone);
      const midnightAvailability = target.isSame(start) && visible.some(event =>
        !event.extendedProps.booked && event.extendedProps.slotKind === "available" &&
        +new Date(event.start) <= +start && +new Date(event.end) > +start.clone().hour(from));
      node.scrollTop = midnightAvailability ? top : offset(target);
      position.current = { key, scale };
      observer?.disconnect();
    };
    let observer;
    const frame = requestAnimationFrame(() => {
      openAtWork();
      if (position.current?.key !== key && typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(openAtWork);
        observer.observe(node);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  });

  const resetFilters = () => {
    setActiveOnly(false);
    team.clearFilters();
  };
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Box component="details" sx={{ "& summary": { cursor: "pointer", color: "primary.main", fontSize: 14, py: 0.5 },
        "& select": { minHeight: 36, color: "text.primary", bgcolor: "background.paper" } }}>
        <summary>Team options{activeOnly ? " · With activity" : ""}</summary>
        <Stack direction="row" alignItems="center" spacing={1} useFlexGap flexWrap="wrap">
          <FormControlLabel control={<Checkbox size="small" checked={activeOnly} onChange={e => setActiveOnly(e.target.checked)}/>}
            label="With activity"/>
          {!mobile && <>
            <TextField select label="Density" size="small" value={density} onChange={e => setDensity(e.target.value)}
              sx={{ width: 160 }}>
              {Object.keys(densityScale).map(option => <MenuItem key={option} value={option}>{option}</MenuItem>)}
            </TextField>
            <Box component="details">
              <summary>Working hours</summary>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
                <HourChoice label="From" value={from} min={0} max={until - 1} onChange={setFrom}/>
                <HourChoice label="To" value={until} min={from + 1} max={24} onChange={setUntil}/>
                <Button size="small" onClick={() => { if (grid.current) grid.current.scrollTop = top; }}>Go to hours</Button>
              </Stack>
            </Box>
          </>}
        </Stack>
      </Box>
      {(team.query || activeOnly || team.selectedIds?.length > 0 || team.selected !== "all") && (
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
          {team.query && <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>Showing matches for “{team.query}”</Typography>}
          <Button size="small" onClick={resetFilters}>Clear employee filters</Button>
        </Stack>
      )}
      {palette && (!ready || failed) ? null : !columns.length ? <Stack alignItems="start">
        <Typography>No employees match these filters.</Typography>
      </Stack> : mobile ? renderList(visible) : (
        <Box ref={grid} role="region" aria-label="Team calendar" tabIndex={0}
          sx={{ overflow: "auto", maxHeight: team.expanded ? "calc(100dvh - 225px)" : "max(320px, calc(100dvh - 292px))",
            border: 1, borderColor: "divider", display: "grid", gridTemplateColumns: `70px repeat(${columns.length}, minmax(186px, 1fr))`,
            bgcolor: "background.paper", overscrollBehavior: "contain" }}>
          {[{ id: "hours", name: "Time" }, ...columns].map(artist =>
            <Box key={artist.id} sx={{ position: "sticky", top: 0, left: artist.id === "hours" ? 0 : undefined,
              zIndex: artist.id === "hours" ? 4 : 2, bgcolor: "background.paper", fontWeight: 700,
              p: 1, borderBottom: 1, borderColor: "divider", ...(palette && { bgcolor: "background.default" }) }}>
              {artist.id === "hours" ? "Time" : <ArtistHeading artist={artist} start={start} end={end} showFree={team.showFree}/>}
            </Box>)}
          <Box sx={{ height, position: "sticky", left: 0, zIndex: 1, bgcolor: "background.paper" }}>
            {hourMarks.map(tick => <Typography key={+tick} variant="caption"
              sx={{ position: "absolute", top: offset(tick), left: 6 }}>
              {tick.format("h A")}{end.diff(start, "hours") > 24 && tick.hour() === 1 ? tick.format(" Z") : ""}
            </Typography>)}
          </Box>
          {columns.map(artist => (
            <Box key={artist.id} sx={{ height, position: "relative", borderLeft: 1, borderColor: "divider", bgcolor: "action.hover" }}>
              <Box sx={{ position: "absolute", top, height: bottom - top, width: "100%", bgcolor: "background.paper" }}/>
              {hourMarks.map(tick => <Box key={+tick} sx={{ position: "absolute", top: offset(tick),
                width: "100%", borderTop: 1, borderColor: "divider" }}/>)}
              {groupOverlaps(artist.items, 2).map(event => <TeamEvent key={event.id} event={event}
                artist={artist} zone={zone} offset={offset} height={height} renderLabel={renderLabel} onEvent={onEvent} palette={palette}/>)}
            </Box>
          ))}
        </Box>
      )}
    </Stack>
  );
}
