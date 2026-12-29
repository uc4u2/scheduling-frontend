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
  expect(write).toBeDisabled();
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
  expect(grant).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: /View employee profiles/ }));
  fireEvent.click(grant);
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
  const recommended = ["assistant.whoami", "customers.read", "employees.read", "employees.permissions.write"];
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
  expect(screen.getByText(/Propose changes to booking permissions and AI access/)).toBeVisible();
  expect(screen.queryByText(/ownership.transfer/)).toBeNull();
  expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(button);
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, scopes: recommended, confirm_write_access: true,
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

test("workforce access is opt-in even when the connector requests the entire profile", async () => {
  window.localStorage.setItem("token", "manager-fixture");
  tenantAssistant.authorization.mockResolvedValue({
    profile: "manager", business: { name: "Salon" }, account: { display_name: "Pat" },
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
  expect(read).not.toBeChecked();
  expect(write).toBeDisabled();
  fireEvent.click(read);
  fireEvent.click(write);
  fireEvent.click(screen.getByRole("checkbox", { name: /I approve/i }));
  fireEvent.click(screen.getByRole("button", { name: "Connect assistant" }));
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenLastCalledWith("demo", {
    decision: "approve", consent: true, confirm_write_access: true,
    scopes: ["schedules.read", "schedules.write", "workforce.read", "workforce.write"],
  }));
  window.localStorage.removeItem("token");
});
