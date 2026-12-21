import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import WebsiteDesignTierCard from "./WebsiteDesignTierCard";

const mockClaim = jest.fn();
const mockRemove = jest.fn();
let mockOffer = null;
let mockAssignedOffers = [{ id: 4, status: "available", promotion: { service_key: "website_design_growth", original_amount: 150000, final_amount: 70000, discount_amount: 80000, currency: "usd" } }];
let mockFailure = false;
const mockRefresh = jest.fn();
jest.mock("../../hooks/useCompanyId", () => () => 42);
jest.mock("../../utils/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("./useWebsiteDesignOffer", () => () => ({
  offer: mockOffer,
  assignedOffers: mockAssignedOffers,
  package: { available: true, original_amount: 150000, currency: "usd" },
  resolved: !mockFailure, loading: false, error: mockFailure ? "Unavailable" : "", refresh: mockRefresh, remove: mockRemove, claimAssignedOffer: mockClaim,
}));
jest.mock("./WebsiteDesignReviewDialog", () => () => null);

test.each([
  ["website_design_growth", "Growth Website Setup", "TrendingUpRoundedIcon"],
  ["website_design_premium", "Premium Website Setup", "WorkspacePremiumRoundedIcon"],
])("places the %s icon before its title", (serviceKey, name, iconId) => {
  render(<WebsiteDesignTierCard service={{ service_key: serviceKey, name, available: true, original_amount: 150000, currency: "usd" }} />);
  const icon = screen.getByTestId(iconId);
  const title = screen.getByText(name);
  expect(icon.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("shows and explicitly claims the assigned Growth offer without checkout", async () => {
  mockClaim.mockResolvedValue({});
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd", includes: [] }} />);
  expect(screen.getByText("US$700")).toBeInTheDocument();
  expect(screen.getByText("Recommended")).toBeInTheDocument();
  expect(screen.getByText("1 offer")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  fireEvent.click(screen.getByRole("button", { name: "Claim offer" }));
  expect(mockClaim).toHaveBeenCalledWith(4, { confirmReplace: false });
});

test("does not advertise an already expired assignment", () => {
  mockAssignedOffers = [{ id: 5, status: "available", promotion: { service_key: "website_design_growth", original_amount: 150000, final_amount: 70000, discount_amount: 80000, currency: "usd", expires_at: "2020-01-01T00:00:00Z" } }];
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd", includes: [] }} />);
  expect(screen.getByText("US$1,500")).toBeInTheDocument();
  expect(screen.queryByText("US$700")).not.toBeInTheDocument();
});

test("offers distinct additional assignments and skips exhausted promotions", () => {
  mockAssignedOffers = [
    { id: 6, status: "available", promotion: { id: 60, campaign_name: "First", service_key: "website_design_growth", original_amount: 150000, final_amount: 70000, currency: "usd" } },
    { id: 7, status: "available", promotion: { id: 70, campaign_name: "Second", service_key: "website_design_growth", original_amount: 150000, final_amount: 80000, currency: "usd" } },
    { id: 8, status: "available", promotion: { id: 80, campaign_name: "Exhausted", service_key: "website_design_growth", original_amount: 150000, final_amount: 50000, currency: "usd", max_redemptions: 2, stripe_times_redeemed: 2 } },
  ];
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd", includes: [] }} />);
  expect(screen.getByText("2 offers")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  expect(screen.getByText("Second")).toBeInTheDocument();
  expect(screen.queryByText("Exhausted")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Claim this offer" }));
  expect(mockClaim).toHaveBeenCalledWith(7, { confirmReplace: false });
});

test("uses the verified price rather than stale card data", () => {
  mockAssignedOffers = [];
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 100000, currency: "usd" }} />);
  expect(screen.getByText("US$1,500")).toBeInTheDocument();
  expect(screen.queryByText("US$1,000")).not.toBeInTheDocument();
});

test("offers Retry rather than a price when the tier cannot be resolved", () => {
  mockFailure = true;
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(mockRefresh).toHaveBeenCalled();
  expect(screen.queryByText("US$1,500")).not.toBeInTheDocument();
  mockFailure = false;
});

test("does not fall back to regular price when an assigned offer conflicts with the verified price", () => {
  mockAssignedOffers = [{ id: 9, status: "available", promotion: { id: 9, service_key: "website_design_growth", original_amount: 100000, final_amount: 50000, currency: "usd" } }];
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd" }} />);
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  expect(screen.queryByText("US$1,500")).not.toBeInTheDocument();
  expect(screen.queryByText("US$500")).not.toBeInTheDocument();
});

test("opens the requested service after a generic code is applied", () => {
  mockAssignedOffers = [];
  render(<WebsiteDesignTierCard requested={{ key: "website_design_growth" }} service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd" }} />);
  expect(screen.getByRole("dialog", { name: "Growth Website Setup" })).toBeVisible();
});

test("shows a public Growth promotion without treating it as claimed", () => {
  mockAssignedOffers = [];
  const publicPromotions = [{ id: 9, service_key: "website_design_growth", campaign_name: "Growth special", promotion_code: "GROWTH", original_amount: 150000, final_amount: 70000, discount_amount: 80000, currency: "usd" }];
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd", includes: [] }} publicPromotions={publicPromotions} />);
  expect(screen.getByText("US$700")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  expect(screen.getByLabelText("Have a promo code?")).toHaveValue("GROWTH");
  expect(screen.getByRole("button", { name: "What’s included" })).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("button", { name: "Additional services & costs" })).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText(/Apply the code below to use this offer/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Review without promotion — US\$1,500/ })).toBeInTheDocument();
  expect(screen.queryByText("GROWTH applied")).not.toBeInTheDocument();
});

test("allows changing or removing the saved promotion for this tier", async () => {
  mockAssignedOffers = [];
  mockOffer = { status: "active", promotion_code: "GROWTH", original_amount: 150000, discount_amount: 80000, final_amount: 70000, currency: "usd" };
  mockRemove.mockResolvedValue({});
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd", includes: [] }} />);
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  expect(screen.getByRole("button", { name: "Get my website set up — US$700" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Have a promo code?")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  expect(screen.getByLabelText("Have a promo code?")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(mockRemove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Keep promotion" }));
  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  fireEvent.click(await screen.findByRole("button", { name: "Remove promotion" }));
  await waitFor(() => expect(mockRemove).toHaveBeenCalled());
  mockOffer = null;
});
