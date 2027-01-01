import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import MobileManagerHome from "./MobileManagerHome";
import * as Signature from "../signature/Signature";
import { MANAGER_DASHBOARD_ACTIONS, MANAGER_DASHBOARD_PRESETS } from "./managerDashboardActions";

jest.mock("../../utils/api", () => ({ tenantAssistant: { status: jest.fn() } }));
jest.mock("../ui/ManagementFrame", () => ({ children }) => <div>{children}</div>);

const renderHome = (overrides = {}) => {
  const props = {
    currentUserInfo: {
      id: 7,
      email: "delegate@example.com",
      is_manager: false,
      can_manage_shifts: true,
    },
    swapRequests: [{ id: 1 }],
    dashboardPreferences: {
      action_ids: ["shift-management", "dispatch"],
      available_action_ids: ["shift-management", "time-tracking", "leaves", "swap-approvals", "dispatch"],
      default_action_ids: ["shift-management", "dispatch"],
      show_workforce_cards: true,
      max_actions: 10,
      preset_key: "custom",
      version: 1,
    },
    onOpenAction: jest.fn(),
    onSavePreferences: jest.fn().mockResolvedValue({ version: 2 }),
    onEmployeeView: jest.fn(),
    ...overrides,
  };
  return {
    props,
    ...render(
      <ThemeProvider theme={createTheme()}>
        <MobileManagerHome {...props} />
      </ThemeProvider>
    ),
  };
};

test("shows permission-scoped delegated actions without duplicating workforce shortcuts", () => {
  const { props } = renderHome();

  expect(screen.getByText("Supervisor workspace")).toBeInTheDocument();
  expect(screen.getAllByText("Shift Management")).toHaveLength(1);
  expect(screen.getByText("Dispatch")).toBeInTheDocument();
  expect(screen.queryByText("Business Finance")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /employee view/i })).not.toBeInTheDocument();

  fireEvent.click(screen.getByText("Dispatch"));
  expect(props.onOpenAction).toHaveBeenCalledWith(expect.objectContaining({
    id: "dispatch",
    viewKey: "dispatch-tracking",
  }));
});

test("applies Appointments & beauty deliberately and filters unavailable AI tools", async () => {
  const available = MANAGER_DASHBOARD_ACTIONS.map(action => action.id).filter(id => !id.startsWith("ai-"));
  const { props } = renderHome({
    currentUserInfo: { id: 2, is_manager: true },
    dashboardPreferences: {
      action_ids: ["products", "clients"], available_action_ids: available,
      show_workforce_cards: false, max_actions: 10, preset_key: "custom", version: 3,
    },
  });
  fireEvent.click(screen.getByRole("button", { name: /customize/i }));
  expect(screen.queryByRole("checkbox", { name: "AI Assistant" })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "google" } });
  expect(screen.getByRole("checkbox", { name: "Google Calendar" })).toBeInTheDocument();
  expect(screen.queryByRole("checkbox", { name: "Products" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Remove Products" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /appointments & beauty/i }));
  expect(props.onSavePreferences).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /save mobile dashboard/i }));
  await waitFor(() => expect(props.onSavePreferences).toHaveBeenCalledWith({
    action_ids: ["booking-calendar", "new-appointment", "clients", "booking-checkout", "booking-availability",
      "client-bookings", "products", "business-finance"],
    preset_key: "appointments-beauty", show_workforce_cards: false,
  }));
});

test.each([0, 3])("shows only positive pending AI counts (%i) on a selected shortcut", (count) => {
  const { props } = renderHome({
    currentUserInfo: { id: 2, is_manager: true },
    dashboardPreferences: {
      action_ids: ["ai-approvals"], available_action_ids: ["ai-approvals"],
      pending_approval_count: count, show_workforce_cards: false,
    },
  });
  const button = screen.getByRole("button", { name: /AI Approvals/ });
  expect(button).toHaveAccessibleName(count ? /AI Approvals 3 pending/ : /^AI Approvals(?!.*pending)/);
  fireEvent.click(button);
  expect(props.onOpenAction).toHaveBeenCalledWith(expect.objectContaining({ href: "/manager/ai-assistant-approvals" }));
});

test.each([false, true])("shows the live AI Assistant count in both designs (Signature %s)", active => {
  const signature = jest.spyOn(Signature, "useSignature").mockReturnValue({ active });
  const { props } = renderHome({
    currentUserInfo: { id: 2, is_manager: true },
    allowedViewKeys: ["ai-assistant"],
    approvalCount: 4,
    dashboardPreferences: {
      action_ids: ["ai-assistant"], available_action_ids: ["ai-assistant"],
      pending_approval_count: 1, show_workforce_cards: false,
    },
  });
  const button = screen.getByRole("button", { name: /AI Assistant/ });
  expect(button).toHaveTextContent("4");
  fireEvent.click(button);
  expect(props.onOpenAction).toHaveBeenCalledWith(expect.objectContaining({ viewKey: "ai-assistant" }));
  signature.mockRestore();
});

