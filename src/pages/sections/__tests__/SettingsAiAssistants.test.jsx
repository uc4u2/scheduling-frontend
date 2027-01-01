import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import mockEn from "../../../locales/en/common.json";
import SettingsAiAssistants from "../SettingsAiAssistants";
import { PendingApprovalContext } from "../../../components/manager/usePendingApprovalCount";
import { tenantAssistant } from "../../../utils/api";

const mockStatus = jest.fn();
const mockActivity = jest.fn();

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, fallback) => {
      if (!key.startsWith("settings.aiAssistants.guide.") && key !== "settings.aiAssistants.copyLink") {
        return fallback || key;
      }
      const value = key.split(".").reduce((obj, part) => obj[part], mockEn);
      return typeof value === "string" ? value.replace(/{{(\w+)}}/g, (_, name) => fallback?.[name]) : value;
    },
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

  test("entering from website setup opens the existing provider guide and refreshes to a prompt", async () => {
    const initial = {
      enabled: true, eligible: true, profile: "manager", can_manage_connections: true,
      permissions: { is_manager: true }, mcp_url: "https://example.test/mcp/tenant",
      website_discovery: { ready: true, private_pages: true, landing: true }, connections: [],
    };
    mockStatus.mockResolvedValueOnce(initial).mockResolvedValue({
      ...initial, connections: [{ id: "own", owned_by_self: true, state: "authorized",
        reported_client_name: "Muse", usable_tools: ["website_design_capabilities", "website_pages_list",
          "website_preview", "website_create_draft"] }],
    });
    mockActivity.mockResolvedValue({ items: [] });
    const { rerender } = render(<SettingsAiAssistants />);
    await screen.findByText("No assistants connected");
    rerender(<SettingsAiAssistants websiteStart />);
    await screen.findByText(mockEn.settings.aiAssistants.guide.choose);
    fireEvent.click(screen.getByRole("button", { name: /Muse/ }));
    fireEvent.click(screen.getByRole("button", { name: mockEn.settings.aiAssistants.guide.refresh }));
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveTextContent("Create a landing page"));
    expect(mockPolicy).not.toHaveBeenCalled();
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
    fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
    expect(await screen.findByText(/Subscription.*active/i)).toBeTruthy();

    expect(screen.queryByText("Manager access")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /advanced settings/i }));
    expect(screen.getAllByText(/Salon/).length).toBeGreaterThan(0);

    expect(screen.getByText("Manager access")).toBeTruthy();
    expect(screen.getByText(/New authorization required/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Connected Assistants" }));
    expect(screen.getByText("Example assistant")).toBeVisible();
    expect(screen.getByText(/not yet verified/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Manage / }));
    fireEvent.click(screen.getByRole("button", { name: /advanced settings/i }));
    expect(await screen.findByText(/Granted OAuth scopes/i)).toBeTruthy();
    expect(screen.getByText(/not provider verification/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Update Access" }));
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
    fireEvent.click(await screen.findByRole("button", { name: "Connect Assistant" }));
    const link = await screen.findByRole("button", { name: /copy connection link/i });
    expect(screen.queryByText("https://example.test/mcp/tenant")).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    fireEvent.click(link);
    expect(await screen.findByText("https://example.test/mcp/tenant")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /setup instructions/i }));
    expect(await screen.findByText("Which AI assistant would you like to connect?")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Cursor Desktop/ }));
    fireEvent.click(screen.getByRole("button", { name: "Copy Cursor configuration" }));
    expect(await screen.findByText("Select and copy the text below.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Back to setup" }));
    expect(await screen.findByRole("button", { name: /setup instructions/i })).toBeVisible();
  });

  test("copies guide prompts and configuration without changing the connection", async () => {
    mockPolicy.mockClear();
    const url = "https://example.test/mcp/tenant";
    const copy = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: copy } });
    mockStatus.mockResolvedValue({
      enabled: true, eligible: true, profile: "manager", permissions: { is_manager: true }, mcp_url: url,
      connections: [{
        id: "current", state: "authorized", owned_by_self: true, reported_client_name: "Cursor",
        last_mcp_initialized_at: "2026-12-30T12:00:00Z", usable_tools: ["bookings_list"],
        access: { areas: [{ name: "Website", connected: false }], capabilities: [
          { name: "Manage bookings", status: "renewal_required" },
        ] },
        automatic: { actions: [{ label: "Employee scheduling", description: "Assign shifts", tool: "shifts_assign", mode: "always" }] },
      }],
    });
    mockActivity.mockResolvedValue({ items: [] });
    try {
      render(<SettingsAiAssistants />);
      fireEvent.click(await screen.findByRole("button", { name: "How to connect" }));
      fireEvent.click(screen.getByRole("button", { name: /Cursor Desktop/ }));
      fireEvent.click(screen.getByRole("button", { name: "Copy Cursor configuration" }));
      await screen.findByText("Copied");
      expect(JSON.parse(copy.mock.calls[0][0])).toEqual({ mcpServers: { "Schedulaa-Manager": { url } } });
      fireEvent.click(screen.getByText("Connection status"));
      expect(screen.getByText(/Initialized ·/)).not.toHaveTextContent("No record");
      expect(screen.getByText(/Last tool list request ·/)).toHaveTextContent("No record");
      expect(screen.getByText(/Last request ·/)).toHaveTextContent("No record");
      expect(screen.getByText("Areas without access · Website")).toBeVisible();
      expect(screen.getByText("Always allow · Assign shifts")).toBeVisible();
      fireEvent.click(screen.getByText(/Update Access · 1 more/));
      expect(screen.getByText("Manage bookings")).toBeVisible();
      fireEvent.click(screen.getByText("Try your first command"));
      const prompts = screen.getAllByRole("button", { name: "Copy" });
      expect(prompts).toHaveLength(13);
      fireEvent.click(prompts[0]);
      await waitFor(() => expect(screen.getAllByText("Copied")).toHaveLength(2));
      expect(copy).toHaveBeenLastCalledWith(mockEn.settings.aiAssistants.guide.reads[0]);
      expect(mockStatus).toHaveBeenCalledTimes(1);
      expect(mockPolicy).not.toHaveBeenCalled();
    } finally {
      delete navigator.clipboard;
    }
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
    fireEvent.click(screen.getByRole("button", { name: /^Manage / }));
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

  test("a live count overrides the initial status and clears the notice at zero", async () => {
    mockStatus.mockResolvedValue({ enabled: true, eligible: true, profile: "manager",
      connections: [], pending_approval_count: 2, permissions: { is_manager: true } });
    mockActivity.mockResolvedValue({ items: [] });
    const view = render(<PendingApprovalContext.Provider value={4}><SettingsAiAssistants /></PendingApprovalContext.Provider>);
    expect(await screen.findByText("4 requests need your approval")).toBeVisible();
    view.rerender(<PendingApprovalContext.Provider value={0}><SettingsAiAssistants /></PendingApprovalContext.Provider>);
    expect(screen.queryByRole("link", { name: "Review requests" })).not.toBeInTheDocument();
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
    const link = await screen.findByRole("link", { name: /Review requests/i });
    expect(link.getAttribute("href")).toBe("/manager/ai-assistant-approvals");
    expect(screen.getByText("1 request needs your approval")).toBeVisible();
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
  fireEvent.click(await screen.findByRole("button", { name: /^Manage / }));
  fireEvent.click(await screen.findByRole("button", { name: "Set up automatic execution" }));
  fireEvent.click(screen.getByRole("radio", { name: "Customize automatic permissions" }));
  const assign = screen.getByRole("checkbox", { name: "Assign shifts" });
  expect(assign).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: /accept responsibility/ })).toBeDisabled();
  fireEvent.click(assign);
  const save = screen.getByRole("button", { name: "Save automatic execution" });
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox", { name: /accept responsibility/ }));
  fireEvent.click(save);
  fireEvent.click(await screen.findByRole("button", { name: "Disable automatic execution" }));
  expect(mockPolicy).toHaveBeenLastCalledWith("own", { enabled: false });
  expect(await screen.findByRole("button", { name: "Set up automatic execution" })).toBeTruthy();
});

