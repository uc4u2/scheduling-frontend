import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WebsiteDesignTierCard from "./WebsiteDesignTierCard";

const mockClaim = jest.fn();
jest.mock("../../utils/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("./useWebsiteDesignOffer", () => () => ({
  offer: null,
  assignedOffers: [{ id: 4, status: "available", promotion: { service_key: "website_design_growth", original_amount: 150000, final_amount: 70000, discount_amount: 80000, currency: "usd" } }],
  resolved: true, loading: false, error: "", refresh: jest.fn(), claimAssignedOffer: mockClaim,
}));
jest.mock("./WebsiteDesignReviewDialog", () => () => null);

test("shows and explicitly claims the assigned Growth offer without checkout", async () => {
  mockClaim.mockResolvedValue({});
  render(<WebsiteDesignTierCard service={{ service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd", includes: [] }} />);
  expect(screen.getByText("US$700")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  fireEvent.click(screen.getByRole("button", { name: "Claim offer" }));
  expect(mockClaim).toHaveBeenCalledWith(4, { confirmReplace: false });
});
