import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import ManagerTicketsView from "./ManagerTicketsView";

const mockApiGet = jest.fn();
const mockApiPost = jest.fn();
let mockLocationSearch = "";

jest.mock("react-router-dom", () => ({
  useLocation: () => ({ search: mockLocationSearch }),
}), { virtual: true });

jest.mock("../../../utils/api", () => ({
  __esModule: true,
  default: {
    get: (...args) => mockApiGet(...args),
    post: (...args) => mockApiPost(...args),
    delete: jest.fn(),
  },
}));

describe("ManagerTicketsView", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocationSearch = "";
    mockApiGet.mockResolvedValue({ data: { tickets: [] } });
  });

  test("explains why a ticket with no description was not submitted", async () => {
    render(<ManagerTicketsView />);

    fireEvent.click(screen.getByRole("button", { name: "Create Ticket" }));

    expect(
      await screen.findByText("Describe what you need help with before creating the ticket.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Describe the issue/)).toHaveAttribute("aria-invalid", "true");
    expect(mockApiPost).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Describe the issue/), {
      target: { value: "Please add a downloadable product." },
    });

    await waitFor(() => {
      expect(
        screen.queryByText("Describe what you need help with before creating the ticket.")
      ).not.toBeInTheDocument();
    });
  });

  test("waits for the webhook-confirmed design ticket instead of trusting the return URL", async () => {
    mockLocationSearch = "?wd=success&session_id=cs_website_design_return_123";
    mockApiGet.mockImplementation((url) => {
      if (String(url).includes("website-design/confirmation")) {
        return Promise.resolve({ data: { status: "confirmed", ticket: { id: 44 } } });
      }
      if (String(url).includes("/api/support/tickets/44")) {
        return Promise.resolve({ data: { id: 44, messages: [] } });
      }
      return Promise.resolve({ data: { tickets: [{ id: 44, type: "website_design", subject: "website", status: "new" }] } });
    });

    render(<ManagerTicketsView />);

    expect(await screen.findByText("Payment confirmed. Your Website Design request is ready.")).toBeInTheDocument();
    expect(mockApiGet).toHaveBeenCalledWith(
      "/api/manager/website-design/confirmation",
      { params: { session_id: "cs_website_design_return_123" } }
    );
  });
});
