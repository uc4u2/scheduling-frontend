import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SettingsAiAssistants from "../SettingsAiAssistants";
import { tenantAssistant } from "../../../utils/api";

const mockStatus = jest.fn();
const mockActivity = jest.fn();

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key, fallback) => fallback || _key,
  }),
}));

jest.mock("../../../utils/api", () => ({
  tenantAssistant: {
    status: (...args) => mockStatus(...args),
    executionPolicy: (...args) => mockPolicy(...args),
    activity: (...args) => mockActivity(...args),
    disconnect: jest.fn(),
    protocolTest: jest.fn(),
  },
}));

describe("SettingsAiAssistants", () => {
  beforeEach(() => {
    mockStatus.mockReset();
    mockActivity.mockReset();
  });

  test("employee connection offers only the personal scope and an owned disconnect", async () => {
    const payload = {
      profile: "employee", enabled: true, eligible: true,
      mcp_url: "https://example.test/mcp/tenant",
      scopes_offered: [{ scope: "employee.schedule.read" }],
      connections: [
        { id: "own", status: "active", owned_by_self: true, reported_client_name: "Personal" },
        { id: "peer", status: "active", owned_by_self: false, reported_client_name: "Peer" },
      ],
    };
    mockStatus.mockResolvedValueOnce(payload).mockResolvedValue({ ...payload, connections: [] });
    render(<SettingsAiAssistants employeeOnly />);
    const copy = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: copy } });
    fireEvent.click(await screen.findByRole("button", { name: /copy connection link/i }));
    await waitFor(() => expect(copy).toHaveBeenCalledWith(payload.mcp_url));
    expect(screen.queryByText("employee.schedule.read")).toBeNull();
    expect(screen.queryByText(/subscription/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /advanced settings/i }));
    expect(await screen.findByText("employee.schedule.read")).toBeVisible();
    delete navigator.clipboard;
    expect(screen.getByText("Personal")).toBeVisible();
    expect(screen.queryByText("Peer")).toBeNull();
    expect(screen.queryByText(/manage your website/i)).toBeNull();
    expect(mockActivity).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    await waitFor(() => expect(tenantAssistant.disconnect).toHaveBeenCalledWith("own"));
    expect(await screen.findByText(/Disconnected. This connection stays off/)).toBeVisible();
    expect(screen.queryByText("Personal")).toBeNull();
  });

  test("employee route fails closed for manager status", async () => {
    mockStatus.mockResolvedValue({ profile: "manager", enabled: true, eligible: true });
    render(<SettingsAiAssistants employeeOnly />);
    expect(await screen.findByText(/not available for this account/i)).toBeVisible();
    expect(mockActivity).not.toHaveBeenCalled();
  });

  test("a paused employee can disconnect without seeing billing or setup", async () => {
    mockStatus.mockResolvedValue({
      enabled: true, profile: "employee", eligible: false, eligibility_reason: "subscription_required",
      connections: [{ id: "own", owned_by_self: true, status: "active", reported_client_name: "Personal" }],
    });
    render(<SettingsAiAssistants employeeOnly />);
    expect(await screen.findByText("Personal")).toBeVisible();
    expect(screen.getByRole("button", { name: "Disconnect" })).toBeVisible();
    expect(screen.queryByText("Upgrade to Starter")).toBeNull();
    expect(screen.queryByText("Copy connection link")).toBeNull();
  });

  test("an expired employee connection never appears authorized", async () => {
    mockStatus.mockResolvedValue({
      profile: "employee", enabled: true, eligible: true, mcp_url: "https://example.test/mcp/tenant",
      scopes_offered: [{ scope: "employee.schedule.read" }],
      connections: [{ id: "own", state: "expired", status: "active", owned_by_self: true }],
    });
    render(<SettingsAiAssistants employeeOnly />);
    expect(await screen.findByText("Expired")).toBeVisible();
    expect(screen.queryByText("Authorized")).toBeNull();
  });

  test("stays closed when the server says the feature is off", async () => {
    mockStatus.mockResolvedValue({ enabled: false });
    render(<SettingsAiAssistants />);
    expect(await screen.findByText(/not available for this account/i)).toBeTruthy();
    expect(screen.queryByText(/Connector URL/i)).toBeNull();
  });

  test("stays closed when an older backend has no route", async () => {
    mockStatus.mockRejectedValue({ response: { status: 404 } });
    render(<SettingsAiAssistants />);
    expect(await screen.findByText(/not available for this account/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Disconnect/i })).toBeNull();
  });

  test("shows the one business and does not treat a local check as provider verification", async () => {
    mockStatus.mockResolvedValue({
      enabled: true,
      eligible: true,
      subscription_status: "active",
      account: { id: 1, display_name: "Ada Owner" },
      business: { id: 4, name: "Salon", timezone: "America/Toronto" },
      permissions: { is_manager: true, is_owner: true, can_manage_integrations: true },
      scopes_offered: [
        { scope: "assistant.whoami", description: "See the connected account" },
        { scope: "customers.read", description: "Find customers and view their name" },
        { scope: "customers.write", description: "Create and update customers" },
      ],
      access_profiles: [
        { key: "read_only", name: "Read-only access", summary: "Read customer names.", scopes: ["assistant.whoami", "customers.read"], requires_reauthorization: false },
        { key: "manager", name: "Manager access", summary: "Request supported manager actions.", scopes: ["assistant.whoami", "customers.read", "customers.write"], requires_reauthorization: true },
      ],
      providers: [
        {
          key: "grok_custom_mcp",
          name: "Grok.com Custom MCP",
          support: "partially_verified",
          summary: "Documented connector.",
        },
      ],
      connections: [
        {
          id: "tcn_123",
          state: "authorized",
          verified: false,
          provider_verified: false,
          reported_client_name: "Example assistant",
          reported_client_name_verified: false,
          account_display_name: "Ada Owner",
          business_name: "Salon",
          owned_by_self: true,
          scopes: ["assistant.whoami", "customers.read"],
          last_successful_assistant_request_at: null,
          local_protocol_checked_at: "2026-10-17T00:00:00Z",
        },
      ],
      mcp_url: "https://example.test/mcp/tenant",
    });
    mockActivity.mockResolvedValue({ items: [] });
    render(<SettingsAiAssistants />);
    expect(await screen.findByText(/Subscription.*Active/i)).toBeTruthy();
    expect(screen.getByText("Example assistant")).toBeVisible();
    expect(screen.queryByText("Manager access")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /advanced settings/i }));
    expect(screen.getAllByText(/Salon/).length).toBeGreaterThan(0);
    expect(screen.getByText(/not yet verified/i)).toBeTruthy();
    expect(screen.getByText("Manager access")).toBeTruthy();
    expect(screen.getByText(/New authorization required/i)).toBeTruthy();
    expect(await screen.findByText(/Granted OAuth scopes/i)).toBeTruthy();
    expect(screen.getByText(/not provider verification/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Manage access" }));
    expect(await screen.findByText(/Choose the access to request/i)).toBeTruthy();
    expect(screen.getByText(/Still missing/i)).toBeTruthy();
    expect(screen.getAllByText(/Create and update customers/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/assistant\.whoami customers\.read customers\.write/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(mockStatus).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockActivity).toHaveBeenCalled());
  });

  test("offers one copy action and a selectable fallback with setup help", async () => {
    mockStatus.mockResolvedValue({
      enabled: true,
      eligible: true,
      account: { id: 1, display_name: "Ada Owner" },
      business: { id: 4, name: "Salon", timezone: "America/Toronto" },
      permissions: { is_manager: true, is_owner: true, can_manage_integrations: true },
      scopes_offered: [],
      access_profiles: [{ key: "manager", name: "Manager access", summary: "Request supported manager actions.", scopes: [], requires_reauthorization: true }],
      connections: [],
      mcp_url: "https://example.test/mcp/tenant",
    });
    mockActivity.mockResolvedValue({ items: [] });
    render(<SettingsAiAssistants />);
    const link = await screen.findByRole("button", { name: /copy connection link/i });
    expect(screen.queryByText("https://example.test/mcp/tenant")).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    fireEvent.click(link);
    expect(await screen.findByText("https://example.test/mcp/tenant")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /setup instructions/i }));
    expect(await screen.findByText(/How AI assistants work with Schedulaa/i)).toBeTruthy();
    expect(screen.getByText(/Start in your assistant/i)).toBeTruthy();
  });

  test("shows an upgrade and preserves disconnect for a paused connection", async () => {
    mockStatus.mockResolvedValue({
      enabled: true, eligible: false, eligibility_reason: "subscription_required", can_manage_connections: true,
      permissions: { is_manager: true, is_owner: true }, mcp_url: null,
      connections: [{ id: "c1", state: "verified", verified: true, owned_by_self: true, account_display_name: "Ada", business_name: "Salon", scopes: [] }],
    });
    render(<SettingsAiAssistants />);
    expect(await screen.findByText("Unlock AI Assistant")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Upgrade to Starter" }).getAttribute("href")).toBe("/manager/settings?tab=billing");
    expect(screen.getByRole("button", { name: "Disconnect" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /copy connection link/i })).toBeNull();
  });

  test("hides connect details for an employee", async () => {
    mockStatus.mockResolvedValue({
      enabled: true,
      eligible: false,
      eligibility_reason: "not_manager",
      permissions: { is_manager: false, is_owner: false, can_manage_integrations: true },
      connections: [],
      mcp_url: null,
    });
    render(<SettingsAiAssistants />);
    expect(await screen.findByText(/cannot use AI Assistant right now/i)).toBeTruthy();
    expect(screen.queryByText(/Connector URL/i)).toBeNull();
  });

  test("keeps connector details closed when OAuth issuer configuration is missing", async () => {
    mockStatus.mockResolvedValue({
      enabled: true,
      eligible: true,
      configuration_error: "issuer_unconfigured",
      account: { id: 1, display_name: "Ada Owner" },
      business: { id: 4, name: "Salon", timezone: "America/Toronto" },
      permissions: { is_manager: true, is_owner: true, can_manage_integrations: true },
      connections: [],
      mcp_url: null,
    });
    render(<SettingsAiAssistants />);
    expect(await screen.findByText(/not configured on this Schedulaa deployment/i)).toBeTruthy();
    expect(screen.queryByText(/Connector URL/i)).toBeNull();
    expect(mockActivity).not.toHaveBeenCalled();
  });

  test("links to human approval when an assistant action is waiting", async () => {
    mockStatus.mockResolvedValue({
      enabled: true,
      eligible: true,
      account: { id: 1, display_name: "Ada Owner" },
      business: { id: 4, name: "Salon", timezone: "America/Toronto" },
      permissions: { is_manager: true, is_owner: true, can_manage_integrations: true },
      scopes_offered: [],
      providers: [],
      connections: [],
      pending_approval_count: 1,
      mcp_url: "https://example.test/mcp/tenant",
    });
    mockActivity.mockResolvedValue({ items: [] });
    render(<SettingsAiAssistants />);
    const link = await screen.findByRole("link", { name: /waiting for you/i });
    expect(link.getAttribute("href")).toBe("/manager/ai-assistant-approvals");
  });
});


