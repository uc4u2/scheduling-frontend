import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import WebsiteDesignReviewDialog from "./WebsiteDesignReviewDialog";

const mockApiGet = jest.fn();
const mockApiPost = jest.fn();
let mockSavedOffers = [];
let mockCompanyId = 7;

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../../hooks/useCompanyId", () => () => mockCompanyId);
jest.mock("../../utils/api", () => ({
  __esModule: true,
  default: {
    get: (...args) => mockApiGet(...args),
    post: (...args) => mockApiPost(...args),
  },
}));
jest.mock("./useWebsiteDesignOffer", () => () => ({
  offer: null,
  savedOffers: mockSavedOffers,
  package: { name: "Basic Website Setup", original_amount: 49900, currency: "usd" },
  loading: false,
  error: "",
  resolved: true,
  refresh: jest.fn(),
  remove: jest.fn(),
}));

beforeEach(() => { mockSavedOffers = []; mockCompanyId = 7; mockApiGet.mockReset(); mockApiPost.mockReset(); });

test("reviews the standard package and offers in-app promotion entry before checkout", async () => {
  mockApiGet.mockResolvedValue({ data: { name: "Anar Handmade" } });
  render(<WebsiteDesignReviewDialog open onClose={jest.fn()} />);

  expect(await screen.findByText("Anar Handmade")).toBeInTheDocument();
  expect(screen.getByText("Basic Website Setup")).toBeInTheDocument();
  expect(screen.getByText("US$499")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Have a promo code\? Apply it in Offers/ })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Talk to our team" })).toHaveAttribute("href", expect.stringContaining("/en/contact?topic=website-setup-premium"));
  expect(screen.getByRole("button", { name: /Continue to secure checkout — US\$499/ })).toBeInTheDocument();
});

test("does not create a checkout session until the manager confirms it", async () => {
  mockApiGet.mockResolvedValue({ data: { name: "Anar Handmade" } });
  mockApiPost.mockImplementation(() => new Promise(() => {}));
  render(<WebsiteDesignReviewDialog open onClose={jest.fn()} />);

  await screen.findByText("Anar Handmade");
  expect(mockApiPost).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /Continue to secure checkout — US\$499/ }));

  expect(mockApiPost).toHaveBeenCalledWith("/api/manager/website-design/checkout", {
    service_key: "website_design_basic",
    expected_quote: { amount: 49900, currency: "usd", promotion_identity: null },
  }, { headers: { "X-Company-Id": "7" } });
  expect(screen.getByRole("button", { name: "Opening secure checkout…" })).toBeDisabled();
});

test("does not redirect to a checkout after the active company changes", async () => {
  let resolveCheckout;
  const onCheckoutStarted = jest.fn();
  mockApiGet.mockResolvedValue({ data: { name: "Test business" } });
  mockApiPost.mockImplementation(() => new Promise((resolve) => { resolveCheckout = resolve; }));
  const { rerender } = render(<WebsiteDesignReviewDialog open onClose={jest.fn()} onCheckoutStarted={onCheckoutStarted} />);
  await screen.findByText("Test business");
  fireEvent.click(screen.getByRole("button", { name: /Continue to secure checkout/ }));
  mockCompanyId = 8;
  rerender(<WebsiteDesignReviewDialog open onClose={jest.fn()} onCheckoutStarted={onCheckoutStarted} />);
  await act(async () => { resolveCheckout({ data: { checkout_url: "https://checkout.stripe.test/fictional" } }); });
  expect(onCheckoutStarted).not.toHaveBeenCalled();
});

test("uses the refreshed authoritative package price instead of stale catalogue props", async () => {
  mockApiGet.mockResolvedValue({ data: { name: "Test business" } });
  render(<WebsiteDesignReviewDialog open onClose={jest.fn()} regularPrice={{ original_amount: 150000, currency: "usd" }} />);

  await screen.findByText("Test business");
  expect(screen.getByRole("button", { name: /Continue to secure checkout — US\$499/ })).toBeInTheDocument();
  expect(screen.queryByText("US$1,500")).not.toBeInTheDocument();
});

test("discloses that purchasing another tier is a separate order", async () => {
  mockSavedOffers = [{ service_key: "website_design_growth", status: "purchased", paid_at: "2026-12-01T00:00:00Z" }];
  mockApiGet.mockResolvedValue({ data: { name: "Test business" } });
  render(<WebsiteDesignReviewDialog open onClose={jest.fn()} />);
  expect(await screen.findByText(/This is a separate order/)).toBeInTheDocument();
});
