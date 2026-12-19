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

beforeEach(() => {
  getWebsiteDesignPromotionConfig.mockResolvedValue({
    price: { original_amount: 49900, currency: "usd" },
    defaults: { campaign_commitments: { website_design_products_limit: 20, website_design_domain_connection_assistance: true, website_design_revision_rounds: 1, website_design_delivery_business_days: 7 } },
  });
  listWebsiteDesignPromotions.mockResolvedValue({ promotions: [] });
});

test("keeps an in-progress offer while help opens and shows exact decimal pricing", async () => {
  render(<OffersPromotionsPage />);
  await waitFor(() => expect(getWebsiteDesignPromotionConfig).toHaveBeenCalled());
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
