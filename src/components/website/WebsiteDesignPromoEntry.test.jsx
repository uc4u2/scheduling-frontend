import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "../../utils/api";
import WebsiteDesignPromoEntry from "./WebsiteDesignPromoEntry";

const mockSave = jest.fn();
let mockCompanyId = 42;
jest.mock("../../hooks/useCompanyId", () => () => mockCompanyId);
jest.mock("../../utils/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("./useWebsiteDesignOffer", () => () => ({ save: mockSave }));

test("detects a Growth code before saving and shows the recognized service", async () => {
  api.post.mockResolvedValue({ data: { service_key: "website_design_growth", service_name: "Growth Website Setup" } });
  mockSave.mockResolvedValue({});
  const onApplied = jest.fn();
  render(<WebsiteDesignPromoEntry onApplied={onApplied} />);
  fireEvent.change(screen.getByLabelText("Have a promo code?"), { target: { value: "GROWTH" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ promotionCode: "GROWTH", confirmReplace: false }));
  expect(await screen.findByText(/Growth Website Setup offer applied/)).toBeInTheDocument();
  expect(onApplied).toHaveBeenCalledWith("website_design_growth");
});

test("asks before switching tiers and does not save the code", async () => {
  api.post.mockResolvedValue({ data: { service_key: "website_design_premium", service_name: "Premium Website Setup" } });
  mockSave.mockClear();
  const onOtherService = jest.fn();
  render(<WebsiteDesignPromoEntry expectedServiceKey="website_design_growth" onOtherService={onOtherService} />);
  fireEvent.change(screen.getByLabelText("Have a promo code?"), { target: { value: "PREMIUM" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(await screen.findByText(/valid for Premium Website Setup/)).toBeInTheDocument();
  expect(mockSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "View offer" }));
  expect(onOtherService).toHaveBeenCalledWith("website_design_premium", "PREMIUM");
});

test("does not save a validated code after the active company changes", async () => {
  let resolveValidation;
  api.post.mockImplementation(() => new Promise((resolve) => { resolveValidation = resolve; }));
  mockSave.mockClear();
  mockCompanyId = 42;
  const { rerender } = render(<WebsiteDesignPromoEntry />);
  fireEvent.change(screen.getByLabelText("Have a promo code?"), { target: { value: "GROWTH" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(api.post).toHaveBeenCalledWith("/api/manager/website-design/promo/validate", { code: "GROWTH" }, { headers: { "X-Company-Id": "42" } });
  mockCompanyId = 43;
  rerender(<WebsiteDesignPromoEntry />);
  await act(async () => { resolveValidation({ data: { service_key: "website_design_growth", service_name: "Growth Website Setup" } }); });
  expect(screen.getByLabelText("Have a promo code?")).toHaveValue("");
  expect(mockSave).not.toHaveBeenCalled();
  expect(screen.queryByText(/offer applied/i)).not.toBeInTheDocument();
  mockCompanyId = 42;
});
