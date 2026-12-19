import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import WebsiteDesignOffersPage from "./WebsiteDesignOffersPage";

const mockSave = jest.fn();
const mockRemove = jest.fn();
const mockGet = jest.fn();
let mockHookOverride = null;

jest.mock("../../../components/website/useWebsiteDesignOffer", () => (options) => mockHookOverride ? mockHookOverride(options) : ({
  offer: {
    status: "active",
    promotion_code: "SAVE200",
    original_amount: 49900,
    discount_amount: 20000,
    final_amount: 29900,
    currency: "usd",
    stripe_expires_at: "2027-01-20T04:59:00Z",
    campaign_commitments: {
      website_design_products_limit: 20,
      website_design_domain_connection_assistance: true,
      website_design_revision_rounds: 1,
      website_design_delivery_business_days: 7,
    },
  },
  package: { name: "Basic Website Setup", original_amount: 49900, currency: "usd" },
  loading: false,
  error: "",
  resolved: true,
  assignedOffers: [],
  refresh: jest.fn(),
  save: (...args) => mockSave(...args),
  remove: (...args) => mockRemove(...args),
}));
jest.mock("../../../components/website/WebsiteDesignReviewDialog", () => ({ open }) => (open ? <div data-testid="review-dialog" /> : null));
jest.mock("../../../hooks/useCompanyId", () => () => 7);
jest.mock("../../../utils/api", () => ({ __esModule: true, default: { get: (...args) => mockGet(...args) } }));

beforeEach(() => {
  mockHookOverride = null;
  mockGet.mockResolvedValue({ data: { promotions: [] } });
  mockSave.mockResolvedValue({});
  mockRemove.mockResolvedValue({});
});

test("uses the saved offer values, dynamic commitments, and compact promo controls", async () => {
  render(<WebsiteDesignOffersPage initialWebsiteDesignDetail />);

  expect(await screen.findByText("SAVE200 applied")).toBeInTheDocument();
  expect(screen.getByText("US$499")).toBeInTheDocument();
  expect(screen.getAllByText(/US\$299/).length).toBeGreaterThan(0);
  expect(screen.getByText("Up to 20 products or services added")).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "What’s included in your website setup" }));
  expect(screen.getByText("Up to 20 products or services added")).toBeInTheDocument();
  expect(screen.getByText("Domain connection assistance")).toBeInTheDocument();
  expect(screen.getByText("1 revision round")).toBeInTheDocument();
  expect(screen.getByText(/7-business-day delivery target/)).toBeInTheDocument();
  expect(screen.queryByLabelText("Promo code")).not.toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  expect(screen.getByLabelText("Promo code")).toBeInTheDocument();
  expect(mockRemove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Get my website set up/ }));
  expect(screen.getByTestId("review-dialog")).toBeInTheDocument();
});

test("moves the purchase action before the collapsed package information without a template preview panel", async () => {
  render(<WebsiteDesignOffersPage initialWebsiteDesignDetail />);
  await screen.findByText("SAVE200 applied");
  const button = screen.getByRole("button", { name: /Get my website set up/ });
  const accordion = screen.getByRole("button", { name: "What’s included in your website setup" });
  expect(button.compareDocumentPosition(accordion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByText("Ivory Studio")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Preview website" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back to all offers" }));
  expect(screen.getByText("Marketing Credits")).toBeInTheDocument();
  await waitFor(() => expect(mockGet).toHaveBeenCalledWith("/api/manager/website-design/promotions", { headers: { "X-Company-Id": "7" } }));
});

