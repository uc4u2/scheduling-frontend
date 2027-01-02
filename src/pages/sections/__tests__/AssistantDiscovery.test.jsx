import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DiscoveryCard, StarterPrompts, WebsiteAIEntry, WebsiteDesignGuide, useAssistantDiscovery } from "../AssistantDiscovery";
import designGuide from "../websiteDesignGuide.json";
import { tenantAssistant } from "../../../utils/api";

jest.mock("../../../utils/api", () => ({ tenantAssistant: { status: jest.fn() } }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, fallback, options) => (fallback || key).replace("{{assistant}}", options?.assistant || "") }),
}));

const status = {
  enabled: true, eligible: true, profile: "manager", can_manage_connections: true,
  account: { id: 2 }, business: { id: 9 }, mcp_url: "https://test.example/mcp/tenant",
  website_discovery: { ready: true, published: false, private_pages: true, landing: true, design_controls: ["header", "theme_overrides"] },
  connections: [],
};
const mine = { id: "a", state: "authorized", reported_client_name: "Muse", owned_by_self: true,
  usable_tools: ["website_pages_list", "website_design_capabilities", "website_preview",
    "website_page_get", "website_edit_draft", "website_create_draft", "services_list"] };

beforeEach(() => {
  localStorage.clear();
  tenantAssistant.status.mockReset();
});

test("dismissal is scoped to the manager and business and excludes the optional setup card", () => {
  const { rerender } = render(<DiscoveryCard home status={status} />);
  fireEvent.click(screen.getByLabelText("Dismiss AI suggestion"));
  expect(screen.queryByText("Customize your website with AI")).toBeNull();
  rerender(<DiscoveryCard home status={{ ...status, business: { id: 10 } }} />);
  expect(screen.getByText("Customize your website with AI")).toBeVisible();
  rerender(<DiscoveryCard status={status} />);
  expect(screen.getByText("Optional")).toBeVisible();
});

test.each([
  { eligible: false, eligibility_reason: "subscription_required" },
  { configuration_error: "issuer_unconfigured" },
  { website_discovery: { ready: false } },
  { website_discovery: { ready: true, private_pages: false } },
])("hides website actions when unavailable", changes => {
  const data = { ...status, ...changes };
  render(<><DiscoveryCard home status={data} /><WebsiteAIEntry status={data} /></>);
  expect(screen.queryByText("Edit with AI")).toBeNull();
  expect(screen.queryByText("Customize your website with AI")).toBeNull();
});

test("uses only the selected active connection and never combines grants", () => {
  const connections = [mine, { ...mine, id: "b", state: "verified", usable_tools: ["bookings_list"] },
    { ...mine, id: "c", state: "expired" }, { ...mine, id: "d", state: "disconnected" },
    { ...mine, id: "e", owned_by_self: false }];
  render(<StarterPrompts status={{ ...status, connections }} />);
  expect(screen.getByText("Create a landing page")).toBeVisible();
  expect(screen.queryByText("Review my bookings")).toBeNull();
  fireEvent.mouseDown(screen.getByRole("combobox"));
  expect(screen.getAllByRole("option")).toHaveLength(2);
  fireEvent.click(screen.getByRole("option", { name: /2. Muse/ }));
  expect(screen.queryByText("Create a landing page")).toBeNull();
  expect(screen.getByText("Review my bookings")).toBeVisible();
  expect(screen.getByText(/limited website access/)).toBeVisible();
});

test("a supported generic theme does not imply landing support", () => {
  const data = { ...status, connections: [mine], website_discovery: { ready: true, private_pages: true, landing: false } };
  render(<StarterPrompts status={data} />);
  expect(screen.getByText("Design my website")).toBeVisible();
  expect(screen.queryByText("Create a landing page")).toBeNull();
});

test("the design guide exposes the shared playbook and permission-aware copy actions", async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  const tools = [...mine.usable_tools, "website_global_get", "website_save_global_draft",
    "website_blog_list", "website_save_blog_draft"];
  render(<WebsiteDesignGuide status={{ ...status, connections: [{ ...mine, usable_tools: tools }] }} />);
  expect(screen.getByText("AI Website Design Guide")).toBeVisible();
  fireEvent.click(screen.getByText("How to plan and review your design"));
  for (const topic of Object.values(designGuide.topics)) {
    expect(screen.getByText(topic.title)).toBeVisible();
    expect(screen.getByText(topic.body)).toBeVisible();
  }
  fireEvent.click(screen.getByText("Edit with AI"));
  for (const [key, prompt] of Object.entries(designGuide.prompts)) {
    fireEvent.click(screen.getByRole("button", { name: "Copy prompt · " + prompt.title }));
    const suffix = ["mobile", "booking"].includes(key) ? "" : " " + designGuide.safety;
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith(prompt.body + suffix));
  }
  expect(tenantAssistant.status).not.toHaveBeenCalled();
});

test("website write access alone does not enable unsupported branding controls", () => {
  const usable_tools = [...mine.usable_tools, "website_global_get", "website_save_global_draft"];
  const website_discovery = { ...status.website_discovery, design_controls: [] };
  render(<StarterPrompts websiteOnly status={{ ...status, website_discovery, connections: [{ ...mine, usable_tools }] }} />);
  expect(screen.queryByText("Update my branding")).toBeNull();
  expect(screen.getByText("Improve my website")).toBeVisible();
});

test("a read-only assistant can request inspection without draft or site-wide actions", () => {
  const usable_tools = ["website_design_capabilities", "website_pages_list", "website_preview"];
  render(<StarterPrompts websiteOnly status={{ ...status, connections: [{ ...mine, usable_tools }] }} />);
  expect(screen.getByText("Review my mobile website")).toBeVisible();
  expect(screen.getByText(/limited website access/)).toBeVisible();
  for (const key of ["design", "improve", "landing", "branding", "article"]) {
    expect(screen.queryByText(designGuide.prompts[key].title)).toBeNull();
  }
});

test("connected Builder opens prompts and closes without leaving the editor", async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  render(<><input defaultValue="Manual edit" /><WebsiteAIEntry status={{ ...status, connections: [mine] }} /></>);
  fireEvent.click(screen.getByText("Edit with AI"));
  expect(screen.getByText(/Open Muse and paste/)).toBeVisible();
  expect(screen.getByText(/If approval is requested/)).toHaveTextContent("private preview link");
  fireEvent.click(screen.getAllByText("Copy prompt")[0]);
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Do not publish")));
  fireEvent.click(screen.getByText("settings.aiAssistants.guide.close"));
  expect(screen.getByDisplayValue("Manual edit")).toBeVisible();
  expect(tenantAssistant.status).not.toHaveBeenCalled();
});

test("reports only current manager data and skips status when disabled", async () => {
  function Entry({ company, enabled }) {
    const data = useAssistantDiscovery(company, 2, enabled);
    return <WebsiteAIEntry status={data} />;
  }
  tenantAssistant.status.mockResolvedValue(status);
  const { rerender } = render(<Entry company={9} enabled={false} />);
  expect(tenantAssistant.status).not.toHaveBeenCalled();
  rerender(<Entry company={9} enabled />);
  expect(await screen.findByText("Edit with AI")).toBeVisible();
  rerender(<Entry company={7} enabled />);
  expect(screen.queryByText("Edit with AI")).toBeNull();
});
