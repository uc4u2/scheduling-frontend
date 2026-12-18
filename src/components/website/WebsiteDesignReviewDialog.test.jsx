import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WebsiteDesignReviewDialog from "./WebsiteDesignReviewDialog";

const mockApiGet = jest.fn();
const mockApiPost = jest.fn();

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../../hooks/useCompanyId", () => () => 7);
jest.mock("../../utils/api", () => ({
  __esModule: true,
  default: {
    get: (...args) => mockApiGet(...args),
    post: (...args) => mockApiPost(...args),
  },
}));

test("reviews the standard package and keeps promotion codes in Stripe checkout", async () => {
  mockApiGet.mockResolvedValue({ data: { name: "Anar Handmade" } });
  render(<WebsiteDesignReviewDialog open onClose={jest.fn()} />);

  expect(await screen.findByText("Anar Handmade")).toBeInTheDocument();
  expect(screen.getByText("Basic Website Setup")).toBeInTheDocument();
  expect(screen.getByText("$499 USD")).toBeInTheDocument();
  expect(screen.getByText(/Have a promo code\? Enter it at checkout/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Explore Growth" })).toHaveAttribute("href", expect.stringContaining("/en/contact?topic=website-setup-growth"));
  expect(screen.getByRole("link", { name: "Premium setup" })).toHaveAttribute("href", expect.stringContaining("/en/contact?topic=website-setup-premium"));
  expect(screen.getByRole("button", { name: "Continue to secure checkout" })).toBeInTheDocument();
});

test("does not create a checkout session until the manager confirms it", async () => {
  mockApiGet.mockResolvedValue({ data: { name: "Anar Handmade" } });
  mockApiPost.mockImplementation(() => new Promise(() => {}));
  render(<WebsiteDesignReviewDialog open onClose={jest.fn()} />);

  await screen.findByText("Anar Handmade");
  expect(mockApiPost).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Continue to secure checkout" }));

  expect(mockApiPost).toHaveBeenCalledWith("/api/manager/website-design/checkout");
  expect(screen.getByRole("button", { name: "Opening secure checkout…" })).toBeDisabled();
});
