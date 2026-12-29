import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import BookingCalendar, { EventLabel, initialScroll, useCalendarView, SlotActions } from "./BookingCalendar";

const date = "2027-01-12";
const zone = "America/Toronto";
const event = (start, end, kind = "appointment") => ({
  start: `${date}T${start}:00-05:00`,
  end: `${date}T${end}:00-05:00`,
  extendedProps: { __kind: kind },
});

test.each([
  ["empty day", [], "08:00:00"],
  ["availability only", [event("11:00", "12:00", "availability")], "10:30:00"],
  ["first morning booking", [event("09:00", "10:00")], "08:30:00"],
  ["afternoon booking before free time", [event("08:00", "12:00", "availability"), event("14:00", "15:00")], "13:30:00"],
  ["late booking", [event("22:30", "23:00")], "22:00:00"],
  ["near midnight", [event("00:15", "01:00")], "00:00:00"],
  ["non-client event", [event("06:00", "07:00", "candidate")], "08:00:00"],
])("positions the calendar for %s", (_, events, expected) => {
  expect(initialScroll(events, date, zone, new Date("2027-01-11T15:00:00Z"))).toBe(expected);
});

test("today prioritizes an ongoing visit, then the next one, then remaining availability", () => {
  const events = [event("13:00", "14:00"), event("09:00", "10:00"), event("17:00", "18:00", "availability")];
  expect(initialScroll(events, date, zone, new Date("2027-01-12T14:30Z"))).toBe("08:30:00");
  expect(initialScroll(events, date, zone, new Date("2027-01-12T15:00Z"))).toBe("12:30:00");
  expect(initialScroll(events, date, zone, new Date("2027-01-12T20:00Z"))).toBe("16:30:00");
  expect(initialScroll(events, date, zone, new Date("2027-01-13T02:00Z"), "07:00")).toBe("07:00:00");
});

test("uses provider local time across UTC midnight and DST, including a repeated hour", () => {
  const booking = { extendedProps: { slotKind: "client_booking" } };
  const late = { ...booking, start: "2027-01-13T02:00:00Z", end: "2027-01-13T03:00:00Z" };
  expect(initialScroll([late], date, "America/Vancouver")).toBe("18:30:00");
  const repeated = { ...booking, start: "2027-11-07T06:15:00Z", end: "2027-11-07T06:45:00Z" };
  expect(initialScroll([repeated], "2027-11-07", zone)).toBe("00:45:00");
  const spring = { ...booking, start: "2027-03-14T07:45:00Z", end: "2027-03-14T08:15:00Z" };
  expect(initialScroll([spring], "2027-03-14", zone)).toBe("03:15:00");
});

function Preference({ employee, company, mobile = true }) {
  const [view, change] = useCalendarView("personal", { employee_id: employee, company_id: company }, mobile);
  return <button onClick={() => change("timeGridWeek")}>{view}</button>;
}

test("saves explicitly chosen views separately by employee and tenant", () => {
  const { rerender, unmount } = render(<Preference employee={71} company={36}/>);
  fireEvent.click(screen.getByText("timeGridDay"));
  expect(screen.getByText("timeGridWeek")).toBeInTheDocument();
  rerender(<Preference employee={72} company={36}/>);
  expect(screen.getByText("timeGridDay")).toBeInTheDocument();
  rerender(<Preference employee={71} company={37}/>);
  expect(screen.getByText("timeGridDay")).toBeInTheDocument();
  unmount();
  render(<Preference employee={71} company={36}/>);
  expect(screen.getByText("timeGridWeek")).toBeInTheDocument();
  localStorage.removeItem("booking-calendar:36:71:personal");
});


test("a group service flagged by the calendar cannot start a partial block", () => {
  const slot = { localDate: date, startHH: "09:00", endHH: "10:00", tz: zone, block_time_supported: false };
  render(<SlotActions slot={slot} onBlock={jest.fn()} onEdit={jest.fn()} onClose={jest.fn()}/>);
  expect(screen.queryByRole("button", { name: "Block time" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Edit availability" })).toBeEnabled();
});

test("a touch cannot select a different artist after the agenda refreshes", () => {
  const eventClick = jest.fn();
  const onMismatch = jest.fn();
  const renderAgenda = artist => (
    <BookingCalendar mobile ready view="timeGridWeek" date={date} calendarRef={{ current: null }}
      onMismatch={onMismatch} props={{ timeZone: zone, eventClick, weekends: true,
        events: [{ ...event("09:00", "10:00", "availability"), id: "slot", title: "Available",
          extendedProps: { __kind: "availability", availability_id: 42, recruiter_id: artist } }] }}/>
  );
  const { rerender } = render(renderAgenda(71));
  const button = screen.getByRole("button", { name: /Available/ });
  const down = new Event("pointerdown", { bubbles: true });
  Object.defineProperty(down, "pointerType", { value: "touch" });
  fireEvent(button, down);
  rerender(renderAgenda(72));
  fireEvent.click(button, { detail: 1 });
  expect(eventClick).not.toHaveBeenCalled();
  expect(onMismatch).toHaveBeenCalledTimes(1);
  fireEvent.click(button, { detail: 0 });
  expect(eventClick).toHaveBeenCalledWith(expect.objectContaining({
    event: expect.objectContaining({ extendedProps: expect.objectContaining({ recruiter_id: 72 }) }),
  }));
});

test("Signature uses only the authorized appointment fields and explicit status", () => {
  const restricted = event("09:00", "10:00");
  restricted.extendedProps.service_name = "Consultation";
  restricted.extendedProps.bookingMeta = { status: "completed", payment_status: "paid" };
  render(<EventLabel event={restricted} zone={zone} signature />);
  expect(screen.getByText("Consultation · Completed")).toBeInTheDocument();
  expect(screen.queryByText(/payment|customer|client|price/i)).not.toBeInTheDocument();
});