test.each([false, true])("employee review follows the current server decision (%s)", async (allowed) => {
  mockStatus.mockResolvedValue({
    enabled: true, profile: "employee", eligible: true, mcp_url: "https://example.test/mcp/tenant",
    scopes_offered: [{ scope: "employee.schedule.read" }],
    connections: [], can_review_ai_approvals: allowed, pending_approval_count: 1,
  });
  render(<SettingsAiAssistants employeeOnly />);
  expect(await screen.findByRole("button", { name: /copy connection link/i })).toBeVisible();
  const links = screen.queryAllByRole("link", { name: /employeeReview/ });
  expect(links).toHaveLength(allowed ? 1 : 0);
  expect(links.map(link => link.getAttribute("href"))).toEqual(allowed ? ["/employee/ai-assistant-approvals"] : []);
});

test("a new write option does not grant it to an existing read-only connection", async () => {
  mockStatus.mockResolvedValue({
    enabled: true, profile: "employee", eligible: true, mcp_url: "https://example.test/mcp/tenant",
    scopes_offered: [{ scope: "employee.schedule.read" }, { scope: "employee.availability.write" }],
    connections: [{ id: "own", status: "active", owned_by_self: true, scopes: ["employee.schedule.read"] }],
  });
  render(<SettingsAiAssistants employeeOnly />);
  expect(await screen.findByText("settings.aiAssistants.employeeReadOnly")).toBeVisible();
  expect(screen.queryByRole("link", { name: /employeeReview/ })).toBeNull();
  expect(mockActivity).not.toHaveBeenCalled();
});


