import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import OffersPromotionsPage from "./OffersPromotionsPage";
import {
  getWebsiteDesignPromotionConfig,
  listWebsiteDesignPromotions,
} from "../../api/platformAdminWebsiteDesignPromotions";

jest.mock("../../api/platformAdminWebsiteDesignPromotions", () => ({
  getWebsiteDesignPromotionConfig: jest.fn(),
  listWebsiteDesignPromotions: jest.fn(),
  createWebsiteDesignPromotionDraft: jest.fn(),
  updateWebsiteDesignPromotionDraft: jest.fn(),
  publishWebsiteDesignPromotion: jest.fn(),
  archiveWebsiteDesignPromotion: jest.fn(),
  duplicateWebsiteDesignPromotion: jest.fn(),
  previewWebsiteDesignPromotionImport: jest.fn(),
  importWebsiteDesignPromotion: jest.fn(),
}));

jest.mock("../../components/TimezoneSelect", () => ({ label, value, onChange }) => (
  <label>{label}<select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}><option value="America/Toronto">America/Toronto</option></select></label>
));
jest.mock("../components/OfferAssignmentDialog", () => () => null);
jest.mock("../../api/platformAdminApi", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

beforeEach(() => {
  getWebsiteDesignPromotionConfig.mockResolvedValue({
    price: { original_amount: 49900, currency: "usd" },
    services: [
      { service_key: "website_design_basic", name: "Basic Website Setup", available: true, original_amount: 49900, currency: "usd" },
      { service_key: "website_design_growth", name: "Growth Website Setup", available: true, original_amount: 150000, currency: "usd" },
      { service_key: "website_design_premium", name: "Premium Website Setup", available: true, original_amount: 250000, currency: "usd" },
    ],
    defaults: { campaign_commitments: { website_design_products_limit: 20, website_design_domain_connection_assistance: true, website_design_revision_rounds: 1, website_design_delivery_business_days: 7 } },
  });
  listWebsiteDesignPromotions.mockResolvedValue({ promotions: [] });
});

test("labels campaigns with their actual service tier", async () => {
  listWebsiteDesignPromotions.mockResolvedValue({ promotions: [{ id: 1, campaign_name: "Growth offer", promotion_code: "GROWTH", service_key: "website_design_growth", status: "active", visibility: "promo_code_only", original_amount: 150000, final_amount: 70000, discount_amount: 80000, currency: "usd", discount_type: "amount", redemption_count: 0 }] });
  render(<OffersPromotionsPage />);
  expect(await screen.findByText("Growth Website Setup")).toBeInTheDocument();
  expect(screen.queryByText("Basic Website Setup")).not.toBeInTheDocument();
  expect(screen.getByText("active").closest(".MuiChip-root")).toHaveStyle({ color: "#166534", backgroundColor: "#dcfce7" });
});

test("selecting Growth uses its authoritative regular price in the wizard", async () => {
  render(<OffersPromotionsPage />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Create offer" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Create offer" }));
  const wizard = await screen.findByRole("dialog");
  fireEvent.mouseDown(within(wizard).getByRole("combobox", { name: "Website Design service" }));
  fireEvent.click(await screen.findByRole("option", { name: "Growth Website Setup" }));
  fireEvent.change(within(wizard).getByLabelText("Discount amount (USD)"), { target: { value: "800.00" } });
  expect(within(wizard).getAllByText("US$1,500").length).toBeGreaterThan(0);
  expect(within(wizard).getByText("US$700")).toBeInTheDocument();
});

test("keeps an in-progress offer while help opens and shows exact decimal pricing", async () => {
  render(<OffersPromotionsPage />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Create offer" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Create offer" }));
  const wizard = await screen.findByRole("dialog");
  const [campaignName, , amountInput] = within(wizard).getAllByRole("textbox");
  fireEvent.change(campaignName, { target: { value: "Holiday Website Special" } });
  fireEvent.change(amountInput, { target: { value: "200.00" } });
  expect(within(wizard).getByText("US$299")).toBeInTheDocument();
  fireEvent.click(within(wizard).getByRole("button", { name: "Open Offers & Promotions help" }));
  expect(await screen.findByRole("heading", { name: "How Offers & Promotions works" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("heading", { name: "How Offers & Promotions works" })).not.toBeInTheDocument());
  expect(within(screen.getByRole("dialog")).getAllByRole("textbox")[0]).toHaveValue("Holiday Website Special");
});
