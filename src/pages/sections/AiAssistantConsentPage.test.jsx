import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { tenantAssistant } from "../../utils/api";
import AiAssistantConsentPage from "./AiAssistantConsentPage";
import "../../i18n";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useLocation: () => ({ search: "?transaction=demo" }),
  useNavigate: () => mockNavigate,
  Link: "a",
}), { virtual: true });

jest.mock("../../utils/api", () => ({
  tenantAssistant: { authorization: jest.fn(), decide: jest.fn() },
}));

test("employee approval is personal, read-only and requires explicit consent", async () => {
  window.localStorage.setItem("token", "employee-fixture");
  tenantAssistant.authorization.mockResolvedValue({
    profile: "employee", business: { name: "Salon" }, account: { display_name: "Sam" },
    requested_scopes: [{ scope: "employee.schedule.read", description: "Read own schedule" }],
  });
  tenantAssistant.decide.mockResolvedValue({});
  render(<AiAssistantConsentPage />);
  expect(await screen.findByText(/assigned appointments, booking availability and shifts/)).toBeVisible();
  expect(screen.queryByText(/Manager access/)).toBeNull();
  expect(screen.queryByText("Back to settings")).toBeNull();
  const approve = screen.getByRole("button", { name: "Connect assistant" });
  expect(approve).toBeDisabled();
  expect(tenantAssistant.decide).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox", { name: /I approve/i }));
  fireEvent.click(approve);
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenCalledWith("demo", {
    decision: "approve", consent: true, scopes: ["employee.schedule.read"],
  }));
  window.localStorage.removeItem("token");
});


test("an employee must explicitly choose write access and confirm again after a change", async () => {
  window.localStorage.setItem("token", "employee-fixture");
  tenantAssistant.authorization.mockResolvedValue({
    profile: "employee", business: { name: "Salon" }, account: { display_name: "Sam" },
    requested_scopes: [
      { scope: "employee.schedule.read", description: "Read own schedule" },
      { scope: "employee.availability.write", description: "Write availability", requires: ["employee.schedule.read"] },
    ],
  });
  render(<AiAssistantConsentPage />);
  fireEvent.click(await screen.findByRole("button", { name: /Customize access/i }));
  const write = await screen.findByRole("checkbox", { name: /Propose booking availability changes/i });
  const consent = screen.getByRole("checkbox", { name: /^I approve/i });
  expect(write).not.toBeChecked();
  fireEvent.click(consent);
  fireEvent.click(write);
  expect(consent).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Read own schedule" }));
  expect(write).toBeEnabled();
  expect(write).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Read own schedule" }));
  fireEvent.click(write);
  fireEvent.click(consent);
  fireEvent.click(screen.getByRole("button", { name: "Connect assistant" }));
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, confirm_write_access: true, scopes: ["employee.schedule.read", "employee.availability.write"],
  }));
  window.localStorage.removeItem("token");
});

test("manager choices start with limited read access and explain sensitive changes", async () => {
  window.localStorage.setItem("token", "manager-fixture");
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", business: { name: "Salon" }, account: { display_name: "Pat" },
    requested_scopes: [
      { scope: "assistant.whoami", description: "View the business" },
      { scope: "customers.contact.read", description: "View phone and email", requires: ["customers.read"] },
      { scope: "customers.read", description: "View names" },
      { scope: "payroll.run", description: "Run payroll", requires: ["payroll.read"] },
      { scope: "payroll.read", description: "Read payroll" },
      { scope: "employees.read", description: "View staff" },
      { scope: "employees.permissions.write", description: "Manage permissions", requires: ["employees.read"] },
    ],
  });
  render(<AiAssistantConsentPage />);
  fireEvent.click(await screen.findByRole("button", { name: /Customize access/i }));
  fireEvent.click(await screen.findByRole("button", { name: /Team and permissions/i }));
  const grant = await screen.findByRole("checkbox", { name: /Propose changes to employees/i });
  expect(grant).not.toBeChecked();
  expect(grant).toBeEnabled();
  expect(screen.getByText(/Also selects View employee profiles/)).toBeVisible();
  fireEvent.click(grant);
  expect(screen.getByRole("checkbox", { name: /View employee profiles/ })).toBeChecked();
  expect(grant).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: /Payments, billing, payroll and tax/i }));
  expect(screen.getByRole("checkbox", { name: "Run payroll" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Read payroll" })).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: /I approve/i }));
  fireEvent.click(screen.getByRole("button", { name: "Connect assistant" }));
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, confirm_write_access: true,
    scopes: ["assistant.whoami", "customers.read", "employees.read", "employees.permissions.write"],
  }));
  window.localStorage.removeItem("token");
});