test("keeps other services visible when the Basic price lookup fails", async () => {
  const retry = jest.fn();
  mockHookOverride = (options) => options?.serviceKey === "website_design_growth"
    ? { offer: null, package: { available: true, original_amount: 150000, currency: "usd" }, loading: false, resolved: true, error: "", refresh: retry, assignedOffers: [] }
    : { offer: null, package: null, loading: false, resolved: false, error: "Unavailable", refresh: retry, assignedOffers: [], notificationServices: [{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd" }] };
  mockGet.mockResolvedValue({ data: { services: [{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd" }] } });
  render(<WebsiteDesignOffersPage />);

  expect(screen.getByText("Basic Website Setup")).toBeInTheDocument();
  expect(await screen.findByText("US$1,500")).toBeInTheDocument();
  expect(screen.getByText("Premium Website Setup")).toBeInTheDocument();
  expect(screen.getByText("Marketing Credits")).toBeInTheDocument();
  expect(screen.queryByText(/US\$499/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalled();
  await waitFor(() => expect(mockGet.mock.calls.filter(([url]) => url === "/api/manager/website-design/promotions")).toHaveLength(2));
});

test("catalogue failure hides purchase pricing until a retry succeeds", async () => {
  mockHookOverride = () => ({ offer: null, package: { name: "Basic Website Setup", original_amount: 49900, currency: "usd" },
    loading: false, resolved: true, error: "", refresh: jest.fn(), assignedOffers: [] });
  mockGet.mockRejectedValueOnce(new Error("temporary outage")).mockResolvedValue({ data: { promotions: [] } });
  render(<WebsiteDesignOffersPage />);
  expect(await screen.findByRole("button", { name: "Retry" })).toBeInTheDocument();
  expect(screen.queryByText("US$499")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("US$499")).toBeInTheDocument();
});

test("does not advertise expired or exhausted Basic assignments", async () => {
  mockHookOverride = () => ({
    offer: null, package: { name: "Basic Website Setup", original_amount: 49900, currency: "usd" },
    loading: false, resolved: true, error: "", refresh: jest.fn(), save: jest.fn(), remove: jest.fn(),
    assignedOffers: [
      { id: 1, status: "available", promotion: { id: 1, expires_at: "2020-01-01T00:00:00Z", final_amount: 29900, discount_amount: 20000 } },
      { id: 2, status: "available", promotion: { id: 2, max_redemptions: 2, stripe_times_redeemed: 2, final_amount: 29900, discount_amount: 20000 } },
    ],
  });
  render(<WebsiteDesignOffersPage initialWebsiteDesignDetail />);
  await waitFor(() => expect(mockGet).toHaveBeenCalledWith("/api/manager/website-design/promotions", { headers: { "X-Company-Id": "7" } }));
  expect(screen.getByRole("button", { name: /Get my website set up — US\$499/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Claim offer" })).not.toBeInTheDocument();
});

test("requires applying a public Basic offer before discounted checkout", async () => {
  mockHookOverride = () => ({ offer: null, package: { name: "Basic Website Setup", original_amount: 49900, currency: "usd" },
    loading: false, resolved: true, error: "", refresh: jest.fn(), save: jest.fn(), remove: jest.fn(), assignedOffers: [] });
  mockGet.mockResolvedValue({ data: { promotions: [{ id: 11, service_key: "website_design_basic", promotion_code: "PUBLIC", original_amount: 49900, final_amount: 29900, discount_amount: 20000, currency: "usd" }] } });
  render(<WebsiteDesignOffersPage initialWebsiteDesignDetail />);
  fireEvent.click(await screen.findByRole("button", { name: "Use this offer" }));
  expect(screen.getByLabelText("Promo code")).toHaveValue("PUBLIC");
  expect(screen.queryByTestId("review-dialog")).not.toBeInTheDocument();
});

test("Basic badge counts only distinct, unclaimed and unexpired assignments", async () => {
  mockHookOverride = () => ({ offer: null, package: { name: "Basic Website Setup", original_amount: 49900, currency: "usd" },
    loading: false, resolved: true, error: "", refresh: jest.fn(), save: jest.fn(), remove: jest.fn(), assignedOffers: [
      { id: 1, status: "available", promotion: { id: 100, promotion_identity: "same", original_amount: 49900, final_amount: 29900, currency: "usd" } },
      { id: 2, status: "available", promotion: { id: 100, promotion_identity: "same", original_amount: 49900, final_amount: 29900, currency: "usd" } },
      { id: 3, status: "available", promotion: { id: 101, expires_at: "2020-01-01T00:00:00Z" } },
      { id: 4, status: "claimed", promotion: { id: 102 } },
    ] });
  render(<WebsiteDesignOffersPage />);
  expect(screen.getByText("1 offer")).toBeInTheDocument();
  await waitFor(() => expect(mockGet).toHaveBeenCalledWith("/api/manager/website-design/promotions", { headers: { "X-Company-Id": "7" } }));
});

test("Basic does not fall back to regular price when an assigned price conflicts", async () => {
  mockHookOverride = () => ({ offer: null, package: { name: "Basic Website Setup", original_amount: 49900, currency: "usd" },
    loading: false, resolved: true, error: "", refresh: jest.fn(), assignedOffers: [
      { id: 1, status: "available", promotion: { id: 100, original_amount: 39900, final_amount: 19900, currency: "usd" } },
    ] });
  render(<WebsiteDesignOffersPage />);
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  expect(screen.queryByText("US$499")).not.toBeInTheDocument();
  expect(screen.queryByText("US$199")).not.toBeInTheDocument();
  await waitFor(() => expect(mockGet).toHaveBeenCalledWith("/api/manager/website-design/promotions", { headers: { "X-Company-Id": "7" } }));
});
