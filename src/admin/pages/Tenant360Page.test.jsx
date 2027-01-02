import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";

import Tenant360Page from "./Tenant360Page";

const mockGet = jest.fn();

jest.mock("react-router-dom", () => ({ useParams: () => ({ companyId: "7" }) }), { virtual: true });
jest.mock("../../config/origins", () => ({ APP_ORIGIN: "https://app.example.test" }));
jest.mock("../components/OfferAssignmentDialog", () => () => null);

jest.mock("../../api/platformAdminApi", () => ({
  __esModule: true,
  default: {
    get: (...args) => mockGet(...args),
    post: jest.fn(),
  },
}));

// This component test uses mocked transport; avoid loading the runtime API's
// Vite import.meta configuration inside CRA Jest.
jest.mock("../../utils/api", () => ({ API_BASE_URL: "http://fixture.test", api: { get: jest.fn() } }));
jest.mock("axios", () => ({ post: jest.fn(), get: jest.fn() }));

jest.mock("../../utils/timezone", () => ({
  getUserTimezone: () => "America/Toronto",
}));

const tenant = {
  id: 7,
  name: "Anchorage Studio",
  slug: "anchorage-studio",
  timezone: "America/Anchorage",
  account_status: "active",
  platform_marketing_consent: {
    status: "subscribed",
    consented_at: "2026-01-01T01:00:00+00:00",
  },
  primary_owner_activation: {
    state: "active",
    invited_at: "2026-01-01T01:00:00+00:00",
    completed_at: "2026-01-02T01:00:00+00:00",
    agreement_accepted_at: "2026-01-02T01:00:00+00:00",
  },
  website: {},
  entitlements: {},
  stats: {},
};

const renderPage = () => render(
  <ThemeProvider theme={createTheme()}>
    <Tenant360Page />
  </ThemeProvider>
);

describe("Tenant360Page timezone presentation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockImplementation((path) => {
      if (path === "/tenants/7") return Promise.resolve({ data: tenant });
      if (path === "/tenants/7/users") return Promise.resolve({ data: { users: [] } });
      if (path === "/tenants/7/billing/subscription") return Promise.resolve({ data: {} });
      if (path === "/tenants/7/billing/events") return Promise.resolve({ data: { events: [], risk_events: [] } });
      if (path === "/tenants/7/notes") return Promise.resolve({ data: { notes: [] } });
      return Promise.resolve({ data: {} });
    });
  });

  it("keeps the draft address private even with a branding timestamp and verified domain", async () => {
    mockGet.mockImplementation((path) => Promise.resolve({ data: path === "/tenants/7"
      ? { ...tenant, website: { is_live: false, branding_published_at: "2026-12-31T01:00:00Z",
        custom_domain: "studio.example.test", domain_status: "verified" } }
      : {} }));
    renderPage();
    expect(await screen.findByText("Draft — not published")).toBeInTheDocument();
    expect(screen.getByText("Branding snapshot")).toBeInTheDocument();
    expect(screen.queryByText("Published at")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open website" })).not.toBeInTheDocument();
  });

  it("offers the public address only for a live website", async () => {
    mockGet.mockImplementation((path) => Promise.resolve({ data: path === "/tenants/7"
      ? { ...tenant, website: { is_live: true } } : {} }));
    renderPage();
    expect(await screen.findByText("https://app.example.test/anchorage-studio")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open website" })).toBeInTheDocument();
  });

  it("separates the business timezone from viewer-local operational timestamps", async () => {
    renderPage();
    expect(await screen.findByText(/Business timezone: America\/Anchorage/)).toBeInTheDocument();
    expect(screen.getByText(/Displayed times: America\/Toronto/)).toBeInTheDocument();
    expect(screen.getByText("Activation invited")).toBeInTheDocument();
    expect(screen.getByText("Dec 31, 2025, 8:00:00 PM")).toBeInTheDocument();
    expect(screen.getByText("Subscribed • Dec 31, 2025, 8:00:00 PM")).toBeInTheDocument();
    expect(screen.getByText("Primary owner activation")).toBeInTheDocument();
    expect(screen.getByText("Marketing consent")).toBeInTheDocument();
  });

  it("shows the unresolved payment on Tenant 360 and reflects observed refund on refresh", async () => {
    const row = { checkout_reference: "fixture-pending", payment_reference: "pi_fixture", client_id: 9,
      package_ids: [14], payment_at: "2026-12-20T14:00:00Z", payment_date_source: "observed",
      amount_cents: 2000, currency: "CAD", refunded_cents: 0, payment_status: "paid",
      fulfillment_status: "unfulfilled", attention_status: "requires_attention" };
    let attention = { items: [row], attention_count: 1 };
    const original = mockGet.getMockImplementation();
    mockGet.mockImplementation(path => {
      if (path === "/tenants/7") return Promise.resolve({ data: { ...tenant, payments_diag: { payments_30d_total: 120, package_payment_attention: attention } } });
      if (path === "/tenants/7/package-payment-attention") return Promise.resolve({ data: attention });
      return original(path);
    });
    renderPage();
    expect(await screen.findByText("1 package payment requires booking attention.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Review payments" }));
    expect(await screen.findByText("Payment received — Booking requires attention")).toBeInTheDocument();
    expect(screen.getByText("Payment reference: pi_fixture")).toBeInTheDocument();
    attention = { items: [{ ...row, refunded_cents: 2000, payment_status: "refunded", attention_status: "refunded" }], attention_count: 0 };
    fireEvent.click(screen.getByRole("button", { name: "Refresh status" }));
    expect(await screen.findByText("Full refund observed — Booking unfulfilled")).toBeInTheDocument();
    expect(screen.queryByText("Payment received — Booking requires attention")).not.toBeInTheDocument();
  });
});
