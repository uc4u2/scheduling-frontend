import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";

import SearchPage from "./SearchPage";

const mockGet = jest.fn();

jest.mock("../../api/platformAdminApi", () => ({
  __esModule: true,
  default: {
    get: (...args) => mockGet(...args),
    post: jest.fn(),
  },
}));

jest.mock("../../utils/timezone", () => ({
  getUserTimezone: () => "America/Toronto",
}));

const renderPage = () => render(
  <MemoryRouter>
    <ThemeProvider theme={createTheme()}>
      <SearchPage />
    </ThemeProvider>
  </MemoryRouter>
);

describe("SearchPage timestamp display", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue({
      data: {
        tenants: [{
          id: 7,
          name: "Anchorage Studio",
          slug: "anchorage-studio",
          email: "owner@example.test",
          created_at: "2026-01-01T01:00:00+00:00",
          last_booking_at: "2026-03-08T07:00:00+00:00",
        }],
      },
    });
  });

  it("uses the viewer timezone for search timestamp rendering and filtering", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /search \+ filters/i }));

    await waitFor(() => expect(mockGet).toHaveBeenCalledWith("/tenants", {
      params: expect.objectContaining({ viewer_timezone: "America/Toronto" }),
    }));
    expect(await screen.findByText(/Dec 31, 2025/)).toBeInTheDocument();
  });
});
