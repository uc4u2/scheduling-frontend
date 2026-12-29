import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import MobileManagerHome from "./MobileManagerHome";
import { MANAGER_DASHBOARD_ACTIONS, MANAGER_DASHBOARD_PRESETS } from "./managerDashboardActions";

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
