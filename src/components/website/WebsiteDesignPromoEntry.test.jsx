import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "../../utils/api";
import WebsiteDesignPromoEntry from "./WebsiteDesignPromoEntry";

const mockSave = jest.fn();
jest.mock("../../utils/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("./useWebsiteDesignOffer", () => () => ({ save: mockSave }));

test("detects a Growth code before saving and shows the recognized service", async () => {
  api.post.mockResolvedValue({ data: { service_key: "website_design_growth", service_name: "Growth Website Setup" } });
  mockSave.mockResolvedValue({});
  render(<WebsiteDesignPromoEntry />);
  fireEvent.change(screen.getByLabelText("Have a promo code?"), { target: { value: "GROWTH" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ promotionCode: "GROWTH", confirmReplace: false }));
  expect(await screen.findByText(/Growth Website Setup offer applied/)).toBeInTheDocument();
});
