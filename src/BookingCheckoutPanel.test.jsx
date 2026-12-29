import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";

import api from "./utils/api";
import { BookingCheckoutPanel } from "./NewManagementDashboard";

const mockBeginKioskHandoff = jest.fn();

jest.setTimeout(60000);

jest.mock("./utils/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));
jest.mock("./utils/kioskHandoff", () => ({
  beginKioskCustomerHandoff: (...args) => mockBeginKioskHandoff(...args),
}));
jest.mock("jspdf", () => jest.fn());
jest.mock("html2canvas", () => jest.fn());
jest.mock("react-leaflet", () => ({}));
jest.mock("leaflet", () => ({}));
jest.mock("supercluster", () => jest.fn());
jest.mock("./pages/sections/management/WebsiteSuite", () => () => null);
jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
  create: () => ({ get: jest.fn(), post: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } } }),
}));

let mockRouterLocation = { pathname: "/manager/booking-checkout", search: "" };
jest.mock(
  "react-router-dom",
  () => ({
    useNavigate: () => jest.fn(),
    useLocation: () => mockRouterLocation,
    Link: ({ children, ...props }) => <a {...props}>{children}</a>,
  }),
  { virtual: true }
);

jest.mock("@fullcalendar/react", () => {
  const React = require("react");
  return {
    __esModule: true,
    default: React.forwardRef((props, ref) => {
      React.useImperativeHandle(ref, () => ({
        getApi: () => ({ today: jest.fn(), gotoDate: jest.fn(), changeView: jest.fn() }),
      }));
      return (
        <div data-testid="calendar" data-timezone={props.timeZone}>
          <button onClick={() => props.dateClick?.({ dateStr: "2026-10-13" })}>
            Select October 13
          </button>
          <button onClick={() => props.moreLinkClick?.({ date: new Date("2026-10-13T12:00:00Z"), jsEvent: { preventDefault: jest.fn() } })}>
            More October 13 bookings
          </button>
          {props.events.map((event) => (
            <button
              key={event.id}
              onClick={() => props.eventClick?.({ event: { id: event.id, start: new Date(event.start) }, jsEvent: { preventDefault: jest.fn() } })}
            >
              Calendar event {event.title}
            </button>
          ))}
        </div>
      );
    }),
  };
});

const bookings = [
  {
    id: 10,
    status: "completed",
    payment_status: "paid",
    start_iso_local: "2026-10-13T09:00:00-04:00",
    end_iso_local: "2026-10-13T10:00:00-04:00",
    local_date: "2026-10-13",
    local_start_time: "09:00",
    local_end_time: "10:00",
    service: { id: 3, name: "Haircut", base_price: 50 },
    client: { id: 4, full_name: "Ada Client", email: "ada@example.com" },
    recruiter: { id: 7, full_name: "Riley Artist" },
  },
  {
    id: 12,
    status: "booked",
    payment_status: "unpaid",
    start_iso_local: "2026-10-14T00:30:00-04:00",
    end_iso_local: "2026-10-14T01:30:00-04:00",
    local_date: "2026-10-14",
    local_start_time: "00:30",
    local_end_time: "01:30",
    service: { id: 8, name: "Late service" },
    client: { id: 9, full_name: "Night Client", email: "night@example.com" },
    recruiter: { id: 7, full_name: "Riley Artist" },
  },
  {
    id: 11,
    status: "cancelled",
    payment_status: "unpaid",
    start_iso_local: "2026-10-13T11:00:00-04:00",
    end_iso_local: "2026-10-13T12:00:00-04:00",
    local_date: "2026-10-13",
    local_start_time: "11:00",
    local_end_time: "12:00",
    currency: "CAD",
    service: { id: 5, name: "Consultation" },
    client: { id: 6, full_name: "Casey Client", email: "casey@example.com" },
    recruiter: { id: 7, full_name: "Riley Artist" },
  },
  {
    id: 13,
    status: "booked",
    payment_status: "paid",
    start_iso_local: "2026-10-13T14:00:00-04:00",
    end_iso_local: "2026-10-13T15:00:00-04:00",
    local_date: "2026-10-13",
    local_start_time: "14:00",
    local_end_time: "15:00",
    appointment_timezone: "America/Toronto",
    service: { id: 9, name: "Colour service", base_price: 80 },
    client: { id: 14, full_name: "Paid Client", email: "paid@example.com" },
    recruiter: { id: 7, full_name: "Riley Artist" },
  },
  {
    id: 14,
    status: "booked",
    payment_status: "unpaid",
    start_iso_local: "2026-10-05T16:00:00-04:00",
    end_iso_local: "2026-10-05T17:00:00-04:00",
    local_date: "2026-10-05",
    local_start_time: "16:00",
    local_end_time: "17:00",
    service: { id: 10, name: "Team booking" },
    client: { id: 15, full_name: "Team Client", email: "team@example.com" },
    recruiter: { id: 8, full_name: "Other Artist" },
    offline_correction_recovery_scope: "booking-checkout-correction-14",
    payment_operations: [{
      id: "payment-operation:71",
      balance_transaction_id: 71,
      tip_transaction_id: 72,
      transaction_ids: [71, 72],
      kind: "offline_booking_payment",
      provider: "offline",
      status: "captured",
      currency: "CAD",
      total_cents: 13000,
      base_cents: 10000,
      extra_cents: 1000,
      tip_cents: 2000,
      payment_method: "cash",
      recorded_at: "2026-10-11T15:00:00Z",
      correction_eligible: true,
      corrected: false,
      correction: null,
    }],
  },
];

