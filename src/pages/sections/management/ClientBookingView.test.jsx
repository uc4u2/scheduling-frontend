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
  api.post.mockImplementation((url, payload) => Promise.resolve({ data: url === "/api/manager/booking-draft/preview"
    ? { items: payload.items.map(item => ({ ...item, price: "50.00", packages: [] })), errors: [], currency: "CAD", total: "50.00", covered: "0.00", payable_later: "50.00", pay_later_allowed: true }
    : url === "/api/manager/manual-payments"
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
  expect(screen.queryByLabelText("Client Name")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "+ Add New Client" }));
  fireEvent.change(screen.getByLabelText("Client Name"), { target: { value: "Synthetic Client" } });
  fireEvent.change(screen.getByLabelText("Client Email"), { target: { value: "client@example.test" } });
  if (!requirePayment) fireEvent.click(screen.getByLabelText("Require payment before confirming booking"));
  fireEvent.click(screen.getByRole("button", { name: "Create Appointment" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/manager/book-client", expect.objectContaining({
    company_slug: "fixture", artist_id: 2, service_id: 1, date: "2027-11-07", start_time: "01:30",
    start_utc: "2027-11-07T09:30:00Z", end_utc: "2027-11-07T10:30:00Z", availability_id: 42,
    timezone: "America/Vancouver", require_payment: requirePayment
  }), expect.any(Object)));
  if (requirePayment) {
    expect(await screen.findByText(/payment request sent/i)).toBeInTheDocument();
    expect(api.post.mock.calls.filter(([url]) => url !== "/api/manager/booking-draft/preview")).toHaveLength(1);
  } else {
    expect(await screen.findByText(/booking created and hosted payment link is ready/i)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/manager/manual-payments", expect.objectContaining({
      appointment_id: 9, amount_cents: 5000, idempotency_key: "booking:9:booking_payment:1"
    }), expect.any(Object));
    expect(api.post.mock.calls.filter(([url]) => url !== "/api/manager/booking-draft/preview")).toHaveLength(2);
  }
});

it("selects an existing client and creates two draft appointments through one final request", async () => {
  jest.clearAllMocks();
  api.get.mockImplementation(url => Promise.resolve({ data: {
    "/booking/services": [{ id: 1, name: "Fixture service", base_price: 50 }, { id: 3, name: "Second service", base_price: 70 }],
    "/manager/recruiters": [{ id: 2, full_name: "Fixture provider" }, { id: 4, full_name: "Second provider" }],
    "/booking/employee-services": [{ service: { id: 1 }, recruiter: { id: 2 } }, { service: { id: 3 }, recruiter: { id: 4 } }],
    "/booking/clients": [{ id: 8, full_name: "Existing Client", email: "existing@example.test", phone: "5550100" }],
  }[url] }));
  api.post.mockImplementation((url, payload) => Promise.resolve({ data: url === "/api/manager/booking-draft/preview"
    ? { items: payload.items.map(item => ({ ...item, price: "50.00", packages: [] })), errors: [], currency: "CAD",
        total: "100.00", payable_later: "100.00", covered: "0.00", pay_later_allowed: true }
    : { appointment_ids: [9, 10], confirmation_status: "submitted" } }));
  render(<ClientBookingView slug="fixture" token="synthetic-token" />);
  fireEvent.change(screen.getByLabelText("Search existing clients"), { target: { value: "Existing" } });
  fireEvent.click(await screen.findByRole("button", { name: /Existing Client · existing@example.test/ }));
  expect(screen.getByRole("button", { name: "Change client" })).toBeInTheDocument();
  async function select(service, employee) {
    const fields = screen.getAllByRole("combobox");
    fireEvent.mouseDown(fields[0]);
    fireEvent.click(await screen.findByRole("option", { name: service }));
    fireEvent.mouseDown(fields[1]);
    fireEvent.click(await screen.findByRole("option", { name: employee }));
    fireEvent.click(screen.getByRole("button", { name: "Select second occurrence" }));
  }
  await select("Fixture service", "Fixture provider");
  fireEvent.click(screen.getByRole("button", { name: "+ Add Another Service" }));
  await select("Second service", "Second provider");
  fireEvent.click(screen.getByLabelText("Collect separately / Pay later"));
  const create = screen.getByRole("button", { name: "Create 2 Appointments" });
  await waitFor(() => expect(create).toBeEnabled());
  fireEvent.click(create);
  await screen.findByText(/2 appointments created/);
  const mutations = api.post.mock.calls.filter(([url]) => url === "/api/manager/booking-draft/create");
  expect(mutations).toHaveLength(1);
  expect(mutations[0][1]).toEqual(expect.objectContaining({
    client_id: 8, request_key: expect.any(String),
    items: [expect.objectContaining({ service_id: 1, artist_id: 2 }), expect.objectContaining({ service_id: 3, artist_id: 4 })]
  }));
  expect(api.post.mock.calls.some(([url]) => url === "/api/manager/book-client")).toBe(false);
});
