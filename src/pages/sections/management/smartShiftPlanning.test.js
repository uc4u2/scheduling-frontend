import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TeamAvailabilitySetup from "./TeamAvailabilitySetup";
import {
  availabilityBatches, availabilityIndex, availabilityPlan, canApplySuggestion, endDateForWeeks, saveAvailabilityBatches,
  explainWarnings, plannerSelection, rangeSpanDays,
} from "./smartShiftPlanning";

const period = { start_date: "2027-01-11", end_date: "2027-01-17" };
const team = [{ id: 10, name: "Maya Chen" }, { id: 20, name: "Aisha Evans" }, { id: 30, name: "Daniel Patel" }];
const availability = availabilityIndex(
  [{ recruiter_id: 10, status: "active", day_of_week: 1 }, { recruiter_id: 20, status: "archived", day_of_week: 2 }],
  [
    { recruiter_id: 30, exception_type: "available_window", date: "2027-01-15" },
    { recruiter_id: 20, exception_type: "available_window", date: "2027-01-18" },
    { recruiter_id: 20, exception_type: "unavailable_all_day", date: "2027-01-15" },
  ], period
);

test.each([
  ["2027-03-08", 1, "2027-03-14"],
  ["2027-12-20", 4, "2028-01-16"],
  ["2027-10-31", 12, "2028-01-22"],
  ["2027-01-11", 52, "2028-01-09"],
])("week shortcut starting %s sets the inclusive end of %i weeks", (start, weeks, end) => {
  expect(endDateForWeeks(start, weeks)).toEqual(end);
  expect(rangeSpanDays(start, end)).toEqual(weeks * 7);
  expect(rangeSpanDays(start, start)).toEqual(1);
});

test("setup shows exclusions and permits more than 25 rules in a single review", () => {
  const onConfirm = jest.fn();
  const employees = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, name: "Employee " + (i + 1) }));
  const selected = employees.map(e => e.id);
  render(<TeamAvailabilitySetup employees={employees} selected={selected} timezone="America/Toronto"
    availability={availabilityIndex([{ recruiter_id: 1, day_of_week: 0, status: "active" }], [], period)}
    onConfirm={onConfirm} />);
  expect(screen.getByText(/6 employees selected · 5 working days · 30 potential rules/)).toBeTruthy();
  expect(screen.getByText("5 employees · 25 new weekly rules")).toBeTruthy();
  expect(screen.getByText(/Employee 1 \(existing availability record\)/)).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox", { name: /Only employees/ }));
  expect(screen.getByText("6 employees · 29 new weekly rules")).toBeTruthy();
  expect(screen.getByText(/Employee 1 \(Mon\)/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Review rules" }));
  expect(screen.getByRole("button", { name: "Confirm and create rules" })).toBeEnabled();
  expect(onConfirm).not.toHaveBeenCalled();
});

test("availability filtering never treats an empty selection as everyone", () => {
  expect(plannerSelection(team, null, true, availability)).toEqual({
    selected: [10, 20, 30], eligible: [10, 30], excluded: 1,
  });
  expect(plannerSelection(team, [20, 30], true, availability).eligible).toEqual([30]);
  expect(plannerSelection(team, [], false, availability).eligible).toEqual([]);
  expect(plannerSelection(team, null, true, null).eligible).toEqual([]);
  expect(plannerSelection(team, [20], false, null).eligible).toEqual([20]);
});

test("setup keeps existing records, skips occupied weekdays and rejects invalid time spans", () => {
  const options = { days: [1, 2], start: "09:00", end: "17:00", timezone: "America/Toronto" };
  expect(availabilityPlan([10, 20, 30], availability, { ...options, missingOnly: true })).toEqual([]);
  expect(availabilityPlan([10], availability, options)).toEqual([{
    recruiter_id: 10, day_of_week: 2, start_time: "09:00", end_time: "17:00",
    timezone: "America/Toronto", location_id: null, status: "active",
  }]);
  expect(availabilityPlan([10], availability, { ...options, end: "09:00" })).toEqual([]);
});

