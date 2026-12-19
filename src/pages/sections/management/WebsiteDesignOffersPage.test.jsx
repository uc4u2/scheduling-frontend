import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WebsiteDesignOffersPage from "./WebsiteDesignOffersPage";

const mockSave = jest.fn();
const mockRemove = jest.fn();
const mockGet = jest.fn();

jest.mock("../../../components/website/useWebsiteDesignOffer", () => () => ({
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
jest.mock("../../../utils/api", () => ({ __esModule: true, default: { get: (...args) => mockGet(...args) } }));

beforeEach(() => {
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
});
