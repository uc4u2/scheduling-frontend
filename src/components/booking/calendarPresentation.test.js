import { availableMinutes, countBookings, durationLabel, groupOverlaps, individualAppointments, teamColumns, teamDay } from "./calendarPresentation";

const visit = (id, start, end) => ({
  id, start, end, extendedProps: { __kind: "appointment", appointment_id: id },
});

test("a dense group preserves all underlying appointment actions and excludes adjacent visits", () => {
  const events = Array.from({ length: 15 }, (_, i) => visit(i, "2027-01-20T14:00Z", "2027-01-20T15:00Z"));
  const next = visit(16, "2027-01-20T15:00Z", "2027-01-20T15:30Z");
  const [summary, separate] = groupOverlaps([...events, next]);
  expect(summary.title).toEqual("15 appointments");
  expect(summary.extendedProps.overlapGroup).toEqual(events);
  expect(separate).toBe(next);
});

test.each([5, 10, 15, 20, 30, 45, 60, 90, 120, 150])("preserves the %i-minute booking at the original instant", minutes => {
  const start = "2027-01-12T07:00:00-08:00";
  const end = new Date(Date.parse(start) + minutes * 60000).toISOString();
  const row = { id: 1, recruiter: { id: 10 }, start_iso_local: start, end_iso_local: end };
  const event = { id: "merged", extendedProps: { recruiter_id: 10, appointment_ids: [1] } };
  const [booking] = individualAppointments([event], new Map([["1", row]]));
  expect(booking.start).toEqual(start);
  expect(booking.end).toEqual(end);
  expect(teamDay([booking], "2027-01-12", "America/Toronto").rows).toEqual([booking]);
  expect(durationLabel(120)).toEqual("2 hours");
});

test("counts distinct bookings and unions only eligible free minutes within the local day", () => {
  const free = (start, end, flags = {}) => ({
    start, end, extendedProps: { slotKind: "available", ...flags },
  });
  const { start, end, rows } = teamDay([
    free("2027-01-12T04:00Z", "2027-01-12T06:00Z"),
    free("2027-01-12T05:30Z", "2027-01-12T07:00Z"),
    free("2027-01-12T07:00Z", "2027-01-12T08:00Z", { protected: true }),
    free("2027-01-12T08:00Z", "2027-01-12T09:00Z", { mode: "group" }),
    free("2027-01-12T09:00Z", "2027-01-12T10:00Z", { blocked: true }),
  ], "2027-01-12", "America/Toronto");
  expect(availableMinutes(rows, start, end)).toBe(120);
  const conflict = { ...visit(2, "2027-01-12T05:30Z", "2027-01-12T06:30Z"),
    extendedProps: { slotKind: "client_booking" } };
  expect(availableMinutes([...rows, conflict], start, end)).toBeNull();
  const booking = visit(1, "2027-01-12T11:00Z", "2027-01-12T12:00Z");
  expect(countBookings([booking, booking])).toBe(1);
});

test.each([1, 3, 5, 10, 20, 50])("filters %i artists without changing the underlying events", size => {
  const people = Array.from({ length: size }, (_, i) => ({ id: i, name: "Artist " + i }));
  const rows = [{ extendedProps: { recruiter_id: 0 } }];
  const all = { query: "", selected: [], activeOnly: false };
  expect(teamColumns(people, rows, all)).toHaveLength(size);
  expect(teamColumns(people, rows, { ...all, activeOnly: true })).toHaveLength(1);
  expect(teamColumns(people, rows, { ...all, query: "artist 0", selected: ["0"] })[0].items).toEqual(rows);
});

test("a missing or reassigned appointment never expands a stale block", () => {
  const event = { id: "merged", extendedProps: { recruiter_id: 10, appointment_ids: [1, 2] } };
  const catalogue = new Map([["1", { id: 1, recruiter: { id: 11 } }]]);
  expect(individualAppointments([event], catalogue)).toEqual([event]);
});

test.each([["2027-03-14", 23], ["2027-11-07", 25]])("uses the actual Toronto day on %s", (day, hours) => {
  const { start, end } = teamDay([], day, "America/Toronto");
  expect(end.diff(start, "hours")).toBe(hours);
});