test("keeps the ten-action limit and preserves a saved layout until save", () => {
  const ids = MANAGER_DASHBOARD_PRESETS.find(preset => preset.id === "appointments-beauty").actionIds;
  const { props } = renderHome({
    currentUserInfo: { id: 2, is_manager: true },
    dashboardPreferences: {
      action_ids: ids, available_action_ids: MANAGER_DASHBOARD_ACTIONS.map(action => action.id),
      show_workforce_cards: false, max_actions: 10, preset_key: "appointments-beauty", version: 2,
    },
  });
  fireEvent.click(screen.getByText("Booking Calendar"));
  expect(props.onOpenAction).toHaveBeenCalledWith(expect.objectContaining({
    href: "/manager/advanced-management?panel=slots",
  }));
  fireEvent.click(screen.getByRole("button", { name: /customize/i }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Offers" }));
  expect(screen.getByText(/no more than 10/)).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Offers" })).not.toBeChecked();
  expect(props.onSavePreferences).not.toHaveBeenCalled();
});

test("lets the account owner save a responsive shortcut layout", async () => {
  const { props } = renderHome({
    currentUserInfo: {
      id: 2,
      email: "manager@example.com",
      is_manager: true,
    },
    dashboardPreferences: {
      action_ids: ["business-finance", "products"],
      available_action_ids: ["business-finance", "products", "dispatch"],
      default_action_ids: ["business-finance", "products"],
      show_workforce_cards: false,
      max_actions: 10,
      preset_key: "custom",
      version: 3,
    },
    canUseEmployeeView: true,
  });

  fireEvent.click(screen.getByRole("button", { name: /customize/i }));
  expect(screen.getByText("Customize mobile dashboard")).toBeInTheDocument();
  expect(screen.getByText(/presets only arrange shortcuts/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("checkbox", { name: /dispatch/i }));
  fireEvent.click(screen.getByRole("button", { name: /save mobile dashboard/i }));

  await waitFor(() => expect(props.onSavePreferences).toHaveBeenCalledWith({
    action_ids: ["business-finance", "products", "dispatch"],
    show_workforce_cards: false,
    preset_key: "custom",
  }));
  await waitFor(() => expect(screen.queryByText("Customize mobile dashboard")).not.toBeInTheDocument());
});


test("Signature exposes the two authorized calendars without changing saved shortcuts", () => {
  const signature = jest.spyOn(Signature, "useSignature").mockReturnValue({ active: true });
  const dashboardPreferences = {
    action_ids: ["master-calendar", "clients"],
    available_action_ids: ["booking-calendar", "shift-management", "master-calendar", "clients"],
    show_workforce_cards: false, preset_key: "balanced", max_actions: 10,
  };
  const { props } = renderHome({
    currentUserInfo: { id: 7, is_manager: true },
    allowedViewKeys: ["team", "advanced-management", "master-calendar", "clients"],
    dashboardPreferences,
  });
  fireEvent.click(screen.getByText("Manage client appointments and bookable employee availability."));
  expect(props.onOpenAction).toHaveBeenCalledWith(expect.objectContaining({
    viewKey: "advanced-management", href: "/manager/advanced-management?panel=slots",
  }));
  fireEvent.click(screen.getByText("Manage employee schedules, working hours and shift assignments."));
  expect(props.onOpenAction).toHaveBeenCalledWith(expect.objectContaining({ viewKey: "team" }));
  expect(screen.getAllByText("Master Calendar").length).toBeGreaterThan(0);
  expect(props.dashboardPreferences.action_ids).toEqual(["master-calendar", "clients"]);
  expect(props.onSavePreferences).not.toHaveBeenCalled();
  signature.mockRestore();
});

test("Signature respects delegated scheduling access and the authorized route list", () => {
  const signature = jest.spyOn(Signature, "useSignature").mockReturnValue({ active: true });
  const { props, rerender } = renderHome({ allowedViewKeys: ["team"] });
  expect(screen.getByText("Employee Shift Calendar")).toBeInTheDocument();
  expect(screen.queryByText("Booking Calendar")).not.toBeInTheDocument();
  rerender(<ThemeProvider theme={createTheme()}>
    <MobileManagerHome {...props} allowedViewKeys={[]} />
  </ThemeProvider>);
  expect(screen.queryByText("Employee Shift Calendar")).not.toBeInTheDocument();
  signature.mockRestore();
});
