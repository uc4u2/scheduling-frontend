import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import TeamSchedule, { teamDates, shiftSegment, scheduleRows, scheduledSpan } from "./TeamSchedule";

const employee = { id: 7, name: "Taylor North", timezone: "America/Toronto" };
const date = "2027-03-14";
const dates = teamDates(date, true);
const shift = (id, start, end, props = {}) => ({
  id, start, end, borderColor: "#1467b2", backgroundColor: "#e8f3ff",
  extendedProps: {
    recruiter_id: 7, recruiter_name: employee.name, status: "assigned", hours: 4,
    local_start_time: start.slice(11), local_end_time: end.slice(11), timezone: employee.timezone,
    ...props,
  },
});
const overnight = shift(1, "2027-03-13T23:00", "2027-03-14T04:00");
const sameDay = shift(2, "2027-03-14T09:00", "2027-03-14T13:00");
const inputs = { employees: [employee], dates, events: [overnight, sameDay], availability: [], search: "" };

test("uses date-only Monday weeks across DST and month boundaries", () => {
  expect(dates).toEqual(["2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12", "2027-03-13", "2027-03-14"]);
  expect(teamDates("2027-01-01", true)[0]).toEqual("2026-12-28");
  expect(teamDates("2027-11-07", true)[6]).toEqual("2027-11-07");
});

test("shows both sides of overnight shifts and counts actual hours once", () => {
  const [row] = scheduleRows(inputs);
  expect(row.cells[5].shifts[0]).toMatchObject({ from: "23:00", to: "24:00", overnight: true });
  expect(row.cells[6].shifts.map(item => item.from)).toEqual(["00:00", "09:00"]);
  expect(row.hours).toBe(8);
  expect(shiftSegment({ ...overnight, end: date + "T00:00" }, date)).toBeNull();
});

test("a Sunday overnight shift contributes its full duration only to the week it starts", () => {
  const span = scheduledSpan({
    timezone: "America/Toronto", clock_in: "2027-03-15T02:00:00Z", clock_out: "2027-03-15T06:00:00Z",
  });
  const event = shift(3, span.start, span.end, { hours: span.hours });
  const [sunday] = scheduleRows({ ...inputs, events: [event] });
  const [monday] = scheduleRows({ ...inputs, dates: teamDates("2027-03-15", true), events: [event] });
  expect(sunday.cells[6].shifts[0]).toMatchObject({ from: "22:00", to: "24:00" });
  expect(monday.cells[0].shifts[0]).toMatchObject({ from: "00:00", to: "02:00" });
  expect([sunday.hours, monday.hours]).toEqual([4, 0]);
});

test.each([
  ["America/Toronto", "2027-03-14T06:00:00Z", "2027-03-14T08:00:00Z", 2],
  ["America/Toronto", "2027-11-07T04:00:00Z", "2027-11-07T08:00:00Z", 4],
  ["America/Vancouver", "2027-03-14T09:00:00Z", "2027-03-14T11:00:00Z", 2],
  ["America/Vancouver", "2027-11-07T07:00:00Z", "2027-11-07T11:00:00Z", 4],
])("counts elapsed schedule time through DST in %s for %s", (timezone, clock_in, clock_out, hours) => {
  const span = scheduledSpan({ timezone, clock_in, clock_out });
  expect(span.hours).toBe(hours);
  expect(span.start.slice(11)).toBe(hours === 2 ? "01:00" : "00:00");
  expect(span.end.slice(11)).toBe(hours === 2 ? "04:00" : "03:00");
});

test("uses scheduled instants after clock-in and excludes punch-only records", () => {
  const punch = { timezone: employee.timezone, clock_source: "clock",
    clock_in: "2027-03-14T14:15:00Z", clock_out: "2027-03-14T17:45:00Z" };
  expect(scheduledSpan(punch)).toBeNull();
  expect(scheduledSpan({ ...punch, scheduled_clock_in: "2027-03-14T14:00:00Z",
    scheduled_clock_out: "2027-03-14T18:00:00Z" })).toEqual({
    start: "2027-03-14T10:00", end: "2027-03-14T14:00", hours: 4,
  });
  const [row] = scheduleRows({ ...inputs, events: [shift(4, sameDay.start, sameDay.end, { hours: null })] });
  expect(row.hours).toBe(0);
  expect(row.scheduled).toBe(false);
});

test("keeps protected leave, availability and cancelled shifts distinct from work", () => {
  const slots = [{ id: "a", start: date + "T09:00", end: date + "T10:00", extendedProps: { recruiterId: 7 } }];
  const leave = { ...sameDay, extendedProps: { ...sameDay.extendedProps, timeOff: true } };
  const cancelled = { ...overnight, extendedProps: { ...overnight.extendedProps, status: "cancelled" } };
  const [row] = scheduleRows({ ...inputs, availability: slots, events: [leave, cancelled] });
  expect(row.leave).toBe(true);
  expect(row.scheduled).toBe(false);
  expect(row.hours).toBe(0);
  expect(row.cells[6].slots).toEqual(slots);
});

test.each([1, 5, 15, 30, 50])("keeps empty rows and limits results to the selected team of %i", count => {
  const employees = Array.from({ length: count }, (_, i) => ({ ...employee, id: 7 + i, name: "Person " + i }));
  const foreign = { ...sameDay, extendedProps: { ...sameDay.extendedProps, recruiter_id: 999 } };
  const rows = scheduleRows({ ...inputs, employees, events: [sameDay, foreign] });
  expect(rows).toHaveLength(count);
  expect(rows.filter(row => row.scheduled)).toHaveLength(1);
  expect(rows[0].cells[6].shifts).toHaveLength(1);
  expect(scheduleRows({ ...inputs, employees, search: "PERSON 0" })).toHaveLength(1);
});

test("cell actions carry the exact employee, date and shift without submitting", () => {
  const onAssign = jest.fn();
  const onEdit = jest.fn();
  const onDate = jest.fn();
  const { rerender } = render(<TeamSchedule {...inputs} date={date} view="week" onAssign={onAssign} onEdit={onEdit} onDate={onDate} />);
  expect(screen.getByText(/8.0 scheduled hours/)).toBeInTheDocument();
  expect(screen.getByText(/Worked and payable hours may differ/)).toBeInTheDocument();
  expect(screen.getByText(/Check availability and leave before assigning/)).toBeInTheDocument();
  expect(screen.queryByText(/available employee/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Assign shift to Taylor North on Mon, Mar 8/i }));
  expect(onAssign).toHaveBeenCalledWith(employee, "2027-03-08");
  fireEvent.click(screen.getByRole("button", { name: /Taylor North Sun, Mar 14 09:00/i }));
  expect(onEdit).toHaveBeenCalledWith(sameDay);
  fireEvent.click(screen.getByRole("button", { name: "Next week" }));
  expect(onDate).toHaveBeenCalledWith("2027-03-21");
  rerender(<TeamSchedule {...inputs} date={date} view="week" search="missing" onAssign={onAssign} onEdit={onEdit} onDate={onDate} />);
  expect(screen.getByText("No matching employees.")).toBeInTheDocument();
});