const setMobileViewport = (mobile) => {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: mobile && query.includes("max-width"),
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
};

const renderPanel = (
  entry = "/manager/booking-checkout",
  currentUserInfo = { id: 1, is_manager: true, can_manage_shifts: true }
) => {
  const [pathname, search = ""] = entry.split("?");
  mockRouterLocation = { pathname, search: search ? `?${search}` : "" };
  return render(
    <ThemeProvider theme={createTheme()}>
      <BookingCheckoutPanel
        token="manager-token"
        currentUserInfo={currentUserInfo}
      />
    </ThemeProvider>
  );
};

describe("BookingCheckoutPanel", () => {
  beforeEach(() => {
    setMobileViewport(false);
    window.requestAnimationFrame = (callback) => callback();
    Element.prototype.scrollIntoView = jest.fn();
    api.get.mockImplementation((url) => {
      if (url === "/api/manager/bookings") return Promise.resolve({ data: bookings });
      if (url === "/api/manager/bookings/14/offline-payments/context") {
        return Promise.resolve({
          data: {
            appointment_id: 14,
            recovery_scope: "booking-checkout-scope-14",
            currency_contract: {
              status: "resolved",
              currency: "CAD",
              source: "business_selling_currency",
              historical_locked: false,
              evidence_currencies: [],
              message: "Verified booking currency.",
            },
          },
        });
      }
      if (url === "/api/departments") return Promise.resolve({ data: [{ id: 2, name: "Salon" }] });
      if (url === "/manager/recruiters") {
        return Promise.resolve({
          data: {
            recruiters: [{
              id: 7,
              first_name: "Riley",
              last_name: "Artist",
              email: "riley@example.com",
              department_id: 2,
              timezone: "America/Toronto",
              effective_timezone: "America/Toronto",
            }],
          },
        });
      }
      if (url === "/manager/calendar") {
        return Promise.resolve({
          data: {
            events: [
              {
                id: "avail-31-free-0",
                availability_id: 31,
                recruiter_id: 7,
                date: "2026-10-13",
                start_time: "09:00",
                end_time: "11:00",
                start: "2026-10-13T09:00:00-04:00",
                end: "2026-10-13T11:00:00-04:00",
                booked: false,
              },
              { recruiter_id: 7, date: "2026-10-13", booked: true },
            ],
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
  });

  afterEach(() => jest.clearAllMocks());

  it("keeps filters collapsed and shows completed and cancelled bookings for the selected day", async () => {
    renderPanel();
    expect(screen.getByText("Filters & calendar options")).toBeInTheDocument();
    expect(screen.queryByLabelText("Department")).not.toBeVisible();

    fireEvent.click(await screen.findByText("Select October 13"));

    expect(await screen.findByText(/Bookings for Tuesday, October 13, 2026/)).toBeInTheDocument();
    expect(screen.getByText("Ada Client • Riley Artist")).toBeInTheDocument();
    expect(screen.getByText("Casey Client • Riley Artist")).toBeInTheDocument();
    expect(screen.getByText("completed")).toBeInTheDocument();
    expect(screen.getByText("cancelled")).toBeInTheDocument();
    const completed = screen.getByRole("button", { name: /Ada Client • Riley Artist/ });
    const cancelled = screen.getByRole("button", { name: /Casey Client • Riley Artist/ });
    expect(within(completed).getByText("paid")).toBeInTheDocument();
    expect(within(cancelled).getByText("unpaid")).toBeInTheDocument();

    // All Employees uses the viewer's local day. The Toronto 00:30 booking
    // on October 14 belongs to October 13 in Vancouver.
    const night = new Date("2026-10-14T00:30:00-04:00");
    const nightCard = screen.queryByRole("button", { name: /Night Client • Riley Artist/ });
    if (night.getDate() === 13) {
      expect(nightCard).toBeInTheDocument();
      expect(within(nightCard).getByText("unpaid")).toBeInTheDocument();
      expect(screen.getByText("4 bookings")).toBeInTheDocument();
    } else {
      expect(nightCard).not.toBeInTheDocument();
      expect(screen.getByText("3 bookings")).toBeInTheDocument();
    }
  });

  it("defaults a manager to their own employee record without overriding manual selection", async () => {
    renderPanel(
      "/manager/booking-checkout",
      { id: 7, email: "riley@example.com", is_manager: true, can_manage_shifts: true }
    );

    fireEvent.click(await screen.findByText("Filters & calendar options"));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Employee" })).toHaveTextContent("Riley Artist"));
    expect(screen.getByTestId("calendar")).toHaveAttribute("data-timezone", "America/Toronto");
    expect(screen.queryByText("Calendar event Team booking")).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Employee" }));
    fireEvent.click(screen.getByRole("option", { name: "All Employees" }));
    expect(screen.getByText(/All departments • All employees/)).toBeInTheDocument();
  });

  it("keeps a primary manager on the team-wide calendar by default", async () => {
    renderPanel(
      "/manager/booking-checkout",
      {
        id: 7,
        email: "riley@example.com",
        is_manager: true,
        is_primary: true,
        can_manage_shifts: true,
      }
    );

    fireEvent.click(await screen.findByText("Filters & calendar options"));
    expect(await screen.findByText(/All departments • All employees/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Employee" })).not.toHaveTextContent("Riley Artist");
    expect(screen.getByText("Calendar event Team booking")).toBeInTheDocument();
  });

  it("opens the same payment dialog from a day card and calendar event", async () => {
    renderPanel();
    fireEvent.click(await screen.findByText("Select October 13"));
    fireEvent.click(await screen.findByText("Ada Client • Riley Artist"));
    expect(await screen.findByRole("dialog", { name: "Collect Payment" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Collect Payment" })).not.toBeInTheDocument());
    fireEvent.click(screen.getByText("Calendar event Haircut"));
    expect(await screen.findByRole("dialog", { name: "Collect Payment" })).toBeInTheDocument();
  });

  it("opens the currency-bound offline form from Booking Checkout on desktop and mobile", async () => {
    for (const mobile of [false, true]) {
      setMobileViewport(mobile);
      const view = renderPanel();
      fireEvent.click(await screen.findByText("Calendar event Team booking"));
      if (mobile) {
        fireEvent.click(await screen.findByText("Team Client • Other Artist"));
      }
      const collectDialog = await screen.findByRole("dialog", { name: "Collect Payment" });
      expect(within(collectDialog).getByText("Payment history")).toBeInTheDocument();
      expect(within(collectDialog).getByRole("button", { name: "Correct erroneous entry" })).toBeInTheDocument();
      fireEvent.click(within(collectDialog).getByRole("radio", { name: /Record offline payment/i }));
      fireEvent.click(within(collectDialog).getByRole("button", { name: "Record offline payment" }));
      const offlineDialog = await screen.findByRole("dialog", { name: "Record offline payment received" });
      expect(within(offlineDialog).getByDisplayValue("CAD")).toBeDisabled();
      expect(within(offlineDialog).getByText(/never creates a balancing transaction/i)).toBeInTheDocument();
      view.unmount();
    }
  });

  it("selects and scrolls to mobile day bookings without opening the payment dialog", async () => {
    setMobileViewport(true);
    renderPanel();

    fireEvent.click(await screen.findByText("Calendar event Haircut"));

    expect(await screen.findByText(/Bookings for Tuesday, October 13, 2026/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Collect Payment" })).not.toBeInTheDocument();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });

    Element.prototype.scrollIntoView.mockClear();
    fireEvent.click(screen.getByText("More October 13 bookings"));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });

    fireEvent.click(screen.getByText("Ada Client • Riley Artist"));
    expect(await screen.findByRole("dialog", { name: "Collect Payment" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close payment details" })).toBeInTheDocument();
  });

  it.each([undefined, "USD", "CAD"])("uses the resolved CAD contract when the list field is %s", async currency => {
    const get = api.get.getMockImplementation();
    const row = { ...bookings[2], currency, status: "booked", payment_status: "partial_payment",
      currency_contract: { status: "resolved", currency: "CAD" },
      amount_contract: { status: "resolved", remaining_cents: 2500 } };
    api.get.mockImplementation((url, ...args) => url === "/api/manager/bookings"
      ? Promise.resolve({ data: [row] }) : get(url, ...args));
    api.post.mockResolvedValue({ data: { checkout_url: "https://example.test/payment" } });
    renderPanel();
    fireEvent.click(await screen.findByText("Select October 13"));
    fireEvent.click(await screen.findByText("Casey Client • Riley Artist"));
    const dialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    expect(within(dialog).getByText("Currency: CAD")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Base amount")).toHaveValue("25");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create payment link" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/manager/manual-payments",
      expect.objectContaining({ appointment_id: 11, amount_cents: 2500, currency: "CAD",
        payment_breakdown: expect.objectContaining({ currency: "CAD", base_cents: 2500 }) })));
  });

  it("protects an ambiguous currency without removing offline verification", async () => {
    const get = api.get.getMockImplementation();
    api.get.mockImplementation((url, ...args) => url === "/api/manager/bookings"
      ? Promise.resolve({ data: [{ ...bookings[2], currency_contract: { status: "ambiguous", currency: null } }] })
      : get(url, ...args));
    renderPanel();
    fireEvent.click(await screen.findByText("Select October 13"));
    fireEvent.click(await screen.findByText("Casey Client • Riley Artist"));
    const dialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    expect(within(dialog).getByText("Currency: Unavailable")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Create payment link" })).toBeDisabled();
    expect(within(dialog).getByRole("radio", { name: /offline/i })).toBeEnabled();
  });

  it("preserves the existing payment-link payload from a selected-day booking card", async () => {
    api.post.mockResolvedValueOnce({ data: { checkout_url: "https://payments.example.test/session" } });
    renderPanel();
    fireEvent.click(await screen.findByText("Select October 13"));
    fireEvent.click(await screen.findByText("Casey Client • Riley Artist"));
    const dialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    fireEvent.change(within(dialog).getByLabelText("Base amount"), { target: { value: "25" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create payment link", exact: true }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/api/manager/manual-payments", {
        appointment_id: 11,
        currency: "CAD",
        description: "Booking #11 • Consultation",
        amount_cents: 2500,
        client_id: 6,
        payment_purpose: "booking_payment",
        payment_revision: 1,
        idempotency_key: "booking:11:booking_payment:1",
        payment_breakdown: {
          version: 1,
          source: "manager_booking_payment_link",
          base_cents: 2500,
          extra_cents: 0,
          tip_cents: 0,
          total_cents: 2500,
          currency: "CAD",
        },
      });
    });
    expect(await within(dialog).findByDisplayValue("https://payments.example.test/session")).toBeInTheDocument();
  });

  it("reports a settled booking obligation without exposing its historical hosted URL", async () => {
    api.post.mockResolvedValueOnce({
      data: {
        payment_state: "settled",
        idempotent_replay: true,
        checkout_url: null,
        invoice: { hosted_invoice_url: "https://payments.example.test/already-paid" },
      },
    });
    renderPanel();
    fireEvent.click(await screen.findByText("Select October 13"));
    fireEvent.click(await screen.findByText("Casey Client • Riley Artist"));
    const dialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    fireEvent.change(within(dialog).getByLabelText("Base amount"), { target: { value: "25" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create payment link", exact: true }));

    expect(await screen.findByText("This booking payment is already settled.")).toBeInTheDocument();
    expect(within(dialog).queryByDisplayValue("https://payments.example.test/already-paid")).not.toBeInTheDocument();
  });

  it("keeps payment methods compact and preserves the kiosk checkout contract", async () => {
    api.post.mockResolvedValueOnce({ data: { token: "kiosk-token" } });
    renderPanel();
    fireEvent.click(await screen.findByText("Select October 13"));
    fireEvent.click(await screen.findByText("Casey Client • Riley Artist"));

    const dialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    expect(within(dialog).getByRole("radio", { name: /Send payment link/i })).toBeChecked();
    expect(within(dialog).getByRole("radio", { name: /Charge saved card/i })).toBeDisabled();
    expect(within(dialog).getByText("Pay on this device (Kiosk)")).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText("Additional charge"), { target: { value: "7.50" } });
    fireEvent.change(within(dialog).getByLabelText("Base amount"), { target: { value: "25" } });
    fireEvent.click(within(dialog).getByRole("radio", { name: /Pay on this device \(Kiosk\)/i }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Start kiosk checkout" }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/api/manager/bookings/11/kiosk-token", {
        base_amount_cents: 2500,
        extra_amount_cents: 750,
      });
    });
    expect(mockBeginKioskHandoff).toHaveBeenCalledWith({
      token: "kiosk-token",
      appointmentId: 11,
    });
  });

  it("auto-opens an appointment deep link only once", async () => {
    renderPanel("/manager/booking-checkout?appointmentId=10");
    expect(await screen.findByRole("dialog", { name: "Collect Payment" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Collect Payment" })).not.toBeInTheDocument());
    fireEvent.click(screen.getByText("Refresh"));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/manager/bookings"));
    expect(screen.queryByRole("dialog", { name: "Collect Payment" })).not.toBeInTheDocument();
  });

  it("requires one employee and lets a shift manager close a day through the canonical endpoint", async () => {
    api.post.mockResolvedValueOnce({ data: { deleted: 0, skipped_booked: 2, skipped_manager_created: 3 } });
    renderPanel(
      "/manager/booking-checkout",
      { id: 8, is_manager: false, can_manage_shifts: true, can_collect_payments_self: false }
    );

    expect(await screen.findByText(/cannot be changed for All Employees/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close Day" })).toBeDisabled();

    fireEvent.click(screen.getByText("Filters & calendar options"));
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: "Riley Artist" }));
    fireEvent.click(screen.getByText("Select October 13"));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith("/manager/calendar", {
        params: { recruiter_id: 7, view: "fragments" },
      });
    });
    expect(await screen.findByText("1 available fragment")).toBeInTheDocument();
    expect(screen.getByText("1 booked fragment")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close Day" }));
    const dialog = await screen.findByRole("dialog", { name: "Close availability for this day?" });
    expect(within(dialog).getByText(/Riley Artist.*America\/Toronto/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Existing bookings are not cancelled/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close Day" }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/api/manager/availability/close-day", {
        recruiter_id: 7,
        date: "2026-10-13",
      });
    });
    expect(await screen.findByText(/0 free slots removed; 2 booked slots preserved/i)).toBeInTheDocument();
    expect(screen.getByText(/3 manager-created slots were protected/i)).toBeInTheDocument();
  });

  it("does not expose availability mutations to a self-payment-only employee", async () => {
    renderPanel(
      "/manager/booking-checkout",
      { id: 7, is_manager: false, can_manage_shifts: false, can_collect_payments_self: true }
    );
    await screen.findByText("Booking Checkout Calendar");
    expect(screen.queryByText(/Availability for/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close Day" })).not.toBeInTheDocument();
  });

  it("submits the employee-local keep range without legacy fallbacks", async () => {
    api.post.mockResolvedValueOnce({ data: { deleted: 3, skipped_booked: 1 } });
    renderPanel();
    fireEvent.click(screen.getByText("Filters & calendar options"));
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: "Riley Artist" }));
    fireEvent.click(screen.getByText("Select October 13"));

    fireEvent.click(screen.getByRole("button", { name: "Edit Available Window" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit available window" });
    expect(within(dialog).getByText(/does not create, extend, or reopen availability/i)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Start time"), { target: { value: "10:00" } });
    fireEvent.change(within(dialog).getByLabelText("End time"), { target: { value: "16:00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep This Window" }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/api/manager/availability/keep-range", {
        recruiter_id: 7,
        date: "2026-10-13",
        start_time: "10:00",
        end_time: "16:00",
      });
    });
    expect(await screen.findByText(/3 free slots removed; 1 booked slot preserved/i)).toBeInTheDocument();
  });

  it("edits and deletes an individual free slot through the canonical availability endpoint", async () => {
    api.put.mockResolvedValueOnce({ data: { status: "updated" } });
    api.delete.mockResolvedValueOnce({ data: { status: "deleted" } });
    renderPanel();
    fireEvent.click(screen.getByText("Filters & calendar options"));
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: "Riley Artist" }));
    fireEvent.click(screen.getByText("Select October 13"));

    expect(await screen.findByText("1 available fragment")).toBeInTheDocument();
    const manageSlot = await screen.findByRole("button", { name: "Manage 09:00 availability" });
    fireEvent.click(manageSlot);
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit slot" }));
    const editDialog = await screen.findByRole("dialog", { name: "Edit availability slot" });
    fireEvent.change(within(editDialog).getByLabelText("End time"), { target: { value: "10:30" } });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save Slot" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("/manager/availability/31", {
      date: "2026-10-13",
      start_time: "09:00",
      end_time: "10:30",
    }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Edit availability slot" })).not.toBeInTheDocument());
    fireEvent.click(await screen.findByRole("button", { name: "Manage 09:00 availability" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete slot" }));
    const deleteDialog = await screen.findByRole("dialog", { name: "Delete this availability slot?" });
    fireEvent.click(within(deleteDialog).getByRole("button", { name: "Delete Slot" }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/manager/availability/31"));
  });

  it("lets managers reschedule and cancel a booking while keeping refunds separate", async () => {
    api.patch.mockResolvedValueOnce({ data: { updated: true } });
    api.post.mockResolvedValueOnce({ data: { message: "cancelled" } });
    renderPanel();
    fireEvent.click(await screen.findByText("Select October 13"));
    fireEvent.click(await screen.findByText("Paid Client • Riley Artist"));

    const paymentDialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    expect(within(paymentDialog).getByRole("button", { name: /Booking details & updates/i })).toBeInTheDocument();
    expect(within(paymentDialog).queryByText("Booking actions")).not.toBeInTheDocument();
    fireEvent.click(within(paymentDialog).getByRole("button", { name: "Edit date & time" }));
    const editDialog = await screen.findByRole("dialog", { name: "Edit booking date and time" });
    fireEvent.change(within(editDialog).getByLabelText("Start time"), { target: { value: "10:00" } });
    fireEvent.change(within(editDialog).getByLabelText("End time"), { target: { value: "11:00" } });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save new time" }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith("/api/manager/bookings/13", {
      date: "2026-10-13",
      start_time: "10:00",
      end_time: "11:00",
    }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Edit booking date and time" })).not.toBeInTheDocument());
    const refreshedPaymentDialog = screen.getByRole("dialog", { name: "Collect Payment" });

    fireEvent.click(within(refreshedPaymentDialog).getByRole("button", { name: "Cancel booking" }));
    const cancelDialog = await screen.findByRole("dialog", { name: "Cancel this booking?" });
    expect(within(cancelDialog).getByText(/does not issue a refund/i)).toBeInTheDocument();
    fireEvent.click(within(cancelDialog).getByRole("button", { name: "Cancel booking" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/manager/bookings/13/cancel", {}));
  });

  it("uses the employee timezone for a midnight booking and the availability date", async () => {
    api.post.mockResolvedValueOnce({ data: { deleted: 0, skipped_booked: 1 } });
    renderPanel();
    fireEvent.click(screen.getByText("Filters & calendar options"));
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: "Riley Artist" }));

    expect(screen.getByTestId("calendar")).toHaveAttribute(
      "data-timezone",
      "America/Toronto"
    );
    fireEvent.click(screen.getByText("Calendar event Late service"));
    const paymentDialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    fireEvent.click(within(paymentDialog).getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Collect Payment" })).not.toBeInTheDocument()
    );
    expect(
      await screen.findByText(/Bookings for Wednesday, October 14, 2026/)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close Day" }));
    const availabilityDialog = await screen.findByRole("dialog", {
      name: "Close availability for this day?",
    });
    fireEvent.click(within(availabilityDialog).getByRole("button", { name: "Close Day" }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/api/manager/availability/close-day", {
        recruiter_id: 7,
        date: "2026-10-14",
      });
    });
  });

  it("ignores an availability mutation response after the selected day changes", async () => {
    let resolveMutation;
    api.post.mockReturnValueOnce(new Promise((resolve) => { resolveMutation = resolve; }));
    renderPanel();
    fireEvent.click(screen.getByText("Filters & calendar options"));
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: "Riley Artist" }));

    fireEvent.click(screen.getByRole("button", { name: "Close Day" }));
    const dialog = await screen.findByRole("dialog", { name: "Close availability for this day?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Close Day" }));
    fireEvent.click(screen.getByText("Select October 13"));
    resolveMutation({ data: { deleted: 9, skipped_booked: 0 } });

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Close availability for this day?" })).not.toBeInTheDocument());
    expect(screen.queryByText(/9 free slots removed/i)).not.toBeInTheDocument();
  });
});
