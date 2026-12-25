import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import EmployeePermissionEditor from "./EmployeePermissionEditor";
import RolesPermissionsCenter from "./RolesPermissionsCenter";
import api from "../../utils/api";
import "../../i18n";

jest.mock("../../utils/api", () => ({ get: jest.fn(), patch: jest.fn() }));

const worker = {
  id: 12, first_name: "Sam", last_name: "Lee", email: "sam@example.test",
  can_manage_shifts: true, can_collect_payments_self: false,
  effective_permissions: { checkout_scope: "all", is_manager: false },
  permission_sources: {
    can_manage_shifts: "direct", can_collect_payments_self: "inherited",
    can_create_availability: "business", can_edit_availability: "off", can_close_slots: "off",
  },
};

beforeEach(() => jest.clearAllMocks());

test("the editor shows server-reported team payments and does not grant them on render", () => {
  render(<EmployeePermissionEditor employee={worker} />);
  expect(screen.getByRole("checkbox", { name: /team scheduling and team payments/i })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: /collect payments for own bookings/i })).not.toBeChecked();
  expect(screen.getByText(/team scheduling includes payments/i)).toBeVisible();
  expect(screen.getByText("Inherited")).toBeVisible();
  expect(screen.getByText(/Create own availability · Business setting/)).toBeVisible();
  expect(api.patch).not.toHaveBeenCalled();
});

test("switching HR access requires confirmation and sends only the two selected changes", async () => {
  const onSaved = jest.fn();
  const saved = { can_manage_onboarding: true, can_manage_onboarding_limited: false };
  api.patch.mockResolvedValue({ data: saved });
  render(<EmployeePermissionEditor employee={{ ...worker, can_manage_onboarding_limited: true }} onSaved={onSaved} />);
  const full = screen.getByRole("checkbox", { name: /HR records and leave administration/i });
  fireEvent.click(full);
  expect(screen.getByRole("dialog")).toHaveTextContent(/replace limited HR access/i);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(api.patch).not.toHaveBeenCalled();
  fireEvent.click(full);
  fireEvent.click(screen.getByRole("button", { name: "Confirm change" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
  expect(api.patch).toHaveBeenCalledTimes(1);
  expect(api.patch).toHaveBeenCalledWith("/manager/recruiters/12", saved);
});

test("role changes are explicit and do not rewrite stored grants", async () => {
  const onSaved = jest.fn();
  api.patch.mockResolvedValue({ data: { is_manager: true } });
  render(<EmployeePermissionEditor employee={worker} onSaved={onSaved} />);
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Role" }));
  fireEvent.click(screen.getByRole("option", { name: "Manager" }));
  expect(screen.getByRole("dialog")).toHaveTextContent(/payroll, finance, HR/i);
  expect(api.patch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm change" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(api.patch).toHaveBeenCalledWith("/manager/recruiters/12", { role: "manager" });
});

test("primary account cannot change role or any grant", () => {
  render(<EmployeePermissionEditor employee={{ ...worker, is_primary: true, is_manager: true }} />);
  expect(screen.getByRole("combobox", { name: "Role" })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getAllByRole("checkbox")).toHaveLength(8);
  screen.getAllByRole("checkbox").forEach(control => expect(control).toBeDisabled());
  expect(api.patch).not.toHaveBeenCalled();
});

test("the center uses the same editor, reads the manager projection and opens employee history", async () => {
  const onHistory = jest.fn();
  api.get.mockResolvedValue({ data: { recruiters: [worker], total: 1 } });
  api.patch.mockResolvedValue({ data: { allow_mark_no_show: true, permission_sources: { allow_mark_no_show: "direct" } } });
  render(<RolesPermissionsCenter onHistory={onHistory} />);
  const selector = await screen.findByRole("combobox", { name: "Choose a team member" });
  expect(api.get).toHaveBeenCalledWith("/manager/recruiters", { params: { include_permissions: 1, q: "", page: 1, per_page: 20 } });
  fireEvent.mouseDown(selector);
  fireEvent.click(within(screen.getByRole("listbox")).getByText(/Sam Lee/));
  expect(api.patch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Permission activity" }));
  expect(onHistory).toHaveBeenCalledWith(worker);
  fireEvent.click(screen.getByRole("checkbox", { name: /mark own bookings as no-show/i }));
  expect(await screen.findByText("Granted directly")).toBeVisible();
  expect(api.patch).toHaveBeenCalledWith("/manager/recruiters/12", { allow_mark_no_show: true });
});


test("copy previews direct changes only and requires separate sensitive selections", async () => {
  const onSaved = jest.fn();
  const source = { ...worker, id: 17, first_name: "Alex", allow_cancel_bookings: true,
    can_manage_payroll: true, can_manage_onboarding: true, can_collect_payments_self: true };
  api.get.mockResolvedValue({ data: { recruiters: [worker, source,
    { ...source, id: 18, is_manager: true }, { ...source, id: 19, is_primary: true }], total: 4 } });
  api.patch.mockResolvedValue({ data: { allow_cancel_bookings: true } });
  render(<EmployeePermissionEditor employee={{ ...worker, can_manage_shifts: false, allow_mark_no_show: true }}
    onSaved={onSaved} />);
  fireEvent.click(screen.getByRole("button", { name: "Copy permissions from" }));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.mouseDown(await dialog.findByRole("combobox"));
  expect(screen.getAllByRole("option")).toHaveLength(1);
  fireEvent.click(screen.getByRole("option", { name: /Alex/ }));
  const controls = dialog.getAllByRole("checkbox");
  expect(controls.filter(control => control.checked)).toHaveLength(2);
  expect(dialog.getByRole("checkbox", { name: /add.*payroll/i })).not.toBeChecked();
  expect(dialog.getByRole("checkbox", { name: /add.*HR records/i })).not.toBeChecked();
  expect(dialog.getByRole("checkbox", { name: /add.*team payments/i })).not.toBeChecked();
  expect(dialog.getByRole("checkbox", { name: /add.*collect payments for own bookings/i })).not.toBeChecked();
  expect(api.patch).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole("checkbox", { name: /remove.*no-show/i }));
  fireEvent.click(dialog.getByRole("checkbox", { name: /add.*team payments/i }));
  fireEvent.click(dialog.getByRole("button", { name: "Save selected changes" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(api.patch).toHaveBeenCalledWith("/manager/recruiters/12", {
    copy_from_id: 17, allow_cancel_bookings: true, can_manage_shifts: true,
    expected_grants: { allow_cancel_bookings: false, can_manage_shifts: false },
  });
});

test("workspace settings remain accessible without changing a grant", () => {
  const onWorkspace = jest.fn();
  api.get.mockResolvedValue({ data: { recruiters: [], total: 0 } });
  render(<RolesPermissionsCenter onWorkspace={onWorkspace} />);
  fireEvent.click(screen.getByRole("button", { name: "Workspace permissions" }));
  expect(onWorkspace).toHaveBeenCalled();
  expect(api.patch).not.toHaveBeenCalled();
});
