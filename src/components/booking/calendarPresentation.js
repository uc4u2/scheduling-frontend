import moment from "moment-timezone";

export function durationLabel(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const parts = [];
  if (hours) parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (remainder || !hours) parts.push(`${remainder} min`);
  return parts.join(" ");
}

export function canBlockInterval(slot) {
  return slot.block_time_supported !== false && (!slot.mode || slot.mode === "one_to_one") &&
    Number(slot.capacity ?? 1) === 1 && !Number(slot.booked_count);
}

export function countBookings(events) {
  const ids = new Set();
  for (const { id, extendedProps: props } of events) {
    if (props.__kind !== "appointment" && props.slotKind !== "client_booking") continue;
    const bookings = props.appointment_ids?.length ? props.appointment_ids : [props.appointment_id ?? id];
    for (const booking of bookings) ids.add(String(booking));
  }
  return ids.size;
}

// The feed can contain fragmented, overlapping and partially filled group slots.
// Sum only confirmed free intervals, clipped to the displayed local day.
export function availableMinutes(events, start, end) {
  const busy = events.filter(event => event.extendedProps.slotKind !== "available" ||
    event.extendedProps.protected || event.extendedProps.booked || event.extendedProps.blocked);
  const free = events.filter(event => event.extendedProps.slotKind === "available" &&
    !event.extendedProps.protected && !event.extendedProps.booked && !event.extendedProps.blocked &&
    event.extendedProps.mode !== "group" && Number(event.extendedProps.capacity ?? 1) === 1 &&
    !Number(event.extendedProps.booked_count));
  // A conflicting feed cannot support a reliable free-hours total.
  if (free.some(slot => busy.some(event =>
    Date.parse(event.start) < Date.parse(slot.end) && Date.parse(event.end) > Date.parse(slot.start)
  ))) return null;
  let minutes = 0;
  let cursor = +start;
  for (const event of free) {
    const from = Math.max(cursor, Date.parse(event.start));
    const to = Math.min(+end, Date.parse(event.end));
    if (to > from) {
      minutes += (to - from) / 60000;
      cursor = to;
    }
  }
  return Number.isInteger(minutes) ? minutes : null;
}

export function teamColumns(artists, rows, { query, selected, activeOnly }) {
  const byArtist = new Map();
  for (const row of rows) {
    const key = String(row.extendedProps.recruiter_id);
    if (!byArtist.has(key)) byArtist.set(key, []);
    byArtist.get(key).push(row);
  }
  const term = query.trim().toLocaleLowerCase();
  return artists.filter(({ id, name }) =>
    (!selected.length || selected.includes(String(id))) &&
    (!activeOnly || byArtist.has(String(id))) &&
    name.toLocaleLowerCase().includes(term)
  ).map(artist => ({ ...artist, items: byArtist.get(String(artist.id)) || [] }));
}

// A chain of touching appointments stays separate. Only compress actual congestion.
export function groupOverlaps(events, threshold = 3) {
  const sorted = [...events].sort((a, b) => +new Date(a.start) - +new Date(b.start));
  const result = [];
  let group = [];
  let ends = [];
  let peak = 0;
  let end = 0;
  const flush = () => {
    if (peak >= threshold) {
      const count = countBookings(group);
      const title = count === group.length ? `${count} appointments` :
        `${group.length} events${count ? ` · ${count} appointments` : ""}`;
      result.push({
        ...group[0], id: `overlap-${group[0].id}`, end: new Date(end), title,
        classNames: ["dense-calendar-group"],
        extendedProps: { overlapGroup: group },
      });
    } else result.push(...group);
    group = [];
    peak = 0;
  };
  for (const event of sorted) {
    const start = +new Date(event.start);
    const stop = +new Date(event.end);
    if (group.length && start >= end) flush();
    ends = ends.filter(value => value > start);
    ends.push(stop);
    peak = Math.max(peak, ends.length);
    end = Math.max(stop, ...ends);
    group.push(event);
  }
  if (group.length) flush();
  return result;
}

// The team feed merges adjacent reservations. Separate only when the authorized
// catalogue supplies exact instants for every member on the same artist.
export function individualAppointments(events, catalogue) {
  return events.flatMap(event => {
    const props = event.extendedProps;
    const ids = props.appointment_ids || [];
    if (!ids.length) return [event];
    const bookings = ids.map(id => catalogue.get(String(id)));
    if (bookings.some(b => !b || String(b.recruiter?.id) !== String(props.recruiter_id) ||
      !(Date.parse(b.start_iso_local) < Date.parse(b.end_iso_local)))) return [event];
    return bookings.map(booking => ({
      ...event, id: `visit-${booking.id}`, start: booking.start_iso_local, end: booking.end_iso_local,
      extendedProps: {
        ...props, appointment_ids: [booking.id], bookingMeta: booking, service_name: booking.service?.name,
        start: booking.start_iso_local, end: booking.end_iso_local,
        candidate_name: "", candidate_email: "", meeting_link: "", notes: "",
        date: booking.local_date, start_time: booking.local_start_time, end_time: booking.local_end_time,
        timezone: booking.appointment_timezone || props.timezone,
      },
    }));
  });
}

export function teamDay(events, date, zone) {
  const start = moment.tz(date, zone).startOf("day");
  const end = start.clone().add(1, "day");
  const rows = events.filter(e => Date.parse(e.start) < +end && Date.parse(e.end) > +start)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return { start, end, rows };
}
