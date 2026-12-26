import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { CheckoutFormCore } from "./Checkout";

const mockStartHostedCheckout = jest.fn();
const mockReleasePendingCheckout = jest.fn();
const mockLoadCart = jest.fn();
const mockSaveCart = jest.fn();
const mockApiGet = jest.fn();
const mockApiPost = jest.fn();
const mockNavigate = jest.fn();
const mockBuildHostedCheckoutPayload = jest.fn((args) => ({ __payloadArgs: args }));
const mockGetOrCreateCheckoutRequestKey = jest.fn(() => "11111111-1111-4111-8111-111111111111");
const mockClearCheckoutRequestKey = jest.fn();
let mockLocationSearch = "";
let mockTenantHostMode = "custom";

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ search: mockLocationSearch }),
  useParams: () => ({ slug: "vandaorchidjewels" }),
}), { virtual: true });

jest.mock("../../utils/api", () => ({
  __esModule: true,
  API_BASE_URL: "https://api.example.test",
  api: {
    get: (...args) => mockApiGet(...args),
    post: (...args) => mockApiPost(...args),
  },
  default: {
    get: (...args) => mockApiGet(...args),
    post: (...args) => mockApiPost(...args),
  },
  publicSite: {
    getWebsiteShell: jest.fn(),
  },
}));

jest.mock("../../utils/hostedCheckout", () => ({
  buildHostedCheckoutPayload: (...args) => mockBuildHostedCheckoutPayload(...args),
  startHostedCheckout: (...args) => mockStartHostedCheckout(...args),
  releasePendingCheckout: (...args) => mockReleasePendingCheckout(...args),
  getOrCreateCheckoutRequestKey: (...args) => mockGetOrCreateCheckoutRequestKey(...args),
  clearCheckoutRequestKey: (...args) => mockClearCheckoutRequestKey(...args),
}));

jest.mock("../../utils/cart", () => ({
  CartTypes: {
    SERVICE: "service",
    PRODUCT: "product",
    PACKAGE: "package",
  },
  loadCart: (...args) => mockLoadCart(...args),
  saveCart: (...args) => mockSaveCart(...args),
  clearCart: jest.fn(),
  setCartTenantContext: jest.fn(),
}));

jest.mock("../../utils/tenant", () => ({
  getTenantHostMode: () => mockTenantHostMode,
}));

jest.mock("../../utils/timezone", () => ({
  getUserTimezone: () => "America/Toronto",
  formatTimezoneLabel: (value) => value,
}));

jest.mock("../../components/TimezoneSelect", () => () => null);
jest.mock("../../components/billing/PublicBookingUnavailableDialog", () => () => null);
jest.mock("../../components/website/SiteFrame", () => ({ children }) => <>{children}</>);