test("manager can connect with one unchecked consent and no category choices", async () => {
  window.localStorage.setItem("token", "manager-fixture");
  const recommended = ["assistant.whoami", "customers.read", "employees.read", "employees.permissions.write", "bookings.manage"];
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", business: { name: "Maple Studio" }, account: { display_name: "Pat" },
    reported_client_name: "Grok", redirect_host: "grok.example", recommended_scopes: recommended,
    requested_scopes: [...recommended, "customers.contact.read", "ownership.transfer", "payroll.read", "finance.read"]
      .map(scope => ({ scope, description: scope })),
  });
  render(<AiAssistantConsentPage />);
  const button = await screen.findByRole("button", { name: "Connect Grok" });
  expect(screen.getByRole("heading")).toHaveTextContent("Connect Grok to Schedulaa");
  expect(screen.getByText(/grok.example/)).toBeVisible();
  expect(screen.getByText(/customer names/)).toBeVisible();
  expect(screen.queryByText(/Propose changes to booking permissions and AI access/)).toBeNull();
  expect(screen.queryByText(/ownership.transfer/)).toBeNull();
  expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(button);
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, scopes: ["assistant.whoami", "customers.read"],
  }));
  window.localStorage.removeItem("token");
});

test("employee can consent once or choose read only and must consent again", async () => {
  window.localStorage.setItem("token", "employee-fixture");
  const recommended = ["employee.schedule.read", "employee.availability.write"];
  tenantAssistant.authorization.mockResolvedValue({
    profile: "employee", business: { name: "Salon" }, account: { display_name: "Sam" },
    reported_client_name: "Grok", recommended_scopes: recommended, employee_actions: ["employee_availability_open"],
    requested_scopes: recommended.map(scope => ({ scope, description: scope })),
  });
  render(<AiAssistantConsentPage />);
  const button = await screen.findByRole("button", { name: "Connect Grok" });
  expect(screen.getByText(/Propose opening/)).toBeVisible();
  expect(screen.queryByText(/closing your booking/)).toBeNull();
  const consent = screen.getByRole("checkbox");
  expect(consent).not.toBeChecked();
  fireEvent.click(consent);
  fireEvent.click(button);
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, scopes: recommended, confirm_write_access: true,
  }));
  fireEvent.click(screen.getByRole("button", { name: /Customize access/ }));
  fireEvent.click(await screen.findByRole("checkbox", { name: /Propose booking availability changes/ }));
  expect(consent).not.toBeChecked();
  expect(screen.getByText("Read only")).toBeVisible();
  expect(button).toBeDisabled();
  fireEvent.click(consent);
  fireEvent.click(button);
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, scopes: ["employee.schedule.read"],
  }));
  window.localStorage.removeItem("token");
});

test.each(["Grok", "ChatGPT"])("%s uses the same eligible workforce defaults", async (name) => {
  window.localStorage.setItem("token", "manager-fixture");
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", business: { name: "Salon" }, account: { display_name: "Pat" },
    reported_client_name: name,
    requested_scopes: [
      { scope: "schedules.read", description: "Suggest shifts" },
      { scope: "schedules.write", description: "Assign suggestions", requires: ["schedules.read"] },
      { scope: "workforce.read", description: "View team schedules", requires: ["schedules.read"] },
      { scope: "workforce.write", description: "Propose transfers", requires: ["workforce.read", "schedules.write"] },
    ],
    recommended_scopes: ["schedules.read", "schedules.write", "workforce.read", "workforce.write"],
  });
  tenantAssistant.decide.mockResolvedValue({});
  render(<AiAssistantConsentPage />);
  fireEvent.click(await screen.findByRole("button", { name: /Customize access/i }));
  const group = await screen.findByRole("button", { name: /Team/i });
  fireEvent.click(group);
  const read = screen.getByRole("checkbox", { name: "View team schedules" });
  const write = screen.getByRole("checkbox", { name: "Propose transfers" });
  expect(read).toBeChecked();
  expect(write).toBeChecked();
  const consent = screen.getByRole("checkbox", { name: /I approve/i });
  fireEvent.click(consent);
  fireEvent.click(screen.getByRole("checkbox", { name: "Suggest shifts" }));
  expect(consent).not.toBeChecked();
  expect(read).not.toBeChecked();
  expect(write).not.toBeChecked();
  fireEvent.click(write);
  expect(read).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Assign suggestions" })).toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: /I approve/i }));
  fireEvent.click(screen.getByRole("button", { name: "Connect " + name }));
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, confirm_write_access: true,
    scopes: ["schedules.read", "schedules.write", "workforce.read", "workforce.write"],
  }));
  window.localStorage.removeItem("token");
});


