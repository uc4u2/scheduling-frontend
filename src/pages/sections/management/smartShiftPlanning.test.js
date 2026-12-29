import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TeamAvailabilitySetup from "./TeamAvailabilitySetup";
import {
  availabilityIndex, availabilityPlan, canApplySuggestion, endDateForWeeks,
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

test("setup shows exclusions and prevents more than 25 writes before review", () => {
  const onConfirm = jest.fn();
  const employees = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, name: "Employee " + (i + 1) }));
  const selected = employees.map(e => e.id);
  render(<TeamAvailabilitySetup employees={employees} selected={selected} timezone="America/Toronto"
    availability={availabilityIndex([{ recruiter_id: 1, day_of_week: 0, status: "active" }], [], period)}
    onConfirm={onConfirm} />);
  expect(screen.getByText(/Up to 25 new weekly rules/)).toBeTruthy();
  expect(screen.getByText("5 employees · 25 new weekly rules")).toBeTruthy();
  expect(screen.getByText(/Employee 1 \(existing availability record\)/)).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox", { name: /Only employees/ }));
  expect(screen.getByText("6 employees · 29 new weekly rules")).toBeTruthy();
  expect(screen.getByText(/Employee 1 \(Mon\)/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Review rules" })).toBeDisabled();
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
  expect(onConfirm.mock.calls[0][0]).toHaveLength(15);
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
