import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import RecruiterDashboard from "./RecruiterDashboard";
import api from "./utils/api";
import "./i18n";

jest.mock("react-router-dom", () => {
  const ReactModule = require("react");
  const RouterContext = ReactModule.createContext(null);
  return {
    MemoryRouter: ({ initialEntries, children }) => {
      const [params, setParams] = ReactModule.useState(new URLSearchParams(initialEntries[0].split("?")[1]));
      return <RouterContext.Provider value={[params, setParams]}>{children}</RouterContext.Provider>;
    },
    useSearchParams: () => ReactModule.useContext(RouterContext),
    useLocation: () => ({
      pathname: "/employee/dashboard",
      search: `?${ReactModule.useContext(RouterContext)[0]}`,
    }),
    useNavigate: () => jest.fn(),
  };
}, { virtual: true });

jest.mock("./utils/api", () => ({ get: jest.fn() }));
jest.mock("./MySetmoreCalendar", () => () => <div>Personal calendar</div>);
jest.mock("./components/ui/ManagementFrame", () => ({ children }) => <div>{children}</div>);
jest.mock("./pages/sections/SecondEmployeeShiftView", () => () => null);
jest.mock("./RecurringAvailabilityForm", () => () => null);
jest.mock("./components/ui/ThemedDateField", () => ({ __esModule: true, default: () => null, ThemedTimeField: () => null }));
jest.mock("notistack", () => ({ useSnackbar: () => ({ enqueueSnackbar: jest.fn() }) }));

function CurrentLocation() {
  return <div>{useLocation().search}</div>;
}

function renderDashboard(permissions) {
  api.get.mockImplementation(url => url === "/api/employee/permissions"
    ? Promise.resolve({ data: permissions })
    : Promise.resolve({ data: { timezone: "America/Toronto" } }));
  return render(
    <MemoryRouter initialEntries={["/employee/dashboard?tab=availability"]}>
      <RecruiterDashboard token="fixture-token" />
      <CurrentLocation />
    </MemoryRouter>
  );
}

beforeEach(() => jest.clearAllMocks());

test("a personal creation grant opens a direct availability link without HR access", async () => {
  renderDashboard({ can_create_availability: true, can_manage_onboarding: false });
  expect(await screen.findByText("Set One-Time Availability")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Availability" })).toBeInTheDocument();
  expect(screen.getByText("?tab=availability")).toBeInTheDocument();
  expect(api.get.mock.calls.filter(([url]) => url === "/api/employee/permissions")).toHaveLength(1);
});

test("HR access alone cannot open the personal creation form", async () => {
  renderDashboard({ can_create_availability: false, can_manage_onboarding: true });
  expect(await screen.findByText("Personal calendar")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByText("?tab=calendar")).toBeInTheDocument());
  expect(screen.queryByRole("tab", { name: "Availability" })).not.toBeInTheDocument();
  expect(screen.queryByText("Set One-Time Availability")).not.toBeInTheDocument();
});


test.each([false, true])("employee AI navigation follows server eligibility (%s)", async enabled => {
  renderDashboard({ can_use_employee_ai: true, employee_ai_enabled: enabled });
  fireEvent.click(await screen.findByRole("button", { name: "More" }));
  const assistant = screen.queryByRole("menuitem", { name: "Employee AI assistant" });
  if (enabled) {
    expect(assistant).toBeVisible();
  } else {
    expect(assistant).toBeNull();
  }
});
