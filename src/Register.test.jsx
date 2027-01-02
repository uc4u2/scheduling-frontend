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
    await screen.findByText("https://example.test/avery-studio");
    fireEvent.change(screen.getByRole("textbox", { name: /^Email/ }), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByLabelText(/I'm authorized to create and manage/));
    fireEvent.click(screen.getByRole("button", { name: "Create free account" }));

    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(await screen.findByText("A few details need your attention.")).toBeInTheDocument();
    expect(
      screen.getByText("Enter a valid phone number using numbers and optional +, spaces, parentheses, or hyphens."),
    ).toBeInTheDocument();
    expect(screen.queryByText("validation_error")).not.toBeInTheDocument();
  });

  it("discloses default publication in the business agreement and keeps marketing optional", async () => {
    api.post.mockResolvedValue({ data: { message: "Manager account created successfully" } });
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });
    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });
    await screen.findByText("https://example.test/avery-studio");
    fireEvent.change(screen.getByRole("textbox", { name: /^Email/ }), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByLabelText(/I'm authorized to create and manage/));
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    const publishSwitch = screen.getByRole("switch", { name: "Publish my free website" });
    expect(publishSwitch).toBeChecked();
    expect(publishSwitch).toHaveAccessibleDescription("You can customize or unpublish it anytime.");
    expect(screen.getByRole("checkbox", { name: /I'm authorized to create and manage/ })).toHaveAccessibleName(
      /I understand that my starter website will be publicly available if the website publishing option is enabled\.$/,
    );
    for (const name of ["User Agreement", "Terms of Service", "Data Processing Addendum", "Privacy Policy"]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href");
    }
    expect(screen.getByLabelText(/Email me Schedulaa tips/)).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Create free account" }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledWith("/register", expect.objectContaining({
      agreed_to_terms: true,
      terms_version: "2026.10",
      publish_starter_website: true,
      marketing_consent: false,
      business_name: "Avery Studio",
      password_confirm: "StrongPassword123!",
    }));
    const registrationCall = api.post.mock.calls.find(([url]) => url === "/register");
    expect(registrationCall[1]).not.toHaveProperty("website_design_interest");
  });

  it("keeps website publication independent and sends the selected switch value", async () => {
    api.post.mockResolvedValue({ data: { message: "Manager account created successfully" } });
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });
    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });
    await screen.findByText("https://example.test/avery-studio");
    const publishSwitch = screen.getByRole("switch", { name: "Publish my free website" });
    expect(publishSwitch).toBeChecked();
    fireEvent.click(publishSwitch);
    expect(publishSwitch).not.toBeChecked();
    fireEvent.change(screen.getByRole("textbox", { name: /^Email/ }), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByLabelText(/I'm authorized to create and manage/));
    fireEvent.click(screen.getByRole("button", { name: "Create free account" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/register", expect.objectContaining({
      publish_starter_website: false,
      marketing_consent: false,
    })));
  });

  it("keeps website publication and business consent out of customer registration", async () => {
    api.post.mockResolvedValue({ data: { message: "Customer account created" } });
    render(<Register slugOverride="avery-studio" />);
    await screen.findByRole("heading", { name: "Create your free account" });
    fireEvent.keyDown(screen.getByRole("combobox", { name: /Role/ }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByText("Customer"));
    expect(screen.queryByText(/starter website will be publicly available/)).not.toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Publish my free website" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByRole("textbox", { name: /^Email/ }), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create free account" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/register", expect.objectContaining({
      role: "client",
      company_slug: "avery-studio",
      publish_starter_website: undefined,
      marketing_consent: undefined,
    })));
  });

  it("uses the one entered password for the compatible confirmation payload", async () => {
    api.post.mockResolvedValue({ data: { message: "Manager account created successfully" } });
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });
    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });
    await screen.findByText(/https:\/\/example\.test\/avery-studio/);
    fireEvent.change(screen.getByRole("textbox", { name: /^Email/ }), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByLabelText(/I'm authorized to create and manage/));
    fireEvent.click(screen.getByRole("button", { name: "Create free account" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/register", expect.objectContaining({
      password: "StrongPassword123!",
      password_confirm: "StrongPassword123!",
    })));
    expect(screen.queryByLabelText(/Confirm Password/)).not.toBeInTheDocument();
  });

  it("keeps the suggested website address compact until the owner chooses to edit it", async () => {
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });
    expect(screen.queryByText("Your free website")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });

    expect(await screen.findByText("Your free website")).toBeInTheDocument();
    expect(await screen.findByText("https://example.test/avery-studio")).toBeInTheDocument();
    expect(screen.queryByLabelText("Website address")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("register-slug-edit"));
    const slugInput = await screen.findByDisplayValue("avery-studio");
    fireEvent.change(slugInput, { target: { value: "avery-custom" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio and Co" } });
    expect(slugInput).toHaveValue("avery-custom");
  });

  it("uses accessible examples without permanent business-name or phone helper copy", async () => {
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });

    expect(screen.queryByText("Use your own name if you are a sole proprietor.")).not.toBeInTheDocument();
    expect(screen.queryByText("For example: +1 416 555 0123")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Business example" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Contact number example" })).toBeInTheDocument();
  });

  it("blocks an invalid single password before registration", async () => {
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });
    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });
    await screen.findByText("https://example.test/avery-studio");
    fireEvent.change(screen.getByRole("textbox", { name: /^Email/ }), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "weak" } });
    fireEvent.click(screen.getByLabelText(/I'm authorized to create and manage/));
    fireEvent.click(screen.getByRole("button", { name: "Create free account" }));

    expect(await screen.findByText("Use all of the password requirements shown below.")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalledWith("/register", expect.anything());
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

    expect(await screen.findByText("Promo code accepted!")).toBeInTheDocument();
    expect(screen.getByText(/Your offer will be saved to your account/)).toBeInTheDocument();
    expect(screen.queryByText(/US\$499|\$299|You save/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/I’m interested in professional Website Design setup/)).not.toBeInTheDocument();
    fireEvent.click(accordion);
    expect(await screen.findByText("Code accepted")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/public/website-design/promo/validate", { code: "SAVE200" });
  });

  it("saves a validated promo claim without submitting a legacy interest marker", async () => {
    api.post.mockImplementation((url) => {
      if (url === "/api/public/website-design/promo/validate") {
        return Promise.resolve({ data: { claim: "signed-registration-claim", offer: { promotion_code: "SAVE200" } } });
      }
      if (url === "/register") return Promise.resolve({ data: { message: "Manager account created successfully", website_design_offer_saved: true } });
      return Promise.reject(new Error("unexpected request"));
    });
    renderRegister();
    await screen.findByRole("heading", { name: "Create your free account" });
    fireEvent.click(screen.getByRole("button", { name: /Professional website design & promo code/i }));
    fireEvent.change(screen.getByLabelText("Promo code"), { target: { value: "SAVE200" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Promo code accepted!");
    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: "Avery" } });
    fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: "Taylor" } });
    fireEvent.change(screen.getByLabelText(/Business name/), { target: { value: "Avery Studio" } });
    await screen.findByText("https://example.test/avery-studio");
    fireEvent.change(screen.getByRole("textbox", { name: /^Email/ }), { target: { value: "avery@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: "+1 416 555 0123" } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "StrongPassword123!" } });
    fireEvent.click(screen.getByLabelText(/I'm authorized to create and manage/));
    fireEvent.click(screen.getByRole("button", { name: "Create free account" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/register", expect.objectContaining({ website_design_promo_claim: "signed-registration-claim" })));
    const registrationCall = api.post.mock.calls.find(([url]) => url === "/register");
    expect(registrationCall[1]).not.toHaveProperty("website_design_interest");
  });
});