test("a sensitive dependency chain is disclosed and only selected by an explicit choice", async () => {
  window.localStorage.setItem("token", "manager-fixture");
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", recommended_scopes: ["assistant.whoami"],
    requested_scopes: [
      { scope: "assistant.whoami", description: "View account" },
      { scope: "finance.send", description: "Send estimates", requires: ["finance.drafts.write"] },
      { scope: "finance.drafts.write", description: "Draft estimates", requires: ["finance.read"] },
      { scope: "finance.read", description: "Read estimates" },
      { scope: "payroll.run", description: "Run payroll", requires: ["payroll.read"] },
    ],
  });
  render(<AiAssistantConsentPage />);
  const customize = await screen.findByRole("button", { name: "Customize access (optional)" });
  expect(customize).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(customize);
  fireEvent.click(await screen.findByRole("button", { name: /Payments, billing/ }));
  const send = screen.getByRole("checkbox", { name: "Send estimates" });
  expect(send).not.toBeChecked();
  expect(screen.getByText(/Also selects.*Drafts are saved immediately.*financial summaries/)).toBeVisible();
  expect(screen.getByRole("checkbox", { name: "Run payroll" })).toBeDisabled();
  fireEvent.click(send);
  const read = screen.getByRole("checkbox", { name: /View estimates/ });
  expect(read).toBeChecked();
  expect(screen.getByRole("checkbox", { name: /Create unsent estimates/ })).toBeChecked();
  expect(screen.getByText("Additional access you selected")).toBeVisible();
  fireEvent.click(read);
  expect(send).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: /Create unsent estimates/ })).not.toBeChecked();
  window.localStorage.removeItem("token");
});

test("automatic execution is opt-in and must be acknowledged separately", async () => {
  window.localStorage.setItem("token", "manager-fixture");
  const scopes = ["assistant.whoami", "schedules.read", "schedules.write", "workforce.read", "workforce.write"];
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", business: { name: "Maple Studio" }, account: { display_name: "Pat" },
    recommended_scopes: scopes, requested_scopes: scopes.map(scope => ({ scope, description: scope })),
    automatic_options: [{ key: "scheduling", label: "Employee scheduling",
      actions: [{ tool: "shifts_assign", description: "Assign shifts", scopes: ["workforce.write"] }] }],
  });
  tenantAssistant.decide.mockResolvedValue({});
  render(<AiAssistantConsentPage />);
  const optIn = await screen.findByRole("checkbox", { name: /automatically without additional approval/ });
  expect(optIn).not.toBeChecked();
  fireEvent.click(optIn);
  const assign = screen.getByRole("checkbox", { name: "Assign shifts" });
  expect(assign).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: /accept responsibility/ })).toBeDisabled();
  fireEvent.click(assign);
  const consent = screen.getByRole("checkbox", { name: /^I approve/i });
  const acknowledge = screen.getByRole("checkbox", { name: /accept responsibility/ });
  expect(acknowledge).not.toBeChecked();
  fireEvent.click(consent);
  const connect = screen.getByRole("button", { name: /Connect/ });
  expect(connect).toBeDisabled();
  fireEvent.click(acknowledge);
  expect(consent).not.toBeChecked();
  fireEvent.click(consent);
  fireEvent.click(connect);
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, scopes, confirm_write_access: true,
    automatic: { enabled: true, acknowledged: true, tools: ["shifts_assign"] },
  }));
});

