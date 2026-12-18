import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import OwnerActivationPage from "./OwnerActivationPage";
import api from "./utils/api";

jest.mock("react-router-dom", () => {
  const ReactModule = require("react");
  return {
    Link: ReactModule.forwardRef(({ children, ...props }, ref) => <a ref={ref} {...props}>{children}</a>),
    useNavigate: () => jest.fn(),
  };
}, { virtual: true });

jest.mock("./utils/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

describe("OwnerActivationPage", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/activate-owner#token=single-use-token");
    const activationResponse = { data: {
      first_name: "Avery",
      business_name: "Avery Studio",
      agreement: {
        version: "2026.10",
        documents: [
          { key: "user_agreement", url: "https://www.schedulaa.com/en/user-agreement" },
          { key: "terms", url: "https://www.schedulaa.com/en/terms" },
          { key: "data_processing", url: "https://www.schedulaa.com/en/data-processing" },
          { key: "privacy", url: "https://www.schedulaa.com/en/privacy" },
        ],
      },
    } };
    api.post
      .mockResolvedValueOnce(activationResponse)
      .mockResolvedValue({ data: { message: "Your account is active." } });
  });

  it("requires personal agreement acceptance and posts the supplied version", async () => {
    render(<OwnerActivationPage />);
    await screen.findByText(/Welcome, Avery/);
    fireEvent.change(screen.getByLabelText(/Choose a password/), { target: { value: "ActivatedPass123!" } });
    fireEvent.change(screen.getByLabelText(/Confirm password/), { target: { value: "ActivatedPass123!" } });
    expect(screen.getByRole("button", { name: "Activate my account" })).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/I confirm that I am authorized to create and manage this business account/i));
    fireEvent.click(screen.getByRole("button", { name: "Activate my account" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/owner-activation/complete", expect.objectContaining({
      token: "single-use-token",
      agreed_to_terms: true,
      terms_version: "2026.10",
    }), expect.any(Object)));
  });
});