describe("CheckoutFormCore", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocationSearch = "";
    mockTenantHostMode = "custom";
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockLoadCart.mockReturnValue([
      {
        id: "107-2026-07-30-10:00",
        type: "service",
        service_id: 107,
        service_name: "Studio rental",
        price: 320,
        allow_packages: false,
        artist_name: "Vanda Orchid",
        artist_id: 16,
        date: "2026-07-30",
        start_time: "10:00",
        end_time: "16:00",
        addon_ids: [],
        addons: [],
        tip_mode: "percent",
        tip_value: 0,
        tip_amount: 0,
        quantity: 1,
        hold_started_at: new Date().toISOString(),
      },
    ]);
    mockApiGet.mockResolvedValue({ data: [] });
    mockApiPost.mockResolvedValue({ data: {} });
    mockStartHostedCheckout.mockImplementation(() => new Promise(() => {}));
    mockReleasePendingCheckout.mockResolvedValue({});
    mockBuildHostedCheckoutPayload.mockImplementation((args) => ({ __payloadArgs: args }));
    mockGetOrCreateCheckoutRequestKey.mockReturnValue("11111111-1111-4111-8111-111111111111");
  });

  test("returning to Checkout for the same appointment retains its hold and checkout selections", async () => {
    const slot = { date: "2027-11-07", start_time: "01:30", end_time: "02:30",
      start_utc: "2027-11-07T08:30:00Z", end_utc: "2027-11-07T10:30:00Z",
      timezone: "America/Vancouver", availability_id: 42, addons: [], addon_ids: [] };
    const original = { ...mockLoadCart()[0], ...slot, service_id: 107, artist_id: 16,
      hold_started_at: "2027-01-30T12:00:00Z", addon_ids: [88],
      addons: [{ id: 88, name: "Fixture add-on", base_price: 15 }],
      couponApplied: true, coupon: { code: "FIXTURE" }, tip_mode: "amount", tip_value: 5, tip_amount: 5 };
    const otherOccurrence = { ...original, id: "later-occurrence", start_utc: "2027-11-07T09:30:00Z", availability_id: 43 };
    mockLoadCart.mockReturnValue([original, otherOccurrence]);
    render(<CheckoutFormCore companySlug="fixture" paymentsEnabled={false} tipEnabled={false}
      service={{ id: 107, name: "Fixture service", base_price: 320 }} artist={{ id: 16 }} slot={slot} />);
    await waitFor(() => expect(mockSaveCart).toHaveBeenCalledWith([
      otherOccurrence,
      expect.objectContaining({ start_utc: slot.start_utc, hold_started_at: original.hold_started_at,
        addon_ids: [88], addons: original.addons, couponApplied: true, coupon: original.coupon,
        tip_mode: "amount", tip_value: 5, tip_amount: 5 }),
    ]));
  });

  test.each([false, true])("books a configured free service through offline checkout (batch=%s)", async (batch) => {
    const slot = { ...mockLoadCart()[0], price: 0, date: "2027-01-30",
      start_utc: "2027-01-30T18:00:00Z", end_utc: "2027-01-30T19:00:00Z",
      start_time: "10:00", end_time: "11:00", timezone: "America/Vancouver", availability_id: 42,
      addons: [{ id: 88, name: "Free extra", base_price: 0 }], addon_ids: [88] };
    mockLoadCart.mockReturnValue(batch ? [slot, { ...slot, id: "second-slot", availability_id: 43,
      start_time: "11:00", end_time: "12:00", start_utc: slot.end_utc,
      end_utc: "2027-01-30T20:00:00Z" }] : [slot]);
    mockApiPost.mockResolvedValue({ data: { success: true, appointment_id: 1, appointment_ids: [1, 2] } });
    render(<CheckoutFormCore companySlug="fixture" paymentsEnabled={false}
      tipEnabled={false} displayCurrency="CAD" policy={{ mode: "off" }} />);
    fireEvent.change(await screen.findByLabelText(/your name/i), { target: { value: "Fixture Client" } });
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "fixture@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: batch ? "Book appointments" : "Book appointment" }));
    const path = `/public/fixture/${batch ? "book-batch" : "book"}`;
    await waitFor(() => expect(mockApiPost).toHaveBeenCalledWith(path, expect.any(Object), expect.any(Object)));
    const payload = mockApiPost.mock.calls.find(([url]) => url === path)[1];
    const lines = batch ? payload.items : [payload];
    const expectedLines = [expect.objectContaining({ start_utc: slot.start_utc,
      availability_id: 42, addon_ids: [88] })];
    if (batch) expectedLines.push(expect.objectContaining({ start_utc: slot.end_utc, availability_id: 43 }));
    expect(lines).toEqual(expectedLines);
    expect(payload).not.toHaveProperty("allow_unpaid");
    expect(payload).not.toHaveProperty("payment_intent_id");
    expect(payload).not.toHaveProperty("setup_intent_id");
    expect(mockStartHostedCheckout).not.toHaveBeenCalled();
  });

  test.each(["pay", "deposit"])("an explicit zero provider price uses direct confirmation with %s", async (mode) => {
    mockLoadCart.mockReturnValue([{ ...mockLoadCart()[0], price: 0, provider_price_selected: true }]);
    mockApiPost.mockResolvedValue({ data: { success: true, appointment_id: 1 } });
    render(<CheckoutFormCore companySlug="fixture" paymentsEnabled
      tipEnabled={false} displayCurrency="CAD" policy={{ mode }} />);
    fireEvent.change(await screen.findByLabelText(/your name/i), { target: { value: "Fixture Client" } });
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "fixture@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Book appointment" }));
    await waitFor(() => expect(mockApiPost.mock.calls.some(([url]) => url.endsWith("/book"))).toBe(true));
    const [, payload] = mockApiPost.mock.calls.find(([url]) => url.endsWith("/book"));
    expect(payload.line_price).toBe(0);
    expect(payload).not.toHaveProperty("allow_unpaid");
    expect(mockStartHostedCheckout).not.toHaveBeenCalled();
  });

  test.each(["pay", "deposit", "capture"])("a free service does not switch %s policy into offline booking", async (mode) => {
    mockLoadCart.mockReturnValue([{ ...mockLoadCart()[0], price: 0 }]);
    render(<CheckoutFormCore companySlug="fixture" paymentsEnabled={mode !== "capture"}
      cardOnFileEnabled={mode === "capture"} tipEnabled={false} displayCurrency="CAD" policy={{ mode }} />);
    fireEvent.change(await screen.findByLabelText(/your name/i), { target: { value: "Fixture Client" } });
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "fixture@example.test" } });
    expect(screen.queryByRole("button", { name: "Book appointment" })).not.toBeInTheDocument();
    if (mode === "capture") fireEvent.click(screen.getByRole("checkbox", { name: /I agree that/i }));
    fireEvent.click(screen.getByRole("button", { name: { pay: "Pay & Book", deposit: "Pay Deposit & Book", capture: "Save Card & Book" }[mode] }));
    expect(await screen.findByText(/No payment is due/)).toBeInTheDocument();
    expect(mockStartHostedCheckout).not.toHaveBeenCalled();
    expect(mockApiPost.mock.calls.some(([url]) => /\/book(?:-batch)?$/.test(url))).toBe(false);
  });

  test.each([null, -1])("an invalid price (%s) does not enter the free service path", async (price) => {
    mockLoadCart.mockReturnValue([{ ...mockLoadCart()[0], price }]);
    render(<CheckoutFormCore companySlug="fixture" paymentsEnabled={false}
      tipEnabled={false} displayCurrency="CAD" policy={{ mode: "off" }} />);
    fireEvent.change(await screen.findByLabelText(/your name/i), { target: { value: "Fixture Client" } });
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "fixture@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Book appointment" }));
    expect(await screen.findByText("Cart total must be greater than zero.")).toBeInTheDocument();
    expect(mockApiPost.mock.calls.some(([url]) => /\/book(?:-batch)?$/.test(url))).toBe(false);
  });

  test("removing the final service while checkout is loading clears the flow and releases the hold", async () => {
    const onRequestAddService = jest.fn();

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
        onRequestAddService={onRequestAddService}
      />
    );

    await screen.findByText(/studio rental/i);

    fireEvent.change(screen.getByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });

    fireEvent.click(screen.getByRole("button", { name: /pay & book/i }));

    await screen.findByRole("progressbar");

    fireEvent.click(screen.getAllByRole("button")[0]);

    await waitFor(() => expect(onRequestAddService).toHaveBeenCalledTimes(1));
    expect(mockReleasePendingCheckout).toHaveBeenCalledWith({ slug: "vandaorchidjewels", reason: "selection_removed" });
    expect(mockSaveCart).toHaveBeenCalledWith([]);
  });

  test("add another service returns to the public services index instead of the legacy website page", async () => {
    const onRequestAddService = jest.fn();

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
        holdMinutes={null}
        onRequestAddService={onRequestAddService}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /add another service/i }));

    expect(onRequestAddService).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith("/services");
    expect(mockNavigate).not.toHaveBeenCalledWith(
      expect.objectContaining({ search: expect.stringContaining("services-classic") })
    );
  });

  test("add another service honors the outer custom-domain services destination", async () => {
    mockTenantHostMode = "platform";
    mockLocationSearch = "?services_return_to=%2Fservices";

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
        holdMinutes={null}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /add another service/i }));

    expect(mockNavigate).toHaveBeenCalledWith("/services");
    expect(mockNavigate).not.toHaveBeenCalledWith("/vandaorchidjewels/services");
  });

  test("add another service preserves the outer platform-slug services destination", async () => {
    mockTenantHostMode = "platform";
    mockLocationSearch = "?services_return_to=%2Fsite%2Fvandaorchidjewels%2Fservices";

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
        holdMinutes={null}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /add another service/i }));

    expect(mockNavigate).toHaveBeenCalledWith("/site/vandaorchidjewels/services");
    expect(mockNavigate).not.toHaveBeenCalledWith("/vandaorchidjewels/services");
  });

  test("add-ons stay inside checkout and do not navigate away", async () => {
    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
        holdMinutes={null}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /add-on\(s\)/i }));

    expect(await screen.findByRole("heading", { name: /add-ons for studio rental/i })).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test("uses a compact summary when a service has no price adjustments", async () => {
    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
        holdMinutes={null}
      />
    );

    expect(await screen.findByText(/studio rental/i)).toBeInTheDocument();
    expect(screen.getByTestId("checkout-item-price-107-2026-07-30-10:00")).toHaveTextContent("320.00");
    expect(screen.getByTestId("checkout-order-total")).toHaveTextContent("320.00");
    expect(screen.queryByText("Subtotal", { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText("Item total", { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/coupon code/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("Amount due", { exact: true }).length).toBeGreaterThan(0);
    expect(screen.getByText("Payment handled separately", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/No online payment is required\. The business will collect payment separately\./i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /book appointment/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /have a coupon code/i }));
    expect(screen.getByLabelText(/coupon code/i)).toBeInTheDocument();
  });

  test("shows the full existing calculation breakdown only when adjustments change a service", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "107-adjusted",
        type: "service",
        service_id: 107,
        service_name: "Studio rental",
        price: 320,
        allow_packages: false,
        artist_name: "Vanda Orchid",
        artist_id: 16,
        date: "2026-07-30",
        start_time: "10:00",
        end_time: "16:00",
        addon_ids: [9],
        addons: [{ id: 9, name: "Extended cleanup", base_price: 20 }],
        couponApplied: true,
        coupon: { code: "SAVE10", discount_percent: 10 },
        tip_mode: "amount",
        tip_value: 0,
        tip_amount: 5,
        quantity: 1,
        hold_started_at: new Date().toISOString(),
      },
    ]);

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    expect(await screen.findByText("Service price", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Extended cleanup", { exact: true })).toBeInTheDocument();
    expect(screen.getByTestId("checkout-item-total-107-adjusted")).toHaveTextContent("311.00");
    expect(screen.getByText("Subtotal", { exact: true })).toBeInTheDocument();
    expect(screen.getByTestId("checkout-order-total")).toHaveTextContent("311.00");
    expect(screen.getByText("Coupon: SAVE10", { exact: true })).toBeInTheDocument();
  });

  test("client sign up uses the compact account form without leaving checkout", async () => {
    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
        holdMinutes={null}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /don't have an account\? sign up/i }));

    expect(await screen.findByRole("heading", { name: /create your client account/i })).toBeInTheDocument();
    const signUpDialog = screen.getByRole("dialog");
    expect(within(signUpDialog).getByLabelText(/first name/i)).toHaveAttribute("autocomplete", "given-name");
    expect(within(signUpDialog).getByLabelText(/last name/i)).toHaveAttribute("autocomplete", "family-name");
    expect(within(signUpDialog).getByLabelText(/email/i)).toHaveAttribute("autocomplete", "email");
    expect(within(signUpDialog).getByLabelText(/phone/i)).toHaveAttribute("autocomplete", "tel");
    expect(within(signUpDialog).getByRole("button", { name: /create account/i })).toBeInTheDocument();
    expect(within(signUpDialog).getByRole("button", { name: /close sign up/i })).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test("normalizes shipping country to backend domestic destinations", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 85,
        quantity: 1,
      },
    ]);
    window.localStorage.setItem(
      "checkout_product_delivery_prefill",
      JSON.stringify({
        delivery_method: "shipping",
        shipping: {
          name: "Yousef Jalali",
          phone: "+12025550123",
          address1: "123 Main St",
          city: "New York",
          region: "NY",
          postal_code: "10001",
          country: "US",
        },
      })
    );
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("/public/vandaorchidjewels/delivery-methods")) {
        return Promise.resolve({
          data: {
            allowed_methods: ["pickup", "shipping"],
            allowed_destination_countries: ["CA"],
            address_verification_enabled: false,
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    mockApiPost.mockResolvedValue({
      data: {
        available: true,
        fallback_manual: false,
        rates: [{ rate_id: "rate_1", amount: 12.5, currency: "CAD", carrier: "Carrier", service: "Ground" }],
        default_rate_id: "rate_1",
      },
    });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });
    await waitFor(() => {
      const comboValues = screen
        .getAllByRole("combobox")
        .map((node) => (node instanceof HTMLInputElement ? node.value : node.textContent || ""));
      expect(comboValues).toContain("Canada");
    });
  });

  test("product checkout passes selected rate id and quote token to hosted checkout payload", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 85,
        quantity: 1,
      },
    ]);
    window.localStorage.setItem(
      "checkout_product_delivery_prefill",
      JSON.stringify({
        delivery_method: "shipping",
        shipping: {
          name: "Yousef Jalali",
          phone: "+12025550123",
          address1: "123 Main St",
          city: "Toronto",
          region: "ON",
          postal_code: "M5H 2N2",
          country: "CA",
        },
      })
    );
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("/public/vandaorchidjewels/delivery-methods")) {
        return Promise.resolve({
          data: {
            allowed_methods: ["pickup", "shipping"],
            allowed_destination_countries: ["CA"],
            address_verification_enabled: false,
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    mockApiPost.mockImplementation((url) => {
      if (String(url).includes("/shipping/rates")) {
        return Promise.resolve({
          data: {
            available: true,
            fallback_manual: false,
            rates: [{ rate_id: "rate_1", amount: 12.5, amount_cents: 1250, currency: "CAD", carrier: "Carrier", service: "Ground" }],
            default_rate_id: "rate_1",
            shipping_rate_quote_token: "quote-token-1",
            quote_expires_at: "2099-07-26T14:30:00Z",
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
    mockStartHostedCheckout.mockResolvedValue({ sessionId: "cs_test" });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });
    await waitFor(() => expect(mockApiPost).toHaveBeenCalledWith(
      expect.stringContaining("/shipping/rates"),
      expect.any(Object)
    ));
    expect(await screen.findByTestId("checkout-shipping-total")).toHaveTextContent("CA$12.50");

    const payButton = await screen.findByRole("button", { name: /pay/i });
    fireEvent.click(payButton);

    await waitFor(() => expect(mockStartHostedCheckout).toHaveBeenCalled());
    const [{ payload }] = mockStartHostedCheckout.mock.calls.slice(-1)[0];
    expect(payload.__payloadArgs.shippingRateQuoteToken).toBe("quote-token-1");
    expect(payload.__payloadArgs.selectedRateId).toBe("rate_1");
  });

  test("manual shipping uses the server estimate, shows threshold progress, and submits its token", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 80,
        quantity: 1,
        is_digital: false,
      },
    ]);
    window.localStorage.setItem(
      "checkout_product_delivery_prefill",
      JSON.stringify({
        delivery_method: "shipping",
        shipping: {
          name: "Yousef Jalali",
          phone: "+12025550123",
          address1: "123 Main St",
          city: "Toronto",
          region: "ON",
          postal_code: "M5H 2N2",
          country: "CA",
        },
      })
    );
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("/delivery-methods")) {
        return Promise.resolve({
          data: {
            automation_mode: "manual",
            allowed_methods: ["pickup", "shipping"],
            allowed_destination_countries: ["CA"],
            address_verification_enabled: false,
            manual_shipping_pricing: {
              enabled: true,
              currency: "CAD",
              flat_rate_cents: 1500,
              free_threshold_cents: 10000,
            },
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    mockApiPost.mockImplementation((url) => {
      if (String(url).includes("/shipping/manual-estimate")) {
        return Promise.resolve({
          data: {
            eligible: true,
            reason: "flat_charge",
            eligible_subtotal_cents: 8000,
            shipping_amount_cents: 1500,
            remaining_for_free_shipping_cents: 2000,
            currency: "CAD",
            estimate_token: "manual-estimate-token",
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
    mockStartHostedCheckout.mockResolvedValue({ sessionId: "cs_test" });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });
    await waitFor(() => expect(mockApiPost).toHaveBeenCalledWith(
      expect.stringContaining("/shipping/manual-estimate"),
      expect.any(Object)
    ));
    expect(await screen.findByText(/add ca\$20\.00 more/i)).toBeInTheDocument();
    expect(screen.getByTestId("checkout-order-total")).toHaveTextContent("CA$95.00");

    fireEvent.click(screen.getByRole("button", { name: /pay now/i }));
    await waitFor(() => expect(mockStartHostedCheckout).toHaveBeenCalled());
    const [{ payload }] = mockStartHostedCheckout.mock.calls.slice(-1)[0];
    expect(payload.__payloadArgs.manualShippingEstimateToken).toBe("manual-estimate-token");
    expect(payload.__payloadArgs.shippingRateQuoteToken).toBeUndefined();
    expect(payload.__payloadArgs.checkoutRequestKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });

  test("adding a repeated wall-time occurrence preserves the other cart line", async () => {
    const first = {
      id: "107-2027-11-07-01:15", type: "service", service_id: 107,
      service_name: "Synthetic service", price: 50, artist_id: 16,
      date: "2027-11-07", start_time: "01:15", end_time: "01:45",
      start_utc: "2027-11-07T05:15:00Z", end_utc: "2027-11-07T05:45:00Z",
      timezone: "America/Toronto", availability_id: 1, quantity: 1,
      addon_ids: [], addons: [], hold_started_at: new Date().toISOString(),
    };
    mockLoadCart.mockReturnValue([first]);
    render(
      <CheckoutFormCore companySlug="test-studio" paymentsEnabled
        tipEnabled={false} displayCurrency="CAD" policy={{ mode: "pay" }}
        service={{ id: 107, name: "Synthetic service", base_price: 50 }}
        artist={{ id: 16, full_name: "Provider" }}
        slot={{ ...first, start_utc: "2027-11-07T06:15:00Z",
          end_utc: "2027-11-07T06:45:00Z", availability_id: 2 }} />
    );
    await waitFor(() => expect(mockSaveCart.mock.calls.at(-1)?.[0]).toHaveLength(2));
    const saved = mockSaveCart.mock.calls.at(-1)[0];
    expect(saved.map((line) => line.start_utc)).toEqual([
      first.start_utc, "2027-11-07T06:15:00Z",
    ]);
    expect(new Set(saved.map((line) => line.id)).size).toBe(2);
    expect(screen.getByText(/01:15 \(UTC-04:00\).*America\/Toronto/)).toBeInTheDocument();
    expect(screen.getByText(/01:15 \(UTC-05:00\).*America\/Toronto/)).toBeInTheDocument();
  });

  test("service hosted checkout preserves the selected availability row in cart payload", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "107-2026-07-30-10:00",
        type: "service",
        service_id: 107,
        service_name: "Studio rental",
        price: 320,
        allow_packages: false,
        artist_name: "Vanda Orchid",
        artist_id: 16,
        date: "2026-07-30",
        start_time: "10:00",
        end_time: "16:00",
        start_utc: "2026-07-30T14:00:00Z",
        end_utc: "2026-07-30T20:00:00Z",
        availability_id: 991,
        timezone: "America/Toronto",
        addon_ids: [],
        addons: [],
        tip_mode: "percent",
        tip_value: 0,
        tip_amount: 0,
        quantity: 1,
        hold_started_at: new Date().toISOString(),
      },
    ]);
    mockStartHostedCheckout.mockResolvedValue({ sessionId: "cs_test" });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });

    fireEvent.click(screen.getByRole("button", { name: /pay & book/i }));

    await waitFor(() => expect(mockStartHostedCheckout).toHaveBeenCalled());
    const [{ payload }] = mockStartHostedCheckout.mock.calls.slice(-1)[0];
    expect(payload.__payloadArgs.cartItems).toEqual([
      expect.objectContaining({
        service_id: 107,
        start_utc: "2026-07-30T14:00:00Z",
        end_utc: "2026-07-30T20:00:00Z",
        availability_id: 991,
        timezone: "America/Toronto",
      }),
    ]);
  });

  test("payment capacity conflict presents the server message without clearing other appointments", async () => {
    const first = { id: "capacity-first", type: "service", service_id: 107, service_name: "First appointment",
      price: 50, artist_id: 16, date: "2027-01-30", start_time: "10:00", start_utc: "2027-01-30T15:00:00Z",
      end_utc: "2027-01-30T16:00:00Z", availability_id: 1, timezone: "America/Toronto", quantity: 1,
      hold_started_at: new Date().toISOString() };
    const second = { ...first, id: "capacity-second", service_id: 108, service_name: "Second appointment",
      start_time: "12:00", start_utc: "2027-01-30T17:00:00Z", end_utc: "2027-01-30T18:00:00Z", availability_id: 2 };
    mockLoadCart.mockReturnValue([first, second]);
    const message = "This time is temporarily unavailable. Another customer is completing their booking. Please choose another time or try again shortly.";
    mockStartHostedCheckout.mockRejectedValueOnce({ response: { status: 409, data: { error: "appointment_capacity_unavailable", message } } });
    render(<CheckoutFormCore companySlug="fixture" paymentsEnabled tipEnabled={false} cardOnFileEnabled={false}
      displayCurrency="CAD" policy={{ mode: "pay" }} holdMinutes={null} />);
    fireEvent.change(await screen.findByLabelText(/your name/i), { target: { value: "Synthetic Buyer" } });
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "buyer@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: /pay & book/i }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText("First appointment")).toBeInTheDocument();
    expect(screen.getByText("Second appointment")).toBeInTheDocument();
    expect(mockSaveCart).not.toHaveBeenCalledWith([]);
    expect(mockClearCheckoutRequestKey).not.toHaveBeenCalled();
  });

  test("renders card-on-file consent copy without crashing when capture mode is enabled", async () => {
    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        businessName="Vanda Orchid Jewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled
        displayCurrency="CAD"
        policy={{ mode: "capture", cancellation_policy: "24-hour cancellation policy." }}
        holdMinutes={3}
      />
    );

    expect(
      await screen.findByLabelText(/I agree that Vanda Orchid Jewels may securely save my card with Stripe/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/24-hour cancellation policy\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/Saving a card does not guarantee that a future charge will be approved\./i),
    ).toBeInTheDocument();
    expect(screen.getByText("Card required to reserve", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/No payment will be collected now\./i)).toBeInTheDocument();
  });

  test("explains secure Stripe payment for pay-during-checkout appointments", async () => {
    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        businessName="Vanda Orchid Jewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    expect(await screen.findByText("Secure online payment", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/continue to Stripe to pay and complete your booking/i)).toBeInTheDocument();
  });

  test("product-only carts ignore booking capture mode and continue with pay now", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 85,
        quantity: 1,
      },
    ]);

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        businessName="Vanda Orchid Jewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled
        productCheckout={{ enabled: true, mode: "pay", requires_payment_during_checkout: true }}
        displayCurrency="CAD"
        policy={{ booking_payment: { mode: "capture" }, mode: "capture" }}
        holdMinutes={3}
      />
    );

    expect(await screen.findByRole("button", { name: /pay now/i })).toBeInTheDocument();
    expect(screen.getByText("Secure online payment", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/Product orders must be paid online\./i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/may securely save my card with Stripe/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add another product/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add another service/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add-on\(s\)/i })).not.toBeInTheDocument();
  });

  test("digital product checkout omits delivery controls", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Website setup",
        price: 500,
        quantity: 1,
        is_digital: true,
      },
    ]);

    render(
      <CheckoutFormCore
        companySlug="web-design"
        businessName="Schedulaa Web Design"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        productCheckout={{ enabled: true, mode: "pay", requires_payment_during_checkout: true }}
        displayCurrency="USD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    expect(await screen.findByText(/website setup/i)).toBeInTheDocument();
    expect(screen.queryByText(/delivery details/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/delivery method/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/not currently available for delivery or pickup/i)).not.toBeInTheDocument();
  });

  test("preserves an unresolved checkout key but rotates it after verified expiry", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Digital guide",
        price: 25,
        quantity: 1,
        is_digital: true,
      },
    ]);
    mockStartHostedCheckout.mockRejectedValueOnce(new Error("Network connection lost"));

    render(
      <CheckoutFormCore
        companySlug="web-design"
        businessName="Schedulaa Web Design"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        productCheckout={{ enabled: true, mode: "pay", requires_payment_during_checkout: true }}
        displayCurrency="USD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Jamie Buyer" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "jamie@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: /pay now/i }));

    expect(await screen.findByText(/network connection lost/i)).toBeInTheDocument();
    expect(mockClearCheckoutRequestKey).not.toHaveBeenCalled();
    expect(mockBuildHostedCheckoutPayload.mock.calls.at(-1)[0].checkoutRequestKey).toBe(
      "11111111-1111-4111-8111-111111111111",
    );

    mockStartHostedCheckout.mockRejectedValueOnce({
      response: {
        data: {
          error: "checkout_session_expired",
          message: "The provider confirmed the old session expired.",
        },
      },
    });
    fireEvent.click(screen.getByRole("button", { name: /pay now/i }));

    expect(
      await screen.findByText(/previous checkout expired and was verified as unpaid/i),
    ).toBeInTheDocument();
    expect(mockClearCheckoutRequestKey).toHaveBeenCalledWith({ scope: "web-design" });
  });

  test("product-only carts block checkout when online product payments are disabled", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 85,
        quantity: 1,
      },
    ]);
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("/delivery-methods")) {
        return Promise.resolve({
          data: {
            delivery_enabled: true,
            methods: [{ code: "pickup", label: "Pickup", enabled: true }],
            effective_method_codes: ["pickup"],
            allowed_methods: ["pickup"],
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        businessName="Vanda Orchid Jewels"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        productCheckout={{ enabled: false, mode: "pay", requires_payment_during_checkout: true }}
        displayCurrency="CAD"
        policy={{ booking_payment: { mode: "off" }, mode: "off" }}
        holdMinutes={3}
      />
    );

    expect(
      await screen.findByText("Online product checkout is currently unavailable", { exact: true })
    ).toBeInTheDocument();
    expect(screen.getByText(/not accepting online product orders right now/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /continue shopping/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/your name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/your email/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /place order/i })).not.toBeInTheDocument();
  });

  test("shows cross-border customs notice and safe international unavailability message", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 85,
        quantity: 1,
      },
    ]);
    window.localStorage.setItem(
      "checkout_product_delivery_prefill",
      JSON.stringify({
        delivery_method: "shipping",
        shipping: {
          name: "Yousef Jalali",
          phone: "+12025550123",
          address1: "123 Main St",
          city: "Buffalo",
          region: "NY",
          postal_code: "14201",
          country: "US",
        },
      })
    );
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("/public/vandaorchidjewels/delivery-methods")) {
        return Promise.resolve({
          data: {
            allowed_methods: ["pickup", "shipping"],
            allowed_destination_countries: ["CA", "US"],
            origin_country: "CA",
            address_verification_enabled: false,
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    mockApiPost.mockImplementation((url) => {
      if (String(url).includes("/shipping/rates")) {
        return Promise.resolve({
          data: {
            available: false,
            fallback_manual: false,
            message: "International shipping is currently unavailable for one or more items in your cart. Please use a domestic delivery address or contact the business.",
            rates: [],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });

    expect(await screen.findByText(/international shipping may be subject to import duties/i)).toBeInTheDocument();
    expect(await screen.findByText(/international shipping is currently unavailable for one or more items in your cart/i)).toBeInTheDocument();
  });

  test("requires import-charge acknowledgement before starting cross-border checkout", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 85,
        quantity: 1,
        allow_international_shipping: true,
      },
    ]);
    window.localStorage.setItem(
      "checkout_product_delivery_prefill",
      JSON.stringify({
        delivery_method: "shipping",
        shipping: {
          name: "Yousef Jalali",
          phone: "+12025550123",
          address1: "123 Main St",
          city: "Buffalo",
          region: "NY",
          postal_code: "14201",
          country: "US",
        },
      })
    );
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("/public/vandaorchidjewels/delivery-methods")) {
        return Promise.resolve({
          data: {
            allowed_methods: ["pickup", "shipping"],
            allowed_destination_countries: ["CA", "US"],
            origin_country: "CA",
            address_verification_enabled: false,
            require_import_charges_acknowledgement: true,
            import_charges_notice_version: "2026-07-26-v1",
            import_charges_notice_snapshot: {
              version: "2026-07-26-v1",
              standard_notice:
                "The carrier or customs authority may collect import duties, taxes, brokerage charges, or other fees separately before or at delivery.",
            },
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    mockApiPost.mockImplementation((url) => {
      if (String(url).includes("/shipping/rates")) {
        return Promise.resolve({
          data: {
            available: true,
            fallback_manual: false,
            rates: [
              {
                rate_id: "rate_1",
                amount: 12.5,
                amount_cents: 1250,
                currency: "CAD",
                carrier: "Carrier",
                service: "Ground",
                quote_public_id: "quote-public-1",
                customs_snapshot_hash: "customs-hash-1",
              },
            ],
            default_rate_id: "rate_1",
            shipping_rate_quote_token: "quote-token-1",
            quote_public_id: "quote-public-1",
            quote_expires_at: "2099-07-26T14:30:00Z",
            duties_included: false,
            import_charges_notice_version: "2026-07-26-v1",
            import_charges_notice_snapshot: {
              version: "2026-07-26-v1",
              standard_notice:
                "The carrier or customs authority may collect import duties, taxes, brokerage charges, or other fees separately before or at delivery.",
            },
            require_import_charges_acknowledgement: true,
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
    mockStartHostedCheckout.mockResolvedValue({ sessionId: "cs_test" });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });

    expect(await screen.findByText(/import duties and taxes: not included/i)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /pay now/i }));
    expect(await screen.findByText(/please acknowledge that import charges may be collected separately/i)).toBeInTheDocument();
    expect(mockStartHostedCheckout).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText(/i understand that import duties, taxes, brokerage charges, or carrier fees may be collected separately/i));
    fireEvent.click(await screen.findByRole("button", { name: /pay now/i }));

    await waitFor(() => expect(mockStartHostedCheckout).toHaveBeenCalled());
    const [{ payload }] = mockStartHostedCheckout.mock.calls.slice(-1)[0];
    expect(payload.__payloadArgs.importChargesAcknowledged).toBe(true);
    expect(payload.__payloadArgs.importChargesAcknowledgementQuotePublicId).toBe("quote-public-1");
    expect(payload.__payloadArgs.importChargesAcknowledgementCustomsHash).toBe("customs-hash-1");
  });

  test("best-effort international verification waits for customer confirmation before requesting rates", async () => {
    mockLoadCart.mockReturnValue([
      {
        id: "product-1",
        type: "product",
        product_id: 1,
        name: "Pendant",
        price: 85,
        quantity: 1,
        allow_international_shipping: true,
      },
    ]);
    window.localStorage.setItem(
      "checkout_product_delivery_prefill",
      JSON.stringify({
        delivery_method: "shipping",
        shipping: {
          name: "Yousef Jalali",
          phone: "+447700900123",
          address1: "10 Downing Street",
          address2: "Suite 5",
          city: "London",
          region: "",
          postal_code: "SW1A 2AA",
          country: "GB",
        },
      })
    );
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("/public/vandaorchidjewels/delivery-methods")) {
        return Promise.resolve({
          data: {
            allowed_methods: ["pickup", "shipping"],
            allowed_destination_countries: ["CA", "GB"],
            allowed_destination_country_options: [
              { code: "CA", label: "Canada" },
              { code: "GB", label: "United Kingdom" },
            ],
            country_catalog: [
              { code: "CA", label: "Canada" },
              { code: "GB", label: "United Kingdom" },
            ],
            origin_country: "CA",
            address_verification_enabled: false,
            international_address_verification_mode: "best_effort",
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
    mockApiPost.mockImplementation((url) => {
      if (String(url).includes("/shipping/verify-address")) {
        return Promise.resolve({
          data: {
            status: "customer_confirmation_required",
            verification_token: "verify-gb-1",
            accepted_address: {
              address1: "10 Downing Street",
              address2: "Suite 5",
              city: "London",
              region: "",
              postal_code: "SW1A 2AA",
              country: "GB",
            },
            verification_level: "format_validated_only",
            messages: [
              "We could not automatically verify this international address. Please check it carefully before continuing.",
            ],
          },
        });
      }
      if (String(url).includes("/shipping/accept-address")) {
        return Promise.resolve({
          data: {
            status: "customer_confirmed_unverified",
            verification_token: "verify-gb-2",
            accepted_address: {
              address1: "10 Downing Street",
              address2: "Suite 5",
              city: "London",
              region: "",
              postal_code: "SW1A 2AA",
              country: "GB",
            },
            verification_level: "customer_confirmed_unverified",
            messages: [],
          },
        });
      }
      if (String(url).includes("/shipping/rates")) {
        return Promise.resolve({
          data: {
            available: true,
            fallback_manual: false,
            rates: [{ rate_id: "rate_gb_1", amount: 24, amount_cents: 2400, currency: "CAD", carrier: "Carrier", service: "Worldwide" }],
            default_rate_id: "rate_gb_1",
            shipping_rate_quote_token: "quote-gb-1",
            quote_expires_at: "2099-07-27T14:30:00Z",
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <CheckoutFormCore
        companySlug="vandaorchidjewels"
        paymentsEnabled
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "pay" }}
        holdMinutes={null}
      />
    );

    fireEvent.change(await screen.findByLabelText(/your name/i), {
      target: { value: "Yousef Jalali" },
    });
    fireEvent.change(screen.getByLabelText(/your email/i), {
      target: { value: "yousef@example.com" },
    });

    fireEvent.click(await screen.findByRole("button", { name: /verify address & view shipping options/i }));
    expect(await screen.findByText(/please check it carefully before continuing/i)).toBeInTheDocument();
    expect(mockApiPost).not.toHaveBeenCalledWith(expect.stringContaining("/shipping/rates"), expect.any(Object));

    fireEvent.click(screen.getByLabelText(/i confirm that this international delivery address is complete and correct/i));
    fireEvent.click(screen.getByRole("button", { name: /confirm address & view shipping options/i }));

    await waitFor(() =>
      expect(mockApiPost).toHaveBeenCalledWith(
        expect.stringContaining("/shipping/rates"),
        expect.any(Object)
      )
    );
    expect(await screen.findByTestId("checkout-shipping-total")).toHaveTextContent("CA$24.00");
  });

  const unsignedJwt = (payload) => {
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    return `${encode({ alg: "none", typ: "JWT" })}.${encode(payload)}.sig`;
  };

  test("does not prefill checkout from a manager or employee token", async () => {
    window.localStorage.setItem("role", "manager");
    window.localStorage.setItem("token", unsignedJwt({ role: "manager", sub: "manager@example.com" }));

    render(
      <CheckoutFormCore
        companySlug="beauty-salon"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
      />
    );

    expect(await screen.findByLabelText(/your name/i)).toHaveValue("");
    expect(screen.getByLabelText(/your email/i)).toHaveValue("");
    expect(mockApiGet.mock.calls.some((call) => String(call[0]).includes("/me"))).toBe(false);
    expect(window.localStorage.getItem("role")).toBe("manager");
  });

  test("does not call /me or prefill after a shared client logout", async () => {
    const token = unsignedJwt({ role: "client", identity: "client:9" });
    window.localStorage.setItem("schedulaa:client-logout:beauty-salon", "1710000000000");
    window.localStorage.setItem("role", "client");
    window.localStorage.setItem("token", token);
    window.localStorage.setItem("clientToken", token);

    render(
      <CheckoutFormCore
        companySlug="beauty-salon"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
      />
    );

    expect(await screen.findByLabelText(/your name/i)).toHaveValue("");
    expect(screen.getByLabelText(/your email/i)).toHaveValue("");
    expect(mockApiGet.mock.calls.some((call) => String(call[0]).includes("/me"))).toBe(false);
    expect(window.localStorage.getItem("token")).toBeNull();
    expect(window.localStorage.getItem("clientToken")).toBeNull();
  });

  test("never stores a handoff code in the custom-domain session", async () => {
    const code = "handoffcodehandoffcodehandoffcode1234";
    window.localStorage.setItem("role", "client");
    window.localStorage.setItem("token", unsignedJwt({ role: "client", identity: "client:9" }));
    mockApiGet.mockImplementation((url) => {
      if (url === "/me") {
        return Promise.resolve({
          data: { id: 9, email: "ada@example.com", full_name: "Ada Client" },
        });
      }
      return Promise.resolve({ data: [] });
    });
    mockApiPost.mockResolvedValue({ data: { handoff_code: code } });

    render(
      <CheckoutFormCore
        companySlug="beauty-salon"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
      />
    );

    expect(await screen.findByDisplayValue("Ada Client")).toBeInTheDocument();
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledWith("/me", expect.anything()));
    expect(window.sessionStorage.getItem("schedulaa:client-handoff:beauty-salon")).toBeNull();
    expect(window.localStorage.getItem("schedulaa:client-session:beauty-salon")).not.toBe(code);
    expect(JSON.stringify(window.localStorage)).not.toContain(code);
    expect(JSON.stringify(mockApiPost.mock.calls)).not.toContain("ada@example.com");
  });

  test("prefills checkout only for a verified client of the current tenant", async () => {
    window.localStorage.setItem("role", "client");
    window.localStorage.setItem("token", unsignedJwt({ role: "client", identity: "client:9" }));
    mockApiGet.mockImplementation((url) => {
      if (url === "/me") {
        return Promise.resolve({
          data: { id: 9, email: "ada@example.com", full_name: "Ada Client", first_name: "Ada", last_name: "Client" },
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <CheckoutFormCore
        companySlug="beauty-salon"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
      />
    );

    expect(await screen.findByDisplayValue("Ada Client")).toBeInTheDocument();
    expect(screen.getByDisplayValue("ada@example.com")).toBeInTheDocument();
    expect(screen.queryByLabelText(/your name/i)).not.toBeInTheDocument();
    expect(mockApiGet).toHaveBeenCalledWith("/me", expect.objectContaining({
      params: { slug: "beauty-salon" },
      noCompanyHeader: true,
    }));
  });

  test("publishes a tenant-scoped client session after checkout login", async () => {
    const previousParent = Object.getOwnPropertyDescriptor(window, "parent");
    const previousReferrer = Object.getOwnPropertyDescriptor(document, "referrer");
    const parent = { postMessage: jest.fn() };
    Object.defineProperty(window, "parent", { configurable: true, value: parent });
    Object.defineProperty(document, "referrer", {
      configurable: true,
      value: "https://www.lumiereprivatesalon.com/basket",
    });
    let releaseMembership;
    const membership = new Promise((resolve) => {
      releaseMembership = () => resolve({
        data: { id: 9, email: "ada@example.com", full_name: "Ada Client" },
      });
    });
    mockApiPost.mockResolvedValue({ data: { access_token: "checkout-client-token" } });
    mockApiGet.mockImplementation((url) => {
      if (url === "/me") return membership;
      return Promise.resolve({ data: [] });
    });

    render(
      <CheckoutFormCore
        companySlug="beauty-salon"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /already have an account\? log in/i }));
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => expect(mockApiGet).toHaveBeenCalledWith("/me", expect.objectContaining({
      params: { slug: "beauty-salon" },
      noCompanyHeader: true,
    })));
    expect(parent.postMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ signedIn: true }),
      expect.anything(),
    );
    expect(window.localStorage.getItem("token")).not.toBe("checkout-client-token");
    releaseMembership();

    await waitFor(() => expect(parent.postMessage).toHaveBeenCalledWith({
      type: "schedulaa:client-session",
      signedIn: true,
      reason: "authenticated",
      tenantSlug: "beauty-salon",
    }, "https://www.lumiereprivatesalon.com"));
    expect(window.localStorage.getItem("token")).toBe("checkout-client-token");
    expect(window.localStorage.getItem("clientToken")).toBe("checkout-client-token");
    expect(window.localStorage.getItem("role")).toBe("client");
    expect(window.localStorage.getItem("site")).toBe("beauty-salon");
    expect(JSON.stringify(parent.postMessage.mock.calls)).not.toContain("checkout-client-token");
    expect(await screen.findByDisplayValue("Ada Client")).toBeInTheDocument();

    if (previousParent) Object.defineProperty(window, "parent", previousParent);
    if (previousReferrer) Object.defineProperty(document, "referrer", previousReferrer);
  });

  test("does not publish a signed-in checkout session when tenant verification fails", async () => {
    const previousParent = Object.getOwnPropertyDescriptor(window, "parent");
    const previousReferrer = Object.getOwnPropertyDescriptor(document, "referrer");
    const parent = { postMessage: jest.fn() };
    Object.defineProperty(window, "parent", { configurable: true, value: parent });
    Object.defineProperty(document, "referrer", {
      configurable: true,
      value: "https://www.lumiereprivatesalon.com/basket",
    });
    window.localStorage.setItem("token", "other-tenant-token");
    window.localStorage.setItem("clientToken", "other-tenant-token");
    window.localStorage.setItem("role", "client");
    window.localStorage.setItem("site", "other-salon");
    mockApiPost.mockResolvedValue({ data: { access_token: "rejected-client-token" } });
    mockApiGet.mockImplementation((url) => {
      if (url === "/me") {
        return Promise.reject({ response: { status: 404, data: { error: "Client not found" } } });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <CheckoutFormCore
        companySlug="beauty-salon"
        paymentsEnabled={false}
        tipEnabled={false}
        cardOnFileEnabled={false}
        displayCurrency="CAD"
        policy={{ mode: "off" }}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /already have an account\? log in/i }));
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText(/we could not confirm this account for this business/i)).toBeInTheDocument();
    expect(screen.queryByText(/client not found/i)).not.toBeInTheDocument();
    expect(parent.postMessage).toHaveBeenCalledWith({
      type: "schedulaa:client-session",
      signedIn: false,
      reason: "wrong-tenant",
      tenantSlug: "beauty-salon",
    }, "https://www.lumiereprivatesalon.com");
    expect(parent.postMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ signedIn: true }),
      expect.anything(),
    );
    expect(screen.getByLabelText(/your name/i)).toHaveValue("");
    expect(window.localStorage.getItem("token")).toBe("other-tenant-token");
    expect(window.localStorage.getItem("clientToken")).toBe("other-tenant-token");
    expect(window.localStorage.getItem("role")).toBe("client");
    expect(window.localStorage.getItem("site")).toBe("other-salon");

    if (previousParent) Object.defineProperty(window, "parent", previousParent);
    if (previousReferrer) Object.defineProperty(document, "referrer", previousReferrer);
  });
});

describe("authenticated package redemption recovery", () => {
  const selected = {
    id: "synthetic-package-slot", type: "service", service_id: 107,
    service_name: "Studio rental", price: 100, allow_packages: true,
    artist_name: "Provider", artist_id: 16, date: "2027-01-30",
    start_time: "10:00", end_time: "11:00", timezone: "America/Vancouver",
    start_utc: "2027-01-30T18:00:00Z", end_utc: "2027-01-30T19:00:00Z",
    availability_id: 42, client_package_id: 32, addon_ids: [], addons: [],
    quantity: 1, hold_started_at: new Date().toISOString(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockLoadCart.mockReturnValue([selected]);
    mockApiGet.mockResolvedValue({ data: [] });
    mockApiPost.mockResolvedValue({ data: {} });
  });

  test("saved package selection prompts guest login and allows explicit normal payment", async () => {
    render(<CheckoutFormCore companySlug="test-studio" paymentsEnabled
      tipEnabled={false} displayCurrency="CAD" policy={{ mode: "pay" }} />);
    expect(await screen.findByText(/log in to redeem your selected package/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Log in to redeem package" }));
    expect(await screen.findByText("Client Login")).toBeInTheDocument();
    expect(mockStartHostedCheckout).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("dialog"), {key: "Escape"});
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Pay normally instead" }));
    await waitFor(() => expect(mockSaveCart.mock.calls.at(-1)?.[0][0]).toEqual(
      expect.objectContaining({client_package_id: null, start_utc: selected.start_utc, availability_id: 42})
    ));
  });

  test("login to original tenant preserves selected package and slot", async () => {
    // Login and /me verification use the existing tenant-scoped session contract.
    mockApiPost.mockImplementation((path) => {
      if (path === "/login") return Promise.resolve({data: {access_token: "fixture-client-token"}});
      return Promise.resolve({data: {}});
    });
    mockApiGet.mockImplementation((path) => Promise.resolve({data:
      path === "/me" ? {id: 101, email: "fixture@example.test", full_name: "Fixture Client", company_id: 23} :
      path === "/me/packages" ? [{id: 32, remaining: 1, template: {service_id: 107, name: "Studio credits"}}] : []
    }));
    render(<CheckoutFormCore companySlug="test-studio" paymentsEnabled
      tipEnabled={false} displayCurrency="CAD" policy={{ mode: "pay" }} />);
    fireEvent.click(await screen.findByRole("button", {name: "Log in to redeem package"}));
    fireEvent.change(within(screen.getByRole("dialog")).getByLabelText(/^Email/), {target:{value:"fixture@example.test"}});
    fireEvent.change(within(screen.getByRole("dialog")).getByLabelText(/^Password/), {target:{value:"synthetic"}});
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", {name:"Login"}));
    expect(await screen.findByText(/package applied/i)).toBeInTheDocument();
    expect(mockApiGet).toHaveBeenCalledWith("/me/packages", expect.objectContaining({params:{slug:"test-studio"}}));
    expect(mockApiPost).toHaveBeenCalledWith("/login", expect.objectContaining({company_slug:"test-studio"}));
    fireEvent.click(await screen.findByRole("button", {name:"Confirm booking"}));
    await waitFor(() => expect(mockApiPost).toHaveBeenCalledWith("/public/test-studio/book", expect.objectContaining({
      client_package_id:32, start_utc:selected.start_utc, availability_id:42,
    }), expect.any(Object)));
  });

  test("explicit recurring package choice takes priority over auto assignment to an earlier ordinary line", async () => {
    const ordinary = { ...selected, id: "ordinary-slot", client_package_id: null, date: "2027-01-31",
      start_utc: "2027-01-31T18:00:00Z", end_utc: "2027-01-31T19:00:00Z", availability_id: 43 };
    const recurring = { ...selected, recurrence_token: "signed-choice" };
    mockLoadCart.mockReturnValue([ordinary, recurring]);
    mockApiPost.mockImplementation((path) => Promise.resolve({ data: path === "/login"
      ? { access_token: "fixture-client-token" } : {} }));
    mockApiGet.mockImplementation((path) => Promise.resolve({ data:
      path === "/me" ? { id: 101, email: "fixture@example.test", full_name: "Fixture Client", company_id: 23 } :
      path === "/me/packages" ? [{ id: 32, remaining: 1, template: { service_id: 107, name: "Studio credits" } }] : []
    }));
    render(<CheckoutFormCore companySlug="test-studio" paymentsEnabled
      tipEnabled={false} displayCurrency="CAD" policy={{ mode: "pay" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Log in to redeem package" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText(/^Email/), { target: { value: "fixture@example.test" } });
    fireEvent.change(dialog.getByLabelText(/^Password/), { target: { value: "synthetic" } });
    fireEvent.click(dialog.getByRole("button", { name: "Login" }));
    await screen.findByText(/package applied/i);
    expect(screen.getAllByText(/package applied/i)).toHaveLength(1);
    expect(mockSaveCart.mock.calls.some(([items]) => items.some(item => item.id === ordinary.id && item.client_package_id === 32))).toBe(false);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getAllByRole("combobox", { name: /Use package/ }).some(item => item.getAttribute("aria-disabled") === "true")).toBe(true);
  });

  test("an unavailable selected package never silently changes into another package or paid service", async () => {
    mockApiPost.mockImplementation((path) => Promise.resolve({ data: path === "/login"
      ? { access_token: "fixture-client-token" } : {} }));
    mockApiGet.mockImplementation((path) => Promise.resolve({ data:
      path === "/me" ? { id: 101, email: "fixture@example.test", full_name: "Fixture Client", company_id: 23 } :
      path === "/me/packages" ? [{ id: 99, remaining: 1, template: { service_id: 107, name: "Other credits" } }] : []
    }));
    render(<CheckoutFormCore companySlug="test-studio" paymentsEnabled
      tipEnabled={false} displayCurrency="CAD" policy={{ mode: "pay" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Log in to redeem package" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText(/^Email/), { target: { value: "fixture@example.test" } });
    fireEvent.change(dialog.getByLabelText(/^Password/), { target: { value: "synthetic" } });
    fireEvent.click(dialog.getByRole("button", { name: "Login" }));
    expect(await screen.findByText(/your selected package has not been verified/i)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));
    expect(await screen.findByText(/selected package is unavailable/i)).toBeInTheDocument();
    expect(mockStartHostedCheckout).not.toHaveBeenCalled();
    expect(mockApiPost.mock.calls.some(([path]) => path.endsWith("/book"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Pay normally instead" }));
    await waitFor(() => expect(mockSaveCart.mock.calls.at(-1)?.[0][0]).toEqual(
      expect.objectContaining({ client_package_id: null, start_utc: selected.start_utc, availability_id: 42 })
    ));
  });

});