test("existing automatic permissions are preserved without adding newly eligible email or note actions", async () => {
  const automatic = {
    enabled: true, version: "v1", tools: ["shifts_assign"], can_disable: true,
    options: [
      { key: "customer_email", label: "Customer email", actions: [{ tool: "client_email_send", description: "Send individual emails" }] },
      { key: "customer_notes", label: "Customer notes", actions: [{ tool: "client_notes_add", description: "Add internal notes" }] },
      { key: "scheduling", label: "Scheduling", actions: [{ tool: "shifts_assign", description: "Assign shifts" }] },
    ],
  };
  const own = { id: "own", status: "active", state: "authorized", owned_by_self: true, automatic };
  mockActivity.mockResolvedValue({ items: [] });
  mockStatus.mockResolvedValue({ enabled: true, eligible: true, can_manage_connections: true,
    profile: "manager", permissions: { is_manager: true }, mcp_url: "https://example.test/mcp/tenant", connections: [own] });
  mockPolicy.mockResolvedValue(own);
  render(<SettingsAiAssistants />);
  fireEvent.click(await screen.findByRole("button", { name: /^Manage / }));
  fireEvent.click(await screen.findByRole("button", { name: "Change automatic execution" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Current setting · Automatic execution enabled");
  expect(screen.getByRole("dialog")).toHaveTextContent("Proposed setting");
  expect(screen.getByRole("radio", { name: "Customize automatic permissions" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: /accept responsibility/ })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Save automatic execution" })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: "Assign shifts" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Send individual emails" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Add internal notes" })).not.toBeChecked();
  expect(screen.getByText(/queues each email/)).toBeVisible();
  fireEvent.click(screen.getByRole("checkbox", { name: "Send individual emails" }));
  fireEvent.click(screen.getByRole("checkbox", { name: /accept responsibility/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save automatic execution" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(mockPolicy).toHaveBeenLastCalledWith("own", {
    enabled: true, tools: ["shifts_assign", "client_email_send"], acknowledged: true, version: "v1",
  });
});

test("editing review mode is reversible until saved and the overflow disconnect targets the correct connector", async () => {
  mockPolicy.mockReset();
  tenantAssistant.disconnect.mockReset().mockResolvedValue({});
  mockActivity.mockResolvedValue({ items: [] });
  const connection = {
    id: "grok", status: "active", state: "verified", owned_by_self: true, reported_client_name: "Grok",
    automatic: {
      enabled: true, version: "v2", can_disable: true, tools: ["shifts_assign"],
      options: [{ key: "scheduling", label: "Scheduling", actions: [{ tool: "shifts_assign", description: "Assign shifts" }] }],
    },
  };
  mockStatus.mockResolvedValue({ enabled: true, eligible: true, profile: "manager", permissions: { is_manager: true },
    mcp_url: "https://example.test/mcp/tenant", connections: [connection, { ...connection, id: "other", reported_client_name: "ChatGPT" }] });
  render(<SettingsAiAssistants />);
  fireEvent.click((await screen.findAllByRole("button", { name: /^Manage / }))[0]);
  fireEvent.click(screen.getByRole("button", { name: "Change automatic execution" }));
  fireEvent.click(screen.getByRole("radio", { name: "Ask before making changes" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Current setting · Automatic execution enabled");
  expect(screen.getByRole("radio", { name: "Ask before making changes" })).toBeChecked();
  expect(screen.getByRole("button", { name: "Save review mode" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(mockPolicy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "More actions for ChatGPT" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Disconnect" }));
  await waitFor(() => expect(tenantAssistant.disconnect).toHaveBeenCalledWith("other"));
  expect(await screen.findByText(/Disconnected. This connection stays off/)).toBeVisible();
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
  expect(screen.getByRole("radio", { name: /Customize permissions/ })).toBeChecked();
  expect(tenantAssistant.disconnect).not.toHaveBeenCalled();
  window.history.replaceState(null, "", "/");
});


test("action permissions can be granted, revoked and reset independently", async () => {
  const action = { tool: "client_notes_add", label: "Internal notes", category: "Customers",
    description: "Add short notes.", can_enable: true };
  const connection = (mode, version) => ({
    id: "own", owned_by_self: true, state: "authorized", reported_client_name: "Grok",
    automatic: { version, actions: [{ ...action, mode }], history: [
      { label: action.label, manager_name: "Morgan", mode, changed_at: "2026-12-01T10:00:00Z" },
    ] },
  });
  mockActivity.mockResolvedValue({ items: [] });
  mockStatus.mockResolvedValue({ enabled: true, eligible: true, can_manage_connections: true,
    profile: "manager", permissions: { is_manager: true }, mcp_url: "https://example.test/mcp/tenant",
    connections: [connection("ask", "v1")] });
  mockPolicy.mockReset().mockResolvedValueOnce(connection("always", "v2"))
    .mockResolvedValueOnce(connection("ask", "v3")).mockResolvedValueOnce(connection("disabled", "v4"))
    .mockResolvedValueOnce(connection("ask", "v5"));
  render(<SettingsAiAssistants />);
  fireEvent.click(await screen.findByRole("button", { name: /^Manage / }));
  fireEvent.click(await screen.findByText("Action permissions"));
  fireEvent.click(screen.getByRole("radio", { name: "Always allow" }));
  expect(screen.getByRole("button", { name: "Always allow" })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: /future changes/ }));
  fireEvent.click(screen.getByRole("button", { name: "Always allow" }));
  fireEvent.click(await screen.findByRole("button", { name: "Revoke permission" }));
  expect(mockPolicy).toHaveBeenLastCalledWith("own", {
    action: action.tool, mode: "always", acknowledged: true, version: "v1",
  });
  fireEvent.click(screen.getByRole("button", { name: "Ask every time" }));
  await waitFor(() => expect(screen.getByRole("radio", { name: "Ask every time" })).toBeChecked());
  expect(mockPolicy).toHaveBeenLastCalledWith("own", { action: action.tool, mode: "ask", version: "v2" });
  fireEvent.click(screen.getByRole("radio", { name: "Disabled" }));
  fireEvent.click(await screen.findByRole("button", { name: "Reset all action permissions" }));
  expect(mockPolicy).toHaveBeenLastCalledWith("own", { action: action.tool, mode: "disabled", version: "v3" });
  fireEvent.click(screen.getByRole("button", { name: "Reset all" }));
  await waitFor(() => expect(screen.getByRole("radio", { name: "Ask every time" })).toBeChecked());
  expect(mockPolicy).toHaveBeenLastCalledWith("own", { reset: true, version: "v4" });
  fireEvent.click(screen.getByText("Authorization history"));
  expect(screen.getByText(/Morgan/)).toBeVisible();
});


test("business preset omits disabled actions and requires separate website authorization", async () => {
  const options = [
    ["scheduling", "shifts_assign", "Assign shifts"],
    ["customer_email", "client_email_send", "Send a customer email"],
    ["customer_notes", "client_notes_add", "Add a note"],
    ["website_drafts", "website_edit", "Edit drafts"],
    ["website_publish", "website_publish", "Publish website"],
    ["website_global", "website_global", "Change site-wide settings"],
  ].map(([key, tool, description]) => ({ key, label: key, actions: [{ tool, description }] }));
  const actions = options.map(({ key, actions: [action] }) => ({
    ...action, category: key, label: action.description, can_enable: true,
    mode: key === "customer_notes" ? "disabled" : "ask",
  }));
  const own = { id: "own", owned_by_self: true, state: "authorized", reported_client_name: "Grok",
    automatic: { enabled: false, options, actions, tools: [], version: "v3" } };
  mockActivity.mockResolvedValue({ items: [] });
  mockStatus.mockResolvedValue({ enabled: true, eligible: true, profile: "manager", permissions: { is_manager: true },
    mcp_url: "https://example.test/mcp/tenant", connections: [own] });
  mockPolicy.mockReset().mockResolvedValue(own);
  render(<SettingsAiAssistants />);
  fireEvent.click(await screen.findByRole("button", { name: /^Manage / }));
  fireEvent.click(await screen.findByRole("button", { name: "Set up automatic execution" }));
  fireEvent.click(screen.getByRole("radio", { name: "Automatically execute authorized actions" }));
  expect(screen.getByRole("dialog")).not.toHaveTextContent("Add a note");
  const publish = screen.getByRole("checkbox", { name: "Publish website" });
  const global = screen.getByRole("checkbox", { name: "Change site-wide settings" });
  expect(publish).not.toBeChecked();
  expect(global).not.toBeChecked();
  const acknowledge = screen.getByRole("checkbox", { name: /accept responsibility/ });
  fireEvent.click(acknowledge);
  fireEvent.click(publish);
  expect(acknowledge).toBeDisabled();
  expect(acknowledge).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: /selected website changes/ }));
  fireEvent.click(acknowledge);
  fireEvent.click(screen.getByRole("button", { name: "Save automatic execution" }));
  await waitFor(() => expect(mockPolicy).toHaveBeenCalledWith("own", {
    enabled: true, acknowledged: true, website_acknowledged: true, version: "v3",
    tools: ["shifts_assign", "client_email_send", "website_edit", "website_publish"],
  }));
});


test("distinguishes connections by date and keeps execution details in the selected drawer", async () => {
  const connection = {
    state: "verified", verified: true, reported_client_name: "Grok", owned_by_self: true,
    automatic: { enabled: true, tools: ["shifts_assign"], options: [
      { key: "scheduling", label: "Team", actions: [{ tool: "shifts_assign", description: "Assign shifts" }] },
    ] },
  };
  mockStatus.mockResolvedValue({
    profile: "manager", enabled: true, eligible: true, permissions: { is_manager: true, is_owner: true },
    mcp_url: "https://example.test/mcp/tenant", scopes_offered: [], pending_approval_count: 102,
    connections: [
      { ...connection, id: "first-connector", created_at: "2026-12-01T12:00:00Z" },
      { ...connection, id: "second-connector", created_at: "2026-12-18T12:00:00Z", automatic: { enabled: false } },
    ],
  });
  mockActivity.mockResolvedValue({ items: [] });
  render(<SettingsAiAssistants />);
  const buttons = await screen.findAllByRole("button", { name: /Manage Grok Connected/ });
  expect(buttons).toHaveLength(2);
  expect(buttons[0].getAttribute("aria-label")).not.toBe(buttons[1].getAttribute("aria-label"));
  expect(screen.queryByText(/first-connector/)).toBeNull();
  expect(screen.queryByText(/Assign shifts/)).toBeNull();
  expect(screen.getByText("99+")).toBeVisible();
  fireEvent.click(buttons[0]);
  expect(await screen.findByText("Automatically allowed actions")).toBeVisible();
  expect(screen.getByText(/Assign shifts/)).not.toBeVisible();
  fireEvent.click(screen.getByText("Automatically allowed actions"));
  expect(screen.getByText(/Assign shifts/)).toBeVisible();
});
