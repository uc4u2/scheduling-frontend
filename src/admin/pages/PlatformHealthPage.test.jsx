import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PlatformHealthPage from "./PlatformHealthPage";

const mockGet = jest.fn();
const mockPut = jest.fn();
let mockAdmin;
jest.mock("react-router-dom", () => ({
  useOutletContext: () => ({ admin: mockAdmin, emailHealth: { operational_status: "healthy" } }),
  Navigate: ({ to }) => <div>{to}</div>,
  Link: ({ to, children }) => <a href={to}>{children}</a>,
}), { virtual: true });
jest.mock("../../api/platformAdminApi", () => ({ get: (...args) => mockGet(...args), put: (...args) => mockPut(...args) }));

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
    marketing: { worker: "intentionally_inactive", historical_growth: true, isolated_pending: false },
  } });
  render(<PlatformHealthPage />);
  expect(await screen.findByText(/Historical marketing queue grew/)).toBeInTheDocument();
  expect(screen.getByText(/Marketing Worker intentionally inactive/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Background Jobs" }));
  expect(screen.getByRole("table", { name: "Broker queue depths" })).toBeInTheDocument();
  expect(screen.getByText(/12 entries/)).toBeInTheDocument();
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


it("blocks inactive owners and keeps financial figures restricted for administrators", async () => {
  mockAdmin.is_active = false;
  const { unmount } = render(<PlatformHealthPage />);
  expect(screen.getByText("/admin/search")).toBeInTheDocument();
  expect(mockGet).not.toHaveBeenCalled();
  unmount();
  mockAdmin = { role: "platform_admin", is_active: true };
  mockGet.mockResolvedValue({ data: {
    jobs: { worker: {}, beat: {} }, queues: [], marketing: {}, costs: { source: "restricted" },
    monitoring: "stale", incidents: [], infrastructure: { status: "stale", services: [] },
  } });
  render(<PlatformHealthPage />);
  expect(await screen.findByText(/Collection is stale/)).toBeInTheDocument();
  expect(screen.getByText("Current count unavailable")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Costs & Efficiency" }));
  expect(screen.getByText(/require platform owner access/)).toBeInTheDocument();
});

it("prioritizes critical incidents and changes the history window", async () => {
  mockGet.mockResolvedValue({ data: {
    jobs: { worker: {}, beat: {} }, queues: [], marketing: {}, monitoring: "available",
    incidents: [{ code: "email", severity: "warning", service: "Email" },
      { code: "worker", severity: "critical", service: "Worker", detail: "Missing heartbeat" }],
    infrastructure: { status: "available", services: [], windows: ["1h", "24h", "7d"] },
  } });
  render(<PlatformHealthPage />);
  expect(await screen.findByText("Critical")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View incidents" }));
  expect(screen.getByRole("tab", { name: "Incidents" })).toHaveAttribute("aria-selected", "true");
  fireEvent.click(screen.getByRole("tab", { name: "Infrastructure" }));
  expect(screen.getByRole("button", { name: "30 days" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "24 hours" }));
  expect(mockGet).toHaveBeenLastCalledWith("/operations/platform-health", expect.objectContaining({ params: { window: "24h" } }));
  await screen.findByRole("button", { name: "Refresh" });
  await waitFor(() => expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled());
});


it.each([
  ["unconfigured", "available", "Core services healthy", "Infrastructure monitoring incomplete"],
  ["partial", "available", "Core services healthy", "Infrastructure monitoring incomplete"],
  ["unconfigured", "unknown", "Unknown", "Incomplete monitoring"],
])("distinguishes provider %s and Redis %s", async (provider, redis, expected, detail) => {
  mockGet.mockResolvedValue({ data: {
    monitoring: "available", redis, database: "available",
    jobs: { worker: { status: "healthy" }, beat: { status: "healthy" } },
    queues: [{ name: "celery", depth: 0 }], marketing: {}, incidents: [],
    infrastructure: { status: provider, services: [] },
  } });
  render(<PlatformHealthPage />);
  expect((await screen.findAllByText(expected)).length).toBeGreaterThan(0);
  expect(screen.getByText(detail)).toBeInTheDocument();
});


it("separates incident availability from optional infrastructure coverage", async () => {
  mockGet.mockResolvedValue({ data: {
    monitoring: "available", redis: "available", database: "available",
    jobs: { worker: { status: "healthy" }, beat: { status: "healthy" } },
    queues: [{ name: "celery", depth: 0 }], marketing: {}, incidents: [],
    infrastructure: { status: "unconfigured", services: [] },
  } });
  render(<PlatformHealthPage />);
  await screen.findByText("Core services healthy");
  fireEvent.click(screen.getByRole("tab", { name: "Incidents" }));
  expect(screen.getByText("No active incidents in the sampled checks.")).toBeInTheDocument();
});

it("lets the owner save a recurring budget without provisioning services", async () => {
  mockGet.mockResolvedValue({ data: {
    monitoring: "available", jobs: { worker: {}, beat: {} }, queues: [], marketing: {}, incidents: [],
    costs: { settings: { version: 2, fixed_total_usd: 100, variable_budget_usd: 12 }, services: {} },
  } });
  mockPut.mockResolvedValue({ data: { settings: { version: 3 } } });
  render(<PlatformHealthPage />);
  fireEvent.click(screen.getByRole("tab", { name: "Costs & Efficiency" }));
  fireEvent.click(await screen.findByText("Edit hosting estimates"));
  fireEvent.click(screen.getByText("Save estimates"));
  await screen.findByText(/Saved. The next collection/);
  expect(mockPut).toHaveBeenCalledWith("/operations/platform-health/finance",
    { version: 2, fixed_total_usd: "100", variable_budget_usd: "12" }, expect.anything());
});
