import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import BookingReview from "./BookingReview";
import { buildEmployeeProfileBookingParams } from "../../utils/employeeBookingParams";
import { aggregateAvailabilityByUTC, buildServiceDetailsBookingParams } from "./ServiceDetails";
import { buildHostedCheckoutPayload } from "../../utils/hostedCheckout";
import { DateTime } from "luxon";

jest.mock("../../utils/api", () => ({ __esModule: true, api: {}, publicSite: {} }));
jest.mock("react-router-dom", () => ({
  useParams: () => ({}), useSearchParams: () => [new URLSearchParams("")],
}), { virtual: true });
jest.mock("../../embed", () => ({ useNavWithEmbed: () => jest.fn() }));
jest.mock("../../utils/tenant", () => ({ getTenantHostMode: () => "custom" }));

const cases = [
  ["Toronto", "America/Toronto", "2027-01-30T15:00:00Z"],
  ["Vancouver", "America/Vancouver", "2027-01-30T17:00:00Z"],
  ["Calgary", "America/Edmonton", "2027-01-30T17:00:00Z"],
  ["New York", "America/New_York", "2027-01-30T15:00:00Z"],
  ["London", "Europe/London", "2027-01-30T10:00:00Z"],
  ["spring", "America/Toronto", "2027-03-14T06:30:00Z"],
  ["fall first", "America/Toronto", "2027-11-07T05:30:00Z"],
  ["fall second", "America/Toronto", "2027-11-07T06:30:00Z"],
  ["UTC midnight", "America/Vancouver", "2027-01-31T23:30:00Z"],
  ["local midnight", "America/Vancouver", "2027-02-01T07:30:00Z"],
];

test.each(cases)("provider-local review and canonical handoff: %s", (name, zone, instant) => {
  const start = DateTime.fromISO(instant).setZone(zone === "America/Vancouver" ? "UTC-7" : zone === "America/Edmonton" ? "UTC-6" : zone);
  const end = start.plus({ minutes: 60 });
  const slot = {
    date: start.toISODate(), start_time: start.toFormat("HH:mm"),
    end_time: end.toFormat("HH:mm"), start_utc: instant,
    end_utc: end.toUTC().toISO({ suppressMilliseconds: true }), timezone: zone,
    availability_id: 42, type: "available"
  };
  const confirm = jest.fn();
  render(<BookingReview service={{ name: "Synthetic service", duration: 60, base_price: 10 }}
    artist={{ name: "Provider" }} slot={slot} onConfirm={confirm} />);
  const reviewDate = screen.getByText("Date:", { exact: true }).parentElement.textContent;
  const reviewTime = screen.getByText("Time:", { exact: true }).parentElement.textContent;
  expect(screen.getByText(zone, { exact: true })).toBeInTheDocument();
  expect(reviewDate).toBe("Date: " + slot.date);
  const occurrence = (dt) => dt.getPossibleOffsets().length > 1
    ? ` (UTC${dt.toFormat("ZZ")})` : "";
  const expectedEnd = (end.toISODate() === slot.date ? "" : end.toISODate() + " ")
    + end.toFormat("HH:mm") + occurrence(end);
  expect(reviewTime).toBe("Time: " + slot.start_time + occurrence(start) + " – " + expectedEnd);
  fireEvent.click(screen.getByRole("button", { name: "Confirm & Continue" }));
  expect(confirm.mock.calls[0][0].start_utc).toBe(instant);
  const specific = buildEmployeeProfileBookingParams({ employeeId: 7, serviceId: 12, slot });
  const aggregated = aggregateAvailabilityByUTC(slot.date, [{ emp: { id: 7 }, slots: [slot] }], 12);
  const all = buildServiceDetailsBookingParams({ slot: aggregated[0], artist: { id: 7, timezone: zone }, serviceId: 12 });
  for (const params of [specific, all]) {
    expect(params.get("start_utc")).toBe(instant);
    expect(params.get("date")).toBe(slot.date);
    expect(params.get("start_time")).toBe(slot.start_time);
  }
  const hosted = buildHostedCheckoutPayload({
    cartItems: [{...slot, type: "service", service_id: 12, artist_id: 7}],
    clientName: "Synthetic Fixture", clientEmail: "fixture@example.test",
    currency: "CAD"
  });
  const serviceLine = hosted.services?.[0] || hosted.items?.[0];
  expect(serviceLine.start_utc).toBe(instant);
  expect(serviceLine.availability_id).toBe(42);
  cleanup();
});

test("review adds selected add-on duration once to an offered elapsed interval", () => {
  const slot = {
    date: "2027-03-14", start_time: "01:30", end_time: "03:30",
    start_utc: "2027-03-14T06:30:00Z", end_utc: "2027-03-14T07:30:00Z",
    timezone: "America/Toronto", addons: [{ id: 1, name: "Extra", base_price: 5, duration: 15 }],
  };
  render(<BookingReview service={{ name: "Service", duration: 60, base_price: 10 }}
    artist={{ name: "Provider" }} slot={slot} onConfirm={jest.fn()} />);
  expect(screen.getByText("Time:", { exact: true }).parentElement).toHaveTextContent("Time: 01:30 – 03:45");
});
