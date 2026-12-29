import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ClientBookingView, { bookingDeliveryNotice } from "./ClientBookingView";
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

it.each([
  ["2027-01-13T06:30:00Z", "America/Vancouver", "Jan 12, 2027 · 11:30 PM", "Jan 13, 2027 · 1:30 AM"],
  ["2027-11-07T05:30:00Z", "America/Toronto", "1:30 AM (UTC-04:00)", null],
  ["2027-11-07T06:30:00Z", "America/Toronto", "1:30 AM (UTC-05:00)", null],
])("shows the correct calendar date and repeated hour for %s", async (startISO, tz, artistTime, calendarTime) => {
  api.get.mockImplementation(url => Promise.resolve({ data: {
    "/booking/services": [], "/manager/recruiters": [{ id: 2, full_name: "Fixture provider" }],
    "/booking/employee-services": [],
  }[url] }));
  render(<ClientBookingView token="fixture" slug="studio" calendarTimezone="America/Toronto"
    initialSlot={{ recruiter_id: 2, tz, startISO, availability_id: 42 }}/>);
  expect(await screen.findByText("Fixture provider")).toBeInTheDocument();
  expect(screen.getByText((text) => text.includes(artistTime))).toBeInTheDocument();
  const calendarLabel = screen.queryByText(/Calendar ·/);
  expect(calendarLabel?.textContent ?? null).toEqual(calendarTime ? expect.stringContaining(calendarTime) : null);
});