const mockPolicy = jest.fn();
test("a manager can enable and immediately disable only their own connection", async () => {
  const automatic = { enabled: false, can_disable: true, version: null, tools: [],
    options: [{ key: "scheduling", label: "Employee scheduling", actions: [{ tool: "shifts_assign", description: "Assign shifts", scopes: ["workforce.write"] }] }] };
  mockActivity.mockResolvedValue({ items: [] });
  const own = { id: "own", status: "active", state: "authorized", owned_by_self: true, reported_client_name: "Grok", automatic };
  mockStatus.mockResolvedValue({ enabled: true, eligible: true, can_manage_connections: true,
    profile: "manager", permissions: { is_manager: true }, mcp_url: "https://example.test/mcp/tenant", connections: [own] });
  mockPolicy.mockResolvedValueOnce({ ...own, automatic: { ...automatic, enabled: true, tools: ["shifts_assign"] } })
    .mockResolvedValueOnce(own);
  render(<SettingsAiAssistants />);
  fireEvent.click(await screen.findByRole("button", { name: "Set up automatic execution" }));
  fireEvent.click(screen.getByRole("checkbox", { name: /automatically without additional approval/ }));
  const save = screen.getByRole("button", { name: "Save automatic execution" });
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox", { name: /accept responsibility/ }));
  fireEvent.click(save);
  fireEvent.click(await screen.findByRole("button", { name: "Disable automatic execution" }));
  expect(mockPolicy).toHaveBeenLastCalledWith("own", { enabled: false });
  expect(await screen.findByRole("button", { name: "Set up automatic execution" })).toBeTruthy();
});

