import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import PlatformHealthPage from "./PlatformHealthPage";

const mockGet = jest.fn();
let mockAdmin;
jest.mock("react-router-dom", () => ({
  useOutletContext: () => ({ admin: mockAdmin, emailHealth: { operational_status: "healthy" } }),
  Navigate: ({ to }) => <div>{to}</div>,
  Link: ({ to, children }) => <a href={to}>{children}</a>,
}), { virtual: true });
jest.mock("../../api/platformAdminApi", () => ({ get: (...args) => mockGet(...args) }));

beforeEach(() => {
  mockGet.mockReset();
  mockAdmin = { role: "platform_owner", is_active: true };
});

it.each(["platform_support", "employee", "sales_rep"])("blocks %s before fetching data", role => {
  mockAdmin.role = role;
  render(<PlatformHealthPage />);
  expect(screen.getByText("/admin/search")).toBeInTheDocument();
  expect(mockGet).not.toHaveBeenCalled();
});

it("keeps unavailable data distinct from zero", async () => {
  mockGet.mockRejectedValue(new Error("Offline"));
  render(<PlatformHealthPage />);
  expect(await screen.findByText("Operational data unavailable.")).toBeInTheDocument();
  expect(screen.getAllByText("Unknown").length).toBeGreaterThan(0);
});

it("renders historical growth separately from intentional worker dormancy", async () => {
  mockAdmin.role = "platform_admin";
  mockGet.mockResolvedValue({ data: {
    observed_at: "2026-12-27T20:00:00Z",
    jobs: { worker: { status: "healthy", age_seconds: 1 }, beat: { status: "stale", age_seconds: 95 } },
    queues: [{ name: "tenant-marketing", depth: 12, change: 1 }],
    marketing: { historical_growth: true, isolated_pending: false },
  } });
  render(<PlatformHealthPage />);
  expect(await screen.findByText(/Historical marketing queue grew/)).toBeInTheDocument();
  expect(screen.getByText(/Marketing Worker intentionally inactive/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Background Jobs" }));
  expect(screen.getByRole("table", { name: "Broker queue depths" })).toBeInTheDocument();
  expect(screen.getByText("12")).toBeInTheDocument();
});

it("uses explicit timezone labels and switches financial units", async () => {
  mockGet.mockResolvedValue({ data: {
    observed_at: "2026-12-27T20:00:00Z",
    jobs: { worker: { status: "healthy", age_seconds: 1 }, beat: { status: "healthy", age_seconds: 1 } },
    queues: [], marketing: {}, incidents: [],
    infrastructure: { status: "available", services: [] },
    costs: { source: "manual_estimate", forecast: 100, cad_per_usd: 1.35 },
  } });
  render(<PlatformHealthPage />);
  expect(await screen.findByText(/Last sample/)).toHaveTextContent(Intl.DateTimeFormat().resolvedOptions().timeZone);
  fireEvent.click(screen.getByRole("tab", { name: "Costs & Efficiency" }));
  expect(screen.getByText("USD 100.00")).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByLabelText("Display currency"));
  fireEvent.click(await screen.findByRole("option", { name: "CAD" }));
  expect(screen.getByText("CAD 135.00")).toBeInTheDocument();
});

it("does not poll from a hidden dashboard", () => {
  const visibility = jest.spyOn(document, "hidden", "get").mockReturnValue(true);
  render(<PlatformHealthPage />);
  expect(mockGet).not.toHaveBeenCalled();
  visibility.mockRestore();
});
