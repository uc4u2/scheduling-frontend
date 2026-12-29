import { canMoveShift, proposedShift, shiftUpdatePayload } from "./shiftMove";

const slot = (start, end, timezone = "America/Toronto") => ({ start, end, extendedProps: { timezone } });
const shift = {
  id: 10, recruiter_id: 71, status: "assigned", clock_source: "schedule",
  clock_in: "2027-01-02T01:00:00", clock_out: "2027-01-02T04:00:00", timezone: "America/Toronto",
};

test.each(["America/Toronto", "America/Vancouver"])("keeps local times across new year in %s", zone => {
  const proposal = proposedShift(slot("2026-12-30T19:00", "2026-12-30T23:00", zone), { date: "2027-01-01" });
  expect(shiftUpdatePayload(proposal, shift)).toMatchObject({
    date: "2027-01-01", clock_in: "2027-01-01T19:00", clock_out: "2027-01-01T23:00",
  });
});

test("moves and resizes only within the same local day", () => {
  const event = slot("2027-01-31T20:00", "2027-01-31T23:30");
  expect(proposedShift(event, { delta: -30 })).toMatchObject({ start: "2027-01-31T19:30", end: "2027-01-31T23:00" });
  expect(proposedShift(event, { delta: -30, edge: "start" })).toMatchObject({ start: "2027-01-31T19:30", end: event.end });
  expect(proposedShift(event, { delta: 30, edge: "end" })).toBeNull();
  expect(proposedShift(event, { delta: 60 })).toBeNull();
  expect(proposedShift(event, { delta: -30, edge: "start", date: "2027-02-01" })).toBeNull();
  expect(proposedShift(slot("2027-01-31T00:00", "2027-01-31T04:00"), { delta: -30, edge: "start" })).toBeNull();
  expect(proposedShift(slot("2027-01-31T22:00", "2027-02-01T02:00"), { date: "2027-02-02" })).toBeNull();
  expect(canMoveShift({ ...shift, clock_out: "2027-01-02T05:00:00" })).toBe(false);
});

test("does not translate an absent or ambiguous local time into a different instant", () => {
  const morning = slot("2027-03-13T02:30", "2027-03-13T05:00");
  expect(proposedShift(morning, { date: "2027-03-14" })).toBeNull();
  const repeated = slot("2027-11-06T01:30", "2027-11-06T03:00");
  expect(proposedShift(repeated, { date: "2027-11-07" })).toBeNull();
  expect(proposedShift(slot("2027-03-13T00:00", "2027-03-13T06:00"), { date: "2027-03-14" })).toBeNull();
});

test.each([
  { on_leave: true }, { is_locked: true }, { status: "completed" }, { status: "in_progress" },
  { status: "cancelled" }, { clock_source: "clock" }, { has_actual_punch: true }, { approved_at: "2027-01-01" },
  { availability_id: 9 }, { break_start: "2027-01-01T12:00" }, { break_policy: { generated_slot: {} } },
])("prevents moving a protected record %o", changes => {
  expect(canMoveShift({ ...shift, ...changes })).toBe(false);
});

test("sends the original version and owner with an explicit destination and timezone", () => {
  const employee = { id: 72, timezone: "America/Vancouver" };
  const original = { ...shift, updated_at: "2027-01-02T12:00:00.012345" };
  const proposal = proposedShift(slot("2027-01-01T08:00", "2027-01-01T12:00"), { employee });
  const payload = shiftUpdatePayload(proposal, original);
  expect(payload).toEqual({
    date: "2027-01-01", clock_in: "2027-01-01T08:00", clock_out: "2027-01-01T12:00",
    expected_recruiter_id: 71, expected_updated_at: original.updated_at,
    schedule_change: true, target_timezone: employee.timezone,
    recruiter_id: 72, confirm_reassignment: true,
  });
  expect(shiftUpdatePayload({ ...proposal, employee: undefined }, original)).not.toHaveProperty("recruiter_id");
});