test("access recovery identifies only an owned connection and never changes its grant", async () => {
  window.history.replaceState(null, "", "/manager/settings?tab=ai-assistants&connection=owned&access=bookings.read");
  mockStatus.mockResolvedValue({
    profile: "manager", enabled: true, eligible: true, permissions: { is_owner: true },
    mcp_url: "https://example.test/mcp/tenant",
    manager_presets: { daily: ["bookings.read"], full: ["bookings.read"], owner: true },
    connections: [{
      id: "owned", owned_by_self: true, reported_client_name: "Grok", account_display_name: "Alex",
      scopes: [], state: "verified", access: {
        matching_preset: "Custom access", areas: [{ name: "Appointments", connected: false }],
        capabilities: [{ area: "Appointments", key: "bookings.read", name: "Appointment lookup",
          status: "renewal_required", additional_access: ["Appointment lookup", "Customer names"] }],
      },
    }],
  });
  mockActivity.mockResolvedValue([]);
  render(<SettingsAiAssistants />);
  expect(await screen.findByRole("dialog")).toHaveTextContent("Appointment lookup requires additional access");
  expect(screen.getByRole("radio", { name: /Custom Access/ })).toBeChecked();
  expect(tenantAssistant.disconnect).not.toHaveBeenCalled();
  window.history.replaceState(null, "", "/");
});
