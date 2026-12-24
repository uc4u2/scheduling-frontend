import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import MySetmoreCalendar from "./MySetmoreCalendar";
import api from "./utils/api";
import "./i18n";

jest.mock("./utils/api", () => ({ get: jest.fn(), put: jest.fn(), post: jest.fn(), delete: jest.fn() }));
jest.mock("@fullcalendar/react", () => {
  const ReactModule = require("react");
  return ReactModule.forwardRef(() => <div>Calendar</div>);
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