test("presets leave sensitive access unselected and reset consent on changes", async () => {
  window.localStorage.setItem("token", "manager-fixture");
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", reported_client_name: "Grok", manager_presets: {
      daily: ["customers.read"], full: ["customers.read", "services.read"], read_only: ["customers.read"], owner: true,
      sensitive: ["bookings.manage"], restricted: [], total: 57,
    },
    requested_scopes: [
      { scope: "customers.read", description: "Names" },
      { scope: "services.read", description: "Service list" },
      { scope: "bookings.manage", description: "Manage appointments", requires: ["services.read"] },
    ],
  });
  tenantAssistant.decide.mockResolvedValue({});
  render(<AiAssistantConsentPage />);
  const daily = await screen.findByRole("radio", { name: /Help with daily operations/ });
  expect(daily).toBeChecked();
  const consent = screen.getByRole("checkbox", { name: /I approve/i });
  fireEvent.click(consent);
  fireEvent.click(screen.getByRole("radio", { name: /Manage my entire business/ }));
  expect(consent).not.toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: /Customize permissions/ }));

  fireEvent.click(screen.getByRole("button", { name: /Sensitive permissions/ }));
  const sensitive = await screen.findByRole("checkbox", { name: /Manage appointments/i });
  expect(sensitive).not.toBeChecked();
  fireEvent.click(sensitive);
  fireEvent.click(consent);
  fireEvent.click(screen.getByRole("button", { name: "Connect Grok" }));
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, manager_consent: true,
    scopes: ["customers.read", "services.read", "bookings.manage"],
  }));
  window.localStorage.removeItem("token");
});


test("manager decisions separate requested access from automatic execution and keep advanced changes optional", async () => {
  window.localStorage.setItem("token", "manager-fixture");
  const scopes = ["customers.read", "customers.write", "bookings.operations"];
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", reported_client_name: "Grok",
    manager_presets: {
      full: scopes, daily: scopes.slice(0, 2), read_only: ["customers.read"],
      sensitive: ["bookings.manage"], restricted: ["marketing.write"], total: 60,
    },
    requested_scopes: [...scopes, "bookings.manage", "marketing.write"].map(scope => ({ scope, description: scope })),
    automatic_options: [{ key: "booking_availability", label: "Booking changes",
      actions: [{ tool: "bookings_reschedule", description: "Reschedule an appointment", scopes: ["bookings.operations"] }] }],
    previous_access: { scopes: ["customers.read", "bookings.manage"], missing: [] },
  });
  tenantAssistant.decide.mockResolvedValue({});
  render(<AiAssistantConsentPage />);
  const review = await screen.findByRole("radio", { name: /Ask me before/ });
  const automatic = screen.getByRole("radio", { name: /Automatically complete/ });
  expect(review).toBeChecked();
  expect(automatic).toBeDisabled();
  expect(screen.getByText(/Basic customer updates/)).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: /Manage my entire business/ }));
  fireEvent.click(automatic);
  expect(screen.getByRole("checkbox", { name: "Reschedule an appointment" })).not.toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: /View and report only/ }));
  expect(review).toBeChecked();
  expect(automatic).toBeDisabled();
  expect(screen.queryByText(/Sensitive permissions/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: /Customize permissions/ }));
  const customerGroup = screen.getByRole("checkbox", { name: /Select standard permissions for Customers/ });
  fireEvent.click(customerGroup);
  expect(customerGroup).toBeChecked();
  expect(screen.getByRole("button", { name: /Sensitive permissions/ })).toHaveTextContent("0 selected");
  expect(screen.getByRole("checkbox", { name: /Select standard permissions for Website/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /Start with my current access/ }));
  expect(screen.getByRole("radio", { name: /Customize permissions/ })).toBeChecked();
  expect(screen.getByRole("button", { name: /Sensitive permissions/ })).toHaveTextContent("1 selected");
  fireEvent.click(screen.getByRole("checkbox", { name: /^I approve/i }));
  fireEvent.click(screen.getByRole("button", { name: "Connect Grok" }));
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, manager_consent: true, scopes: ["customers.read", "bookings.manage"],
  }));
  window.localStorage.removeItem("token");
});
