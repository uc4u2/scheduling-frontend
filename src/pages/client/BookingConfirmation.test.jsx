import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import BookingConfirmation from "./BookingConfirmation";

const mockApiGet = jest.fn();
const mockClearCheckoutRequestKey = jest.fn();
const mockGetWebsiteShellByHost = jest.fn();
const mockGetWebsiteShell = jest.fn();

jest.mock("react-router-dom", () => ({
  useParams: () => ({ slug: "tenant", bookingId: undefined }),
  useNavigate: () => jest.fn(),
  useLocation: () => ({ pathname: "/booking-confirmation", search: "?session_id=cs_capture_1" }),
  useSearchParams: () => [new URLSearchParams("session_id=cs_capture_1")],
}), { virtual: true });

jest.mock("../../utils/api", () => ({
  __esModule: true,
  api: {
    get: (...args) => mockApiGet(...args),
  },
  publicSite: {
    getWebsiteShellByHost: (...args) => mockGetWebsiteShellByHost(...args),
    getWebsiteShell: (...args) => mockGetWebsiteShell(...args),
  },
}));

jest.mock("../../utils/cart", () => ({
  clearCart: jest.fn(),
}));

jest.mock("../../utils/hostedCheckout", () => ({
  CHECKOUT_SESSION_STORAGE_KEY: "checkout_stripe_session_id",
  PENDING_CHECKOUT_STORAGE_KEY: "checkout_pending_checkout_id",
  clearCheckoutRequestKey: (...args) => mockClearCheckoutRequestKey(...args),
}));

jest.mock("../../utils/tenant", () => ({
  getTenantHostMode: () => "custom",
}));

jest.mock("./PublicPageShell", () => ({ children }) => <>{children}</>);