it.each([
  { start_utc: "2027-11-07T08:30:00Z" },
  { artist_id: 3 },
  { service_id: 3 },
  { availability_id: 41 },
  { end_utc: "2027-11-07T11:30:00Z" },
  { date: "2027-11-08" },
  { start_time: "03:30" },
  { timezone: "America/Toronto" },
])("keeps the selected instant visible and rejects a mismatched preview %j", async mismatch => {
  jest.clearAllMocks();
  api.get.mockImplementation(url => Promise.resolve({ data: {
    "/booking/services": [{ id: 1, name: "Fixture service", base_price: 50 }],
    "/manager/recruiters": [{ id: 2, full_name: "Fixture provider" }],
    "/booking/employee-services": [{ service: { id: 1 }, recruiter: { id: 2 } }],
    "/booking/clients": [{ id: 9, full_name: "Client One", email: "one@example.test" }],
  }[url] }));
  api.post.mockImplementation((url, payload) => Promise.resolve({ data: {
    items: payload.items.map(item => ({ ...item, ...mismatch, price: 50, duration: 60 })),
    errors: [], currency: "CAD",
  } }));
  render(<ClientBookingView token="fixture" slug="studio" calendarTimezone="America/Toronto"
    initialSlot={{ recruiter_id: 2, tz: "America/Vancouver", localDate: "2027-11-07",
      startISO: "2027-11-07T09:30:00Z", availability_id: 42 }}/>);
  expect(await screen.findByText("Fixture provider")).toBeInTheDocument();
  expect(screen.getByText(/2:30 AM · America\/Vancouver/)).toBeInTheDocument();
  expect(screen.getByText(/4:30 AM · America\/Toronto/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search existing clients"), { target: { value: "Client" } });
  fireEvent.click(await screen.findByRole("button", { name: /Client One/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Select second occurrence" }));
  expect(await screen.findByText(/appointment details changed/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Book appointment" })).toBeDisabled();
  expect(screen.queryByText("Current appointment")).not.toBeInTheDocument();
  expect(api.post.mock.calls.every(([url]) => url === "/api/manager/booking-draft/preview")).toBe(true);
});

it("requires a second, explicit confirmation of the calendar artist and time before booking", async () => {
  jest.clearAllMocks();
  api.get.mockImplementation(url => Promise.resolve({ data: {
    "/booking/services": [{ id: 1, name: "Fixture service", base_price: 50 }],
    "/manager/recruiters": [{ id: 2, full_name: "Fixture provider" }],
    "/booking/employee-services": [{ service: { id: 1 }, recruiter: { id: 2 } }],
    "/booking/clients": [{ id: 9, full_name: "Client One", email: "one@example.test" }],
  }[url] }));
  api.post.mockImplementation((url, payload) => Promise.resolve({ data: url === "/api/manager/booking-draft/preview"
    ? { items: payload.items.map(item => ({ ...item, price: 50, duration: 60 })), errors: [], currency: "CAD" }
    : { appointment_id: 9 } }));
  render(<ClientBookingView token="fixture" slug="studio" calendarTimezone="America/Toronto"
    initialSlot={{ recruiter_id: 2, tz: "America/Vancouver", localDate: "2027-11-07",
      startISO: "2027-11-07T09:30:00Z", availability_id: 42 }}/>);
  fireEvent.change(screen.getByLabelText("Search existing clients"), { target: { value: "Client" } });
  fireEvent.click(await screen.findByRole("button", { name: /Client One/ }));
  fireEvent.click(screen.getByRole("button", { name: "Select second occurrence" }));
  const book = screen.getByRole("button", { name: "Book appointment" });
  await waitFor(() => expect(book).toBeEnabled());
  fireEvent.click(book);
  const review = await screen.findByRole("dialog", { name: "Confirm appointment" });
  expect(review).toHaveTextContent("Fixture provider");
  expect(review).toHaveTextContent("2:30 AM · America/Vancouver");
  expect(review).toHaveTextContent("4:30 AM · America/Toronto");
  expect(api.post.mock.calls.every(([url]) => url === "/api/manager/booking-draft/preview")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/manager/book-client", expect.objectContaining({
    artist_id: 2, availability_id: 42, start_utc: "2027-11-07T09:30:00Z", end_utc: "2027-11-07T10:30:00Z"
  }), expect.any(Object)));
});

async function submitRepeatedHour(requirePayment, response = { appointment_id: 9, payment_url: "https://example.test/pay" }, missingEmail = false) {
  jest.clearAllMocks();
  api.get.mockImplementation(url => Promise.resolve({ data: {
    "/booking/clients": [{ id: 8, full_name: "Existing Client" }],
    "/booking/services": [{ id: 1, name: "Fixture service", base_price: 50 }],
    "/manager/recruiters": [{ id: 2, full_name: "Fixture provider" }],
    "/booking/employee-services": [{ service: { id: 1 }, recruiter: { id: 2 } }]
  }[url] }));
  api.post.mockImplementation((url, payload) => Promise.resolve({ data: url === "/api/manager/booking-draft/preview"
    ? { items: payload.items.map(item => ({ ...item, price: "50.00", packages: [] })), errors: [], currency: "CAD", total: "50.00", covered: "0.00", payable_later: "50.00", pay_later_allowed: true }
    : url === "/api/manager/manual-payments"
    ? { checkout_url: "https://example.test/invoice" }
    : response
  }));
  render(<ClientBookingView slug="fixture" token="synthetic-token" />);
  const selects = await screen.findAllByRole("combobox");
  fireEvent.mouseDown(selects[0]);
  fireEvent.click(await screen.findByRole("option", { name: "Fixture service" }));
  fireEvent.mouseDown(selects[1]);
  fireEvent.click(await screen.findByRole("option", { name: "Fixture provider" }));
  fireEvent.click(screen.getByRole("button", { name: "Select second occurrence" }));
  expect(screen.queryByLabelText("Client Name")).not.toBeInTheDocument();
  if (missingEmail) {
    fireEvent.change(screen.getByLabelText("Search existing clients"), { target: { value: "Existing" } });
    fireEvent.click(await screen.findByRole("button", { name: /Existing Client/ }));
  } else {
    fireEvent.click(screen.getByRole("button", { name: "+ Add New Client" }));
    fireEvent.change(screen.getByLabelText("Client Name"), { target: { value: "Synthetic Client" } });
    fireEvent.change(screen.getByLabelText("Client Email"), { target: { value: "client@example.test" } });
  }
  if (!requirePayment) fireEvent.click(screen.getByLabelText("Require payment before confirming booking"));
  fireEvent.click(screen.getByRole("button", { name: "Create Appointment" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/manager/book-client", expect.objectContaining({
    company_slug: "fixture", artist_id: 2, service_id: 1, date: "2027-11-07", start_time: "01:30",
    start_utc: "2027-11-07T09:30:00Z", end_utc: "2027-11-07T10:30:00Z", availability_id: 42,
    timezone: "America/Vancouver", require_payment: requirePayment
  }), expect.any(Object)));
}

it("submits the selected repeated-hour occurrence with a payment request", async () => {
  await submitRepeatedHour(true);
  expect(await screen.findByText(/Payment required before confirmation/)).toHaveTextContent("Email delivery is unconfirmed.");
  expect(screen.getByRole("button", { name: "Copy payment link" })).toBeEnabled();
  expect(screen.queryByText(/request sent/i)).not.toBeInTheDocument();
  expect(api.post.mock.calls.filter(([url]) => url !== "/api/manager/booking-draft/preview")).toHaveLength(1);
});

it("submits the selected repeated-hour occurrence with a hosted payment link", async () => {
  await submitRepeatedHour(false);
  expect(await screen.findByText(/booking created and hosted payment link is ready/i)).toBeInTheDocument();
  expect(api.post).toHaveBeenCalledWith("/api/manager/manual-payments", expect.objectContaining({
    appointment_id: 9, amount_cents: 5000, idempotency_key: "booking:9:booking_payment:1"
  }), expect.any(Object));
  expect(api.post.mock.calls.filter(([url]) => url !== "/api/manager/booking-draft/preview")).toHaveLength(2);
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

it("does not promise a payment link or sent email when the server returns only an appointment", async () => {
  await submitRepeatedHour(true, { appointment_id: 9 });
  expect(await screen.findByText(/No payment link was returned/)).toHaveTextContent("Email delivery is unconfirmed.");
  expect(screen.queryByRole("button", { name: "Copy payment link" })).not.toBeInTheDocument();
  expect(api.post.mock.calls.filter(([url]) => url.endsWith("/book-client"))).toHaveLength(1);
});

it.each([
  [{ queued: 1 }, "Customer email queued."],
  [{ failed_to_queue: 1, queued: 1 }, "Customer email needs attention. Check delivery before contacting the client."],
  [{ customer_status: "sent" }, "Customer email sent."],
  [{ disabled: 1 }, "Customer email was not sent."],
  [{ status: "pending" }, "Email delivery is unconfirmed."],
  [undefined, "Email delivery is unconfirmed."],
])("labels only the reported delivery outcome for %j", (email_delivery, expected) => {
  expect(bookingDeliveryNotice({ email_delivery, payment_required: true })).toEqual(expected);
});

it.each([true, false])("handles clipboard success or refusal without resubmitting a booking (%s)", async copied => {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writeText = copied ? jest.fn().mockResolvedValue() : jest.fn().mockRejectedValue(new Error("denied"));
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  try {
    await submitRepeatedHour(true);
    fireEvent.click(await screen.findByRole("button", { name: "Copy payment link" }));
    expect(await screen.findByRole("status")).toHaveTextContent(copied ? "Payment link copied" : "Copy unavailable");
    expect(writeText).toHaveBeenCalledWith("https://example.test/pay");
    expect(api.post.mock.calls.filter(([url]) => url.endsWith("/book-client"))).toHaveLength(1);
  } finally {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else delete navigator.clipboard;
  }
});

it("identifies a missing email independently of link availability", async () => {
  await submitRepeatedHour(true, { appointment_id: 9, payment_required: true, payment_url: "https://example.test/pay" }, true);
  expect(await screen.findByText(/No client email is available/)).not.toHaveTextContent("sent");
  expect(screen.getByRole("button", { name: "Copy payment link" })).toBeEnabled();
});
