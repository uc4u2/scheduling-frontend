import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ClientBookingView from "./ClientBookingView";
import api from "../../../utils/api";

jest.mock("../../../utils/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
  settingsApi: { get: jest.fn() },
}));

jest.mock("../../client/EmployeeAvailabilityCalendar", () => function Calendar({ onSlotSelect }) {
  return <button onClick={() => onSlotSelect({
    date: "2027-11-07", start_time: "01:30", end_time: "02:30",
    start_utc: "2027-11-07T09:30:00Z", end_utc: "2027-11-07T10:30:00Z",
    availability_id: 42, timezone: "America/Vancouver"
  })}>Select second occurrence</button>;
});

it.each([true, false])("submits the selected repeated-hour occurrence with require_payment=%s", async requirePayment => {
  jest.clearAllMocks();
  api.get.mockImplementation(url => Promise.resolve({ data: {
    "/booking/services": [{ id: 1, name: "Fixture service", base_price: 50 }],
    "/manager/recruiters": [{ id: 2, full_name: "Fixture provider" }],
    "/booking/employee-services": [{ service: { id: 1 }, recruiter: { id: 2 } }]
  }[url] }));
  api.post.mockImplementation(url => Promise.resolve({ data: url === "/api/manager/manual-payments"
    ? { checkout_url: "https://example.test/invoice" }
    : { appointment_id: 9, payment_url: "https://example.test/pay" }
  }));
  render(<ClientBookingView slug="fixture" token="synthetic-token" />);
  const selects = await screen.findAllByRole("combobox");
  fireEvent.mouseDown(selects[0]);
  fireEvent.click(await screen.findByRole("option", { name: "Fixture service" }));
  fireEvent.mouseDown(selects[1]);
  fireEvent.click(await screen.findByRole("option", { name: "Fixture provider" }));
  fireEvent.click(screen.getByRole("button", { name: "Select second occurrence" }));
  fireEvent.change(screen.getByLabelText("Client Name"), { target: { value: "Synthetic Client" } });
  fireEvent.change(screen.getByLabelText("Client Email"), { target: { value: "client@example.test" } });
  if (!requirePayment) fireEvent.click(screen.getByLabelText("Require payment before confirming booking"));
  fireEvent.click(screen.getByRole("button", { name: "Create Booking" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/manager/book-client", expect.objectContaining({
    company_slug: "fixture", artist_id: 2, service_id: 1, date: "2027-11-07", start_time: "01:30",
    start_utc: "2027-11-07T09:30:00Z", end_utc: "2027-11-07T10:30:00Z", availability_id: 42,
    timezone: "America/Vancouver", require_payment: requirePayment
  }), expect.any(Object)));
  if (requirePayment) {
    expect(await screen.findByText(/payment request sent/i)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
  } else {
    expect(await screen.findByText(/booking created and hosted payment link is ready/i)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/manager/manual-payments", expect.objectContaining({
      appointment_id: 9, amount_cents: 5000, idempotency_key: "booking:9:booking_payment:1"
    }), expect.any(Object));
    expect(api.post).toHaveBeenCalledTimes(2);
  }
});