describe("BookingConfirmation card-on-file return states", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    mockGetWebsiteShellByHost.mockResolvedValue({});
    mockGetWebsiteShell.mockResolvedValue({});
  });

  test("shows the safe failed verification message for capture mode", async () => {
    mockApiGet.mockResolvedValue({
      data: {
        id: "cs_capture_1",
        checkout_mode: "capture",
        customer_status: "failed",
        currency: "CAD",
        payment_status: "unpaid",
        status: "complete",
        line_items: [],
      },
    });

    render(<BookingConfirmation slugOverride="tenant" />);

    await waitFor(() => {
      expect(
        screen.getByText("We could not verify and save this card. Try another card to complete your booking."),
      ).toBeInTheDocument();
    });

    expect(screen.getByText("Card verification incomplete")).toBeInTheDocument();
    expect(screen.queryByText("Order confirmed")).not.toBeInTheDocument();
  });

  test("a paid package checkout without an appointment shows reconciliation, and retries only the same session", async () => {
    const paid = { id: "cs_capture_1", checkout_mode: "pay", currency: "CAD", paid: true,
      payment_status: "paid", status: "complete", amount_total: 2000, payment_received: true,
      pending_checkout_id: "fixture-pending-reference", appointments: [], line_items: [] };
    mockApiGet.mockResolvedValueOnce({ data: { ...paid, booking_fulfillment_status: "paid_unfulfilled" } })
      .mockResolvedValue({ data: { ...paid, booking_fulfillment_status: "confirmed", appointments: [{ id: 42 }] } });
    render(<BookingConfirmation slugOverride="tenant" />);
    expect(await screen.findByText("Payment received — booking not confirmed")).toBeInTheDocument();
    expect(screen.getByText(/do not pay again/i)).toBeInTheDocument();
    expect(screen.getByText(/fixture-pending-reference/)).toBeInTheDocument();
    expect(screen.queryByText("Order confirmed")).not.toBeInTheDocument();
    expect(screen.queryByText(/We sent a confirmation/)).not.toBeInTheDocument();
    expect(mockClearCheckoutRequestKey).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Check booking status" }));
    expect(await screen.findByText("Booking confirmed")).toBeInTheDocument();
    expect(mockApiGet.mock.calls.filter(([url]) => url.includes("/checkout-session/"))).toEqual([
      ["/public/tenant/checkout-session/cs_capture_1"], ["/public/tenant/checkout-session/cs_capture_1"],
    ]);
    expect(mockClearCheckoutRequestKey).toHaveBeenCalledWith({ scope: "tenant" });
  });

  test("a hosted return does not report a confirmed order before its status arrives", async () => {
    let resolveStatus;
    mockApiGet.mockReturnValue(new Promise(resolve => { resolveStatus = resolve; }));
    render(<BookingConfirmation slugOverride="tenant" />);
    expect(await screen.findByText("Checking checkout status...")).toBeInTheDocument();
    expect(screen.queryByText("Order confirmed")).not.toBeInTheDocument();
    resolveStatus({ data: { id: "cs_capture_1", booking_fulfillment_status: "paid_unfulfilled",
      paid: true, payment_status: "paid", amount_total: 2000, currency: "CAD", appointments: [] } });
    expect(await screen.findByText("Payment received — booking not confirmed")).toBeInTheDocument();
  });

  test("verified provider refund evidence never presents an unfulfilled booking as confirmed", async () => {
    mockApiGet.mockResolvedValue({ data: { id: "cs_capture_1", checkout_mode: "pay", currency: "CAD",
      paid: true, payment_status: "paid", status: "complete", amount_total: 2000, payment_received: true,
      pending_checkout_id: "fixture-pending-reference", booking_fulfillment_status: "refund_observed",
      package_refunded_cents: 2000, appointments: [], line_items: [] } });
    render(<BookingConfirmation slugOverride="tenant" />);
    expect(await screen.findByText("Refund recorded — booking not confirmed")).toBeInTheDocument();
    expect(screen.queryByText("Order confirmed")).not.toBeInTheDocument();
    expect(screen.queryByText(/We sent a confirmation/)).not.toBeInTheDocument();
    expect(mockClearCheckoutRequestKey).not.toHaveBeenCalled();
  });

  test("completed ordinary payment processing does not confirm the appointment", async () => {
    mockApiGet.mockResolvedValue({ data: { id: "cs_capture_1", checkout_mode: "pay", currency: "CAD",
      paid: false, payment_status: "unpaid", status: "complete", amount_total: 12000,
      pending_checkout_id: "fixture-pending-reference", booking_fulfillment_status: "pending", appointments: [] } });
    render(<BookingConfirmation slugOverride="tenant" />);
    expect(await screen.findByText("Booking payment pending")).toBeInTheDocument();
    expect(screen.queryByText("Order confirmed")).not.toBeInTheDocument();
    expect(mockClearCheckoutRequestKey).not.toHaveBeenCalled();
  });

  test("verified closed checkout offers basket recovery without reporting payment success", async () => {
    mockApiGet.mockResolvedValue({ data: { id: "cs_capture_1", checkout_mode: "pay", currency: "CAD",
      paid: false, payment_status: "unpaid", status: "expired", booking_fulfillment_status: "checkout_closed",
      pending_checkout_id: "fixture-pending-reference", appointments: [] } });
    render(<BookingConfirmation slugOverride="tenant" />);
    expect(await screen.findByText("Checkout closed — booking not confirmed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Return to Basket" })).toBeInTheDocument();
    expect(mockClearCheckoutRequestKey).toHaveBeenCalledWith({ scope: "tenant" });
    expect(screen.queryByText("Order confirmed")).not.toBeInTheDocument();
  });

  test("shows the processing message while card verification is still pending", async () => {
    mockApiGet.mockResolvedValue({
      data: {
        id: "cs_capture_1",
        checkout_mode: "capture",
        customer_status: "verifying",
        currency: "CAD",
        payment_status: "unpaid",
        status: "open",
        line_items: [],
      },
    });

    render(<BookingConfirmation slugOverride="tenant" />);

    await waitFor(() => {
      expect(
        screen.getByText("We're confirming the card with Stripe and completing your booking."),
      ).toBeInTheDocument();
    });
  });

  test("shows the slot unavailable message without provider ids", async () => {
    mockApiGet.mockResolvedValue({
      data: {
        id: "cs_capture_1",
        checkout_mode: "capture",
        customer_status: "slot_unavailable",
        currency: "CAD",
        payment_status: "unpaid",
        status: "complete",
        line_items: [],
        error: "setup_intent seti_123 payment_method pm_456 customer cus_789",
      },
    });

    render(<BookingConfirmation slugOverride="tenant" />);

    await waitFor(() => {
      expect(
        screen.getByText("Your card was saved, but the selected time is no longer available. Choose another appointment time."),
      ).toBeInTheDocument();
    });

    expect(screen.queryByText(/seti_/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/pm_/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/cus_/i)).not.toBeInTheDocument();
  });

  test("shows immutable variant product snapshots for a confirmed order", async () => {
    mockApiGet.mockResolvedValue({
      data: {
        id: "cs_capture_1",
        checkout_mode: "payment",
        customer_status: "confirmed",
        currency: "CAD",
        payment_status: "paid",
        status: "complete",
        paid: true,
        amount_subtotal: 15800,
        amount_tax: 0,
        amount_total: 15800,
        line_items: [],
        product_order: {
          id: 41,
          payment_status: "paid",
          stripe_session_id: "cs_capture_1",
          stripe_currency: "CAD",
          stripe_subtotal_cents: 15800,
          stripe_tax_cents: 0,
          stripe_total_cents: 15800,
          total_amount: 158,
          items: [
            {
              id: 71,
              product_id: 11,
              name: "Carry Bag",
              description: "Canvas carry bag",
              quantity: 2,
              unit_price: "79.00",
              total_price: "158.00",
              variant_label_snapshot: "Black / Mini",
              variant_sku_snapshot: "BAG-BLACK-MINI",
              variant_options_snapshot: [
                { option_name: "Colour", value: "Black" },
                { option_name: "Size", value: "Mini" },
              ],
            },
          ],
        },
      },
    });

    render(<BookingConfirmation slugOverride="tenant" />);

    expect(await screen.findByText("Products")).toBeInTheDocument();
    expect(await screen.findByText(/carry bag x2/i)).toBeInTheDocument();
    expect(screen.getByText(/black \/ mini/i)).toBeInTheDocument();
    expect(screen.getByText(/variant sku:\s*bag-black-mini/i)).toBeInTheDocument();
    expect(screen.getByText(/colour: black • size: mini/i)).toBeInTheDocument();
    expect(screen.getByText(/unit:\s*CA\$79\.00/i)).toBeInTheDocument();
    expect(screen.getByText(/products total\s*CA\$158\.00/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(mockClearCheckoutRequestKey).toHaveBeenCalledWith({ scope: "tenant" });
    });
  });
});


