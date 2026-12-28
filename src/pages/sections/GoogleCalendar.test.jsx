import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SettingsGoogleCalendar from "./SettingsGoogleCalendar";
import RecruiterMyCalendarPage from "../recruiter/RecruiterMyCalendarPage";
import api, { googleCalendarIntegration, employeeGoogleCalendarIntegration } from "../../utils/api";

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useLocation: () => ({ pathname: "/employee/my-calendar" }),
}), { virtual: true });
jest.mock("../../components/recruiter/RecruiterTabs", () => () => null);
jest.mock("../../components/recruiter/useRecruiterTabsAccess", () => () => ({}));
jest.mock("../../components/ui/ManagementFrame", () => ({ children }) => children);
jest.mock("../../utils/api", () => ({
  __esModule: true, default: { get: jest.fn().mockResolvedValue({ data: { events: {} } }), put: jest.fn() },
  googleCalendarIntegration: { status: jest.fn(), calendars: jest.fn(), activity: jest.fn(), connect: jest.fn() },
  employeeGoogleCalendarIntegration: { status: jest.fn(), calendars: jest.fn(), connect: jest.fn(), testConnection: jest.fn() },
}));

const artist = { connected: true, configured: true, sync_enabled: true, selected_calendar_id: "primary",
  last_synced_at: "2027-01-04T17:00:00Z", recruiter_id: 2 };

beforeEach(() => {
  jest.clearAllMocks();
  api.get.mockResolvedValue({ data: { events: {} } });
  employeeGoogleCalendarIntegration.calendars.mockResolvedValue({ calendars: [{ id: "primary", summary: "Work" }] });
  googleCalendarIntegration.calendars.mockResolvedValue({ calendars: [] });
  googleCalendarIntegration.activity.mockResolvedValue({ items: [] });
});

test("artist sees sync and reminder guidance and tests access explicitly", async () => {
  employeeGoogleCalendarIntegration.status.mockResolvedValue(artist);
  employeeGoogleCalendarIntegration.testConnection.mockResolvedValue({ message: "Verified" });
  render(<RecruiterMyCalendarPage />);
  expect(await screen.findByText("On")).toBeInTheDocument();
  expect(screen.getByText("Last successful sync")).toBeInTheDocument();
  expect(screen.getByText(/Phone alerts depend on Google Calendar/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("Test access"));
  expect(await screen.findByText("Verified")).toBeInTheDocument();
  expect(employeeGoogleCalendarIntegration.connect).not.toHaveBeenCalled();
});

test("artist can recover a disconnected calendar without enabling sync", async () => {
  employeeGoogleCalendarIntegration.status.mockResolvedValue({ configured: true, reconnect_required: true });
  render(<RecruiterMyCalendarPage />);
  expect(await screen.findByText("Reconnect Google Calendar")).toBeEnabled();
  expect(screen.getByText("Off")).toBeInTheDocument();
  expect(screen.getByText("Never")).toBeInTheDocument();
  expect(employeeGoogleCalendarIntegration.connect).not.toHaveBeenCalled();
});

test("manager sees both artists and can connect only their own account", async () => {
  googleCalendarIntegration.status.mockResolvedValue({ configured: true, current_user_id: 1,
    permissions: { can_manage_integrations: true }, employees: [{ id: 1, name: "Morgan" }, { id: 2, name: "Tina" }],
    connections: [{ recruiter_id: 2, connected: false, reconnect_required: true }] });
  render(<SettingsGoogleCalendar />);
  expect(await screen.findByText("Reconnect required")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View Tina calendar settings" }));
  await waitFor(() => expect(googleCalendarIntegration.status).toHaveBeenCalledWith({ recruiter_id: "2" }));
  expect(screen.queryByRole("button", { name: /Connect my Google/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "View Morgan calendar settings" }));
  expect(await screen.findByRole("button", { name: "Connect my Google Calendar" })).toBeEnabled();
  expect(googleCalendarIntegration.connect).not.toHaveBeenCalled();
});

test("an artist can choose an individual booking notification without changing calendar sync", async () => {
  employeeGoogleCalendarIntegration.status.mockResolvedValue(artist);
  api.put.mockResolvedValue({ data: { events: { reassignment: true } } });
  render(<RecruiterMyCalendarPage />);
  fireEvent.click(await screen.findByText("My booking notifications"));
  fireEvent.click(screen.getByRole("checkbox", { name: "Appointment reassigned" }));
  await waitFor(() => expect(api.put).toHaveBeenCalledWith("/api/employee/booking-notifications", { reassignment: true }));
  expect(employeeGoogleCalendarIntegration.connect).not.toHaveBeenCalled();
});