test("no records are created until the manager confirms the exact reviewed rules", () => {
  const onConfirm = jest.fn();
  render(<TeamAvailabilitySetup employees={team} selected={[10, 20, 30]}
    timezone="America/Toronto" availability={availabilityIndex([], [], period)} onConfirm={onConfirm} />);
  fireEvent.click(screen.getByRole("button", { name: "Review rules" }));
  expect(screen.getByText("3 employees · 15 new weekly rules")).toBeTruthy();
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm and create rules" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onConfirm.mock.calls[0][0].plan).toHaveLength(15);
});

test("20 distinct uncovered seats are explained once without inventing leave conflicts", () => {
  const warnings = Array.from({ length: 20 }, (_, slot_index) => ({ slot_index, reason: "not_available" }));
  const text = explainWarnings(warnings, [10, 20], availabilityIndex([], [], period));
  expect(text).toHaveLength(1);
  expect(text[0]).toMatch(/20 coverage seats.*2 selected employees have no active availability/);
  expect(text[0]).not.toMatch(/not_available|leave/);
  expect(explainWarnings(warnings, [10, 20], availability)[0]).toMatch(/requested hours/);
});

test("reason categories stay separate and duplicate employee warnings count one seat", () => {
  const warnings = ["blocked_by_leave", "blocked_by_exception", "existing_overlap", "max_hours_exceeded",
    "pending_leave_warning", "unknown_reason"].map(reason => ({ reason, slot_index: 1 }));
  const text = explainWarnings([...warnings, { ...warnings[0], recruiter_id: 10 }], [10], availability);
  expect(text).toHaveLength(6);
  expect(text.join(" ")).toMatch(/1 coverage seat.*Approved leave.*exception.*overlaps.*weekly hours.*Pending leave.*scheduling constraint/);
  expect(text.join(" ")).not.toMatch(/_/);
});

test("only fresh or still suggested rows can be applied", () => {
  for (const status of ["failed", "applied", "cancelled"]) {
    expect(canApplySuggestion({ suggestion_id: "s", status })).toBe(false);
  }
  expect(canApplySuggestion({ suggestion_id: "s" })).toBe(true);
  expect(canApplySuggestion({ suggestion_id: "s", status: "suggested" })).toBe(true);
  expect(canApplySuggestion({})).toBe(false);
});

function batchFixture(size, daysCount) {
  const ids = Array.from({ length: size }, (_, i) => i + 1);
  const days = Array.from({ length: daysCount }, (_, i) => i);
  const options = { days, start: "09:00", end: "17:00", timezone: "America/Toronto", missingOnly: true };
  const plan = availabilityPlan(ids, availabilityIndex([], [], period), options);
  return availabilityBatches({ ...options, ids, plan });
}

test.each([[50, 5, 1], [50, 7, 1], [100, 7, 1], [200, 7, 2], [500, 7, 5]])(
  "one confirmation for %i people across %i days uses %i bounded batches", (size, days, count) => {
    const batches = batchFixture(size, days);
    expect(batches).toHaveLength(count);
    expect(new Set(batches.flatMap(batch => batch.recruiter_ids)).size).toEqual(size);
    for (const batch of batches) {
      expect(batch.days_of_week.length * batch.recruiter_ids.length).toBeLessThanOrEqual(700);
      expect(batch.reviewed_days[batch.recruiter_ids[0]]).toEqual(batch.days_of_week);
    }
  }
);

test("a failed batch stops further writes and retains confirmed counts", async () => {
  const batches = batchFixture(500, 7);
  const submit = jest.fn().mockResolvedValueOnce({ data: {
    requested: 700, created: 700, existing_skipped: 0, conflicts: 0, rejected: 0,
    affected_employee_ids: batches[0].recruiter_ids, skipped: [],
  } }).mockRejectedValueOnce(new Error("Connection lost"));
  const progress = jest.fn();
  const result = await saveAvailabilityBatches(batches, submit, progress);
  expect(submit).toHaveBeenCalledTimes(2);
  expect(progress).toHaveBeenCalledWith(700);
  expect(result).toMatchObject({ confirmed: 700, created: 700, affected: 100, stopped: true });
});

test("an incomplete response cannot be reported as a completed batch", async () => {
  const result = await saveAvailabilityBatches(batchFixture(50, 5), async () => ({ data: { created: 250 } }), jest.fn());
  expect(result).toMatchObject({ confirmed: 0, created: 0, stopped: true });
});
