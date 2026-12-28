import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import MySetmoreCalendar from "./MySetmoreCalendar";
import api from "./utils/api";
import "./i18n";

jest.mock("./utils/api", () => ({ get: jest.fn(), put: jest.fn(), post: jest.fn(), delete: jest.fn() }));
let mockCalendar;
jest.mock("@fullcalendar/react", () => {
  const ReactModule = require("react");
  return ReactModule.forwardRef((props, ref) => {
    mockCalendar = props;
    return <div ref={ref}>Calendar</div>;
  });
});

function renderCalendar(permissions) {
  const slot = {
    type: "availability", date: "2026-12-24", start_time: "10:00", end_time: "11:00",
    timezone: "America/Toronto", recruiter_id: 7, booked: false,
  };
  api.get.mockImplementation(url => Promise.resolve({ data: url === "/recruiter/calendar" ? {
    events: [
      { ...slot, id: "avail-10-free-0", availability_id: 10 },
      { ...slot, id: "avail-11-free-0", availability_id: 11, start_time: "12:00", end_time: "13:00", created_by_manager: true },
      { ...slot, id: "avail-12-free-0", availability_id: 12, start_time: "14:00", end_time: "15:00", protected: true },
    ],
  } : {} }));
  return render(<MySetmoreCalendar token="fixture-token" initialDate={slot.date} permissions={permissions} />);
}

beforeEach(() => jest.clearAllMocks());

test("individual access opens only an eligible employee slot and uses the canonical local-time endpoint", async () => {
  renderCalendar({ can_edit_availability: true });
  const slot = await screen.findByRole("button", { name: /10:00/ });
  expect(screen.getAllByText(/Protected slot/)).toHaveLength(2);
  expect(screen.queryByRole("button", { name: /12:00|14:00|Day ▾/ })).not.toBeInTheDocument();
  fireEvent.click(slot);
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: /save/i }));
  await waitFor(() => expect(api.put).toHaveBeenCalledWith("/api/employee/availability/10", {
    date: "2026-12-24", start_time: "10:00", end_time: "11:00",
  }));
  expect(api.delete).not.toHaveBeenCalled();
});

test("day access cannot edit individual slots and reports both kinds of protected slots", async () => {
  api.post.mockResolvedValueOnce({ data: { deleted: 0, skipped_booked: 1, skipped_manager_created: 2 } });
  renderCalendar({ can_close_slots: true });
  await screen.findByText(/10:00/);
  expect(screen.queryByRole("button", { name: /10:00/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Day ▾/ }));
  fireEvent.click(await screen.findByText("Close entire day"));
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Apply" }));
  expect(await screen.findByText(/No availability slots were closed.*skipped: 1.*protected: 2/)).toBeInTheDocument();
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post).toHaveBeenCalledWith("/api/employee/availability/close-day", { date: "2026-12-24", recruiter_id: 7 });
});

test("direct deletion requires confirmation and uses Edit alone for a free slot", async () => {
  renderCalendar({ can_edit_availability: true, can_close_slots: false });
  await screen.findByRole("button", { name: /10:00/ });
  act(() => mockCalendar.eventClick({ event: mockCalendar.events[0] }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete availability" }));
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("button", { name: "Delete slot" }));
  await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/api/employee/availability/10"));
  expect(api.post).not.toHaveBeenCalled();
});

test("appointment details stay masked and only offer granted actions", async () => {
  renderCalendar({ can_cancel_bookings: true, can_mark_no_show: false });
  await screen.findByText(/10:00/);
  const event = {
    title: "Client Booking",
    start: new Date("2026-12-24T15:00:00Z"),
    end: new Date("2026-12-24T16:00:00Z"),
    extendedProps: { __kind: "appointment", appointment_id: "10" },
  };
  act(() => mockCalendar.eventClick({ event }));
  expect(await screen.findByRole("button", { name: "Cancel appointment" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Mark as no-show" })).not.toBeInTheDocument();
  expect(screen.queryByText("Email")).not.toBeInTheDocument();
  expect(api.get).not.toHaveBeenCalledWith("/api/appointments/10/details");
  fireEvent.click(screen.getByRole("button", { name: "Cancel appointment" }));
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("button", { name: "Confirm cancellation" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/employee/bookings/10/cancel", {}));
});
