import React, { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Autocomplete, Avatar, Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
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

export default function TeamCalendar({ date, zone, events, team, mobile, onSelect, renderList, renderLabel, onEvent,
  density, setDensity, gridActions, ready, initialScroll, palette, failed }) {
  const [from, setFrom] = useState(8);
  const [until, setUntil] = useState(18);
  const [activeOnly, setActiveOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState([]);
  const grid = useRef(null);
  const position = useRef(null);
  const { rows, start, end } = useMemo(() => teamDay(events, date, zone), [date, zone, events]);
  const selectedIds = useMemo(() => selected.filter(id =>
    team.artists.some(artist => String(artist.id) === id)), [team.artists, selected]);
  const columns = useMemo(() => teamColumns(team.artists, rows, { query, selected: selectedIds, activeOnly })
    .filter(artist => team.selected === "all" || String(artist.id) === String(team.selected)),
    [team.artists, rows, query, selectedIds, activeOnly, team.selected]);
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
    if (!grid.current || !ready) return;
    const key = [date, zone, team.selected, columns.map(c => c.id).join(",")].join(":");
    if (position.current?.key !== key) {
      const at = initialScroll(visible, date, zone, new Date(), String(from).padStart(2, "0") + ":00");
      grid.current.scrollTop = offset(moment.tz(date + " " + at, zone));
    } else if (position.current.scale !== scale) {
      grid.current.scrollTop *= scale / position.current.scale;
    }
    position.current = { key, scale };
  });

  const selectArtist = value => {
    setSelected([]);
    setQuery("");
    onSelect(value);
  };
  const allArtists = { id: "all", name: "All Artists" };
  const mobileArtists = [allArtists, ...team.artists];
  const resetFilters = () => {
    setActiveOnly(false);
    setQuery("");
    selectArtist("all");
  };
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Stack direction="row" alignItems="center" spacing={1} useFlexGap flexWrap="wrap"
        sx={{ "& select": { minHeight: 36, color: "text.primary", bgcolor: "background.paper" },
          ...(palette && { py: 0.75, "& .MuiFormControlLabel-root": { m: 0 }, "& .MuiOutlinedInput-root": { borderRadius: 1.5 } }) }}>
        {mobile ? (
          <Autocomplete size="small" sx={{ flex: "1 1 120px", minWidth: 0 }}
            options={mobileArtists} getOptionLabel={artist => artist.name}
            isOptionEqualToValue={(a, b) => String(a.id) === String(b.id)}
            value={mobileArtists.find(artist => String(artist.id) === String(team.selected)) || allArtists}
            onChange={(_, artist) => selectArtist(artist?.id ?? "all")}
            renderInput={params => <TextField {...params} label="Artist" placeholder="Search artists"/>}/>
        ) : (
          <TextField size="small" select label="Artists" value={selectedIds} sx={{ width: 172 }}
            SelectProps={{ multiple: true, displayEmpty: true, renderValue: ids => ids.length ? `${ids.length} selected` : "All artists" }}
            InputLabelProps={{ shrink: true }} onChange={e => {
              onSelect("all");
              setSelected(e.target.value);
            }}>
            {team.artists.map(artist => <MenuItem key={artist.id} value={String(artist.id)}>
              <Checkbox checked={selectedIds.includes(String(artist.id))} size="small"/>{artist.name}
            </MenuItem>)}
          </TextField>
        )}
        {!mobile && <TextField size="small" label="Search artists" InputLabelProps={palette ? { shrink: true } : undefined} value={query} onChange={e => setQuery(e.target.value)}
          sx={{ width: palette ? 205 : 160 }}/>}
        <FormControlLabel control={<Checkbox size="small" checked={activeOnly} onChange={e => setActiveOnly(e.target.checked)}/>}
          label="With activity"/>
        {!mobile && (query || activeOnly || selectedIds.length > 0 || team.selected !== "all") &&
          <Button size="small" onClick={resetFilters}>Clear filters</Button>}
        {!mobile && <>
          <TextField select label="Density" size="small" value={density} onChange={e => setDensity(e.target.value)}
            sx={{ width: 160 }}>
            {Object.keys(densityScale).map(option => <MenuItem key={option} value={option}>{option}</MenuItem>)}
          </TextField>
          <Box component="details" sx={{ "& summary": { cursor: "pointer", color: "primary.main", fontSize: 14 } }}>
            <summary>Working hours</summary>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
              <HourChoice label="From" value={from} min={0} max={until - 1} onChange={setFrom}/>
              <HourChoice label="To" value={until} min={from + 1} max={24} onChange={setUntil}/>
              <Button size="small" onClick={() => { grid.current.scrollTop = top; }}>Go to hours</Button>
            </Stack>
          </Box>
        </>}
      </Stack>
      {palette && (!ready || failed) ? null : !columns.length ? <Stack alignItems="start">
        <Typography>No artists match these filters.</Typography>
        <Button onClick={resetFilters}>Clear artist filters</Button>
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
