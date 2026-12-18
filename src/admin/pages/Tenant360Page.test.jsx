import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";

import Tenant360Page from "./Tenant360Page";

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

const tenant = {
  id: 7,
  name: "Anchorage Studio",
  slug: "anchorage-studio",
  timezone: "America/Anchorage",
  account_status: "active",
  platform_marketing_consent: {
    status: "subscribed",
    consented_at: "2026-01-01T01:00:00+00:00",
  },
  primary_owner_activation: {
    state: "active",
    invited_at: "2026-01-01T01:00:00+00:00",
    completed_at: "2026-01-02T01:00:00+00:00",
    agreement_accepted_at: "2026-01-02T01:00:00+00:00",
  },
  website: {},
  entitlements: {},
  stats: {},
};

const renderPage = () => render(
  <MemoryRouter initialEntries={["/admin/tenants/7"]}>
    <ThemeProvider theme={createTheme()}>
      <Routes>
        <Route path="/admin/tenants/:companyId" element={<Tenant360Page />} />
      </Routes>
    </ThemeProvider>
  </MemoryRouter>
);

describe("Tenant360Page timezone presentation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockImplementation((path) => {
      if (path === "/tenants/7") return Promise.resolve({ data: tenant });
      if (path === "/tenants/7/users") return Promise.resolve({ data: { users: [] } });
      if (path === "/tenants/7/billing/subscription") return Promise.resolve({ data: {} });
      if (path === "/tenants/7/billing/events") return Promise.resolve({ data: { events: [], risk_events: [] } });
      if (path === "/tenants/7/notes") return Promise.resolve({ data: { notes: [] } });
      return Promise.resolve({ data: {} });
    });
  });

  it("separates the business timezone from viewer-local operational timestamps", async () => {
    renderPage();
    expect(await screen.findByText(/Business timezone: America\/Anchorage/)).toBeInTheDocument();
    expect(screen.getByText(/Displayed times: America\/Toronto/)).toBeInTheDocument();
    expect(await screen.findByText(/Dec 31, 2025/)).toBeInTheDocument();
    expect(screen.getByText("Primary owner activation")).toBeInTheDocument();
    expect(screen.getByText("Marketing consent")).toBeInTheDocument();
  });
});
