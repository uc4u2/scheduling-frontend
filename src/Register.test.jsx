import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import Register from "./Register";
import api from "./utils/api";

jest.mock(
  "react-router-dom",
  () => {
    const mockReact = require("react");
    return {
      Link: mockReact.forwardRef(({ children, ...props }, ref) => <a ref={ref} {...props}>{children}</a>),
      useNavigate: () => jest.fn(),
      useSearchParams: () => [new URLSearchParams()],
    };
  },
  { virtual: true },
);

jest.mock("./utils/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock("./utils/authRedirect", () => ({
  getSessionUser: jest.fn().mockResolvedValue(null),
  getAuthRedirectTarget: jest.fn(),
}));

jest.mock("./analytics/ga", () => ({
  trackGAEvent: jest.fn(),
  trackGAEventOnce: jest.fn(),
}));

jest.mock("./config/origins", () => ({
  buildMarketingLegalUrl: (path) => `https://schedulaa.com${path}`,
  buildMarketingUrl: (path) => `https://schedulaa.com${path}`,
}));

const renderRegister = () => render(<Register />);

describe("Register", () => {
  beforeEach(() => {
    api.post.mockReset();
    api.get.mockImplementation((url, config) => {
      if (url === "/api/public/business-owner-agreement") {
        return Promise.resolve({ data: { version: "2026.10", documents: [] } });
      }
      if (url === "/api/public/company-slug-availability") {
        return Promise.resolve({ data: { available: true, slug: config?.params?.slug, public_url_preview: `https://example.test/${config?.params?.slug}` } });
      }
      return Promise.reject(new Error("unexpected request"));
    });
  });

  it("shows a server phone validation error beside the phone field", async () => {
    api.post.mockRejectedValue({
      response: {
        data: {
          error: "validation_error",
          field_errors: { phone: "Enter a valid phone number using numbers and optional +, spaces, parentheses, or hyphens." },
        },
      },
    });

    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });

    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });
    await screen.findByText(/Available: https:\/\/example\.test\/avery-studio/);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByLabelText(/I confirm that I am authorized/));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(await screen.findByText("A few details need your attention.")).toBeInTheDocument();
    expect(
      screen.getByText("Enter a valid phone number using numbers and optional +, spaces, parentheses, or hyphens."),
    ).toBeInTheDocument();
    expect(screen.queryByText("validation_error")).not.toBeInTheDocument();
  });

  it("sends the server-provided agreement version and keeps publication opt-in off by default", async () => {
    api.post.mockResolvedValue({ data: { message: "Manager account created successfully" } });
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });
    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });
    await screen.findByText(/Available: https:\/\/example\.test\/avery-studio/);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByLabelText(/I confirm that I am authorized/));
    expect(screen.getByLabelText(/Publish my free starter website/)).not.toBeChecked();
    expect(screen.getByLabelText(/I&apos;d like to receive occasional product updates|I'd like to receive occasional product updates/)).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledWith("/register", expect.objectContaining({
      agreed_to_terms: true,
      terms_version: "2026.10",
      publish_starter_website: false,
      marketing_consent: false,
      business_name: "Avery Studio",
    }));
  });

  it("keeps the optional Website Design promotion section collapsed until the owner opens it", async () => {
    api.post.mockResolvedValue({
      data: {
        claim: "signed-registration-claim",
        offer: {
          original_amount: 49900,
          discount_amount: 20000,
          final_amount: 29900,
          currency: "usd",
        },
      },
    });
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });

    const accordion = screen.getByRole("button", { name: /Professional website design & promo code/i });
    expect(screen.getByLabelText("Promo code")).not.toBeVisible();
    fireEvent.click(accordion);
    fireEvent.change(screen.getByLabelText("Promo code"), { target: { value: "SAVE200" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText(/Final pre-tax price:/)).toHaveTextContent("$299.00");
    fireEvent.click(accordion);
    expect(await screen.findByText("Save $200.00")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/public/website-design/promo/validate", { code: "SAVE200" });
  });
});