test("cached single confirmation uses provider-local time without local fields", async () => {
  sessionStorage.clear();
  sessionStorage.setItem("booking_confirmation", JSON.stringify({
    appointment: { id: 1, payment_status: "unpaid", service: {
      name: "Synthetic service", recruiter: {name: "Provider"}, date: "2027-01-30",
      start_time: "10:00", timezone: "America/Vancouver", base_price: 10,
    }},
  }));
  mockGetWebsiteShellByHost.mockResolvedValue({});
  mockGetWebsiteShell.mockResolvedValue({});
  mockApiGet.mockResolvedValue({data: {}});
  render(<BookingConfirmation slugOverride="tenant" />);
  expect(await screen.findByText("2027-01-30 - 10:00 (America/Vancouver)")).toBeInTheDocument();
});

test.each([
  ["2027-11-07T05:30:00Z", "UTC-04:00"],
  ["2027-11-07T06:30:00Z", "UTC-05:00"],
])("direct cached confirmation distinguishes repeated starts %s", async (startUtc, offset) => {
  sessionStorage.clear();
  sessionStorage.setItem("booking_confirmation", JSON.stringify({
    appointment_id: 3, payment_status: "unpaid",
    service_line: { name: "Synthetic service", price: 10 }, provider_name: "Provider",
    date: "2027-11-07", start_time: "01:30", start_utc: startUtc,
    timezone: "America/Toronto",
  }));
  mockGetWebsiteShellByHost.mockResolvedValue({});
  mockGetWebsiteShell.mockResolvedValue({});
  mockApiGet.mockResolvedValue({data: {}});
  render(<BookingConfirmation slugOverride="tenant" />);
  expect(await screen.findByText(`2027-11-07 - 01:30 (${offset}) (America/Toronto)`)).toBeInTheDocument();
  expect(screen.getByText("Confirmation #3")).toBeInTheDocument();
});
