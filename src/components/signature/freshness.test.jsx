import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useTodaySnapshot, observeScheduleWrites } from "./freshness";
import { summarizeToday } from "./Today";

const base = {
  company_id: 5, employee_id: 9, workspace: "employee", date: "2027-01-12", timezone: "America/Toronto",
  as_of: "2027-01-12T15:00:00Z", next_day_at: "2027-01-13T05:00:00Z", shifts: [],
  appointments: [{ id: 6, provider_id: 9, status: "booked", start: "2027-01-12T15:01:00Z", end: "2027-01-12T15:02:00Z" }],
};
const api = { get: jest.fn() };
function Snapshot({ scope = "5:9" }) {
  const { result, retry } = useTodaySnapshot(api, scope, "employee", true, summarizeToday);
  const value = result?.value;
  return <button onClick={retry}>{value ? [value.date, value.current.length, value.upcoming.length].join(" ") : "Unavailable"}</button>;
}
beforeEach(() => {
  jest.useFakeTimers("modern");
  jest.setSystemTime(new Date(base.as_of));
  api.get.mockReset().mockResolvedValue({ data: base });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
const advance = async ms => act(async () => { jest.advanceTimersByTime(ms); });
it("advances scheduled visits without polling and refreshes once on local midnight", async () => {
  render(<Snapshot />);
  await advance(0);
  expect(screen.getByRole("button")).toHaveTextContent("2027-01-12 0 1");
  await advance(60000);
  expect(screen.getByRole("button")).toHaveTextContent("2027-01-12 1 0");
  await advance(60000);
  expect(screen.getByRole("button")).toHaveTextContent("2027-01-12 0 0");
  expect(api.get).toHaveBeenCalledTimes(1);
  api.get.mockResolvedValueOnce({ data: { ...base, date: "2027-01-13", as_of: base.next_day_at,
    next_day_at: "2027-01-14T05:00:00Z", appointments: [] } });
  await advance(14 * 3600000 - 120000);
  expect(screen.getByRole("button")).toHaveTextContent("2027-01-13 0 0");
  expect(api.get).toHaveBeenCalledTimes(2);
});
it("coalesces invalidation, suppresses hidden reads and accepts manual refresh", async () => {
  render(<Snapshot />);
  await advance(0);
  const visible = jest.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  fireEvent(window, new Event("slots:refresh"));
  await advance(500);
  expect(api.get).toHaveBeenCalledTimes(1);
  visible.mockReturnValue("visible");
  fireEvent(document, new Event("visibilitychange"));
  fireEvent(window, new Event("booking:changed"));
  fireEvent(window, new Event("online"));
  await advance(150);
  expect(api.get).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button"));
  await advance(0);
  expect(api.get).toHaveBeenCalledTimes(3);
});
it("discards late results from the previous account and aborts its request", async () => {
  let finish;
  api.get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const { rerender } = render(<Snapshot />);
  const signal = api.get.mock.calls[0][1].signal;
  rerender(<Snapshot scope="5:8" />);
  expect(signal.aborted).toBe(true);
  await act(async () => { finish({ data: base }); });
  expect(screen.getByRole("button")).toHaveTextContent("Unavailable");
});
it("invalidates only successful scheduling writes and removes the observer", () => {
  const response = { use: jest.fn(() => 4), eject: jest.fn() };
  const notify = jest.fn();
  window.addEventListener("schedulaa:today-invalidated", notify);
  const stop = observeScheduleWrites({ interceptors: { response } }, "5:9");
  const handle = response.use.mock.calls[0][0];
  handle({ config: { url: "/employee/shifts/1/clock-in", method: "post" } });
  handle({ config: { url: "/api/manager/bookings/5/cancel", method: "post" } });
  handle({ config: { url: "/api/manager/bookings", method: "get" } });
  handle({ config: { url: "/manager/settings", method: "put" } });
  expect(notify).toHaveBeenCalledTimes(2);
  handle({ config: { url: "/api/manager/book-client", method: "post" } });
  handle({ config: { url: "/api/manager/booking-draft/create", method: "post" } });
  handle({ config: { url: "/api/manager/booking-draft/preview", method: "post" } });
  handle({ config: { url: "/api/manager/booking-draft/recurring-preview", method: "post" } });
  expect(notify).toHaveBeenCalledTimes(4);
  stop();
  expect(response.eject).toHaveBeenCalledWith(4);
  window.removeEventListener("schedulaa:today-invalidated", notify);
});
