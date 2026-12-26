import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";

import MainNav from "./MainNav";
import { OPEN_MANAGER_NAVIGATION_EVENT } from "../../utils/managerNavigation";
import api from "../../utils/api";

const mockLocation = { pathname: "/manager/booking-checkout", search: "" };
jest.mock("../../utils/api", () => ({ get: jest.fn() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key }),
}));
jest.mock(
  "react-router-dom",
  () => {
    const ReactModule = require("react");
    return {
      useLocation: () => mockLocation,
      Link: ReactModule.forwardRef(({ children, to, ...props }, ref) => (
        <a ref={ref} href={to} {...props}>{children}</a>
      )),
    };
  },
  { virtual: true }
);
jest.mock("../../components/LanguageSelector", () => () => <div>Language</div>);

describe("MainNav mobile manager toolbar", () => {
  beforeEach(() => {
    mockLocation.pathname = "/manager/booking-checkout";
    api.get.mockResolvedValue({ data: { is_manager: true } });
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: query.includes("max-width"),
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
  });

  it("keeps manager and account navigation controls in the shared top toolbar", async () => {
    const onManagerNavigation = jest.fn();
    window.addEventListener(OPEN_MANAGER_NAVIGATION_EVENT, onManagerNavigation);

    render(
      <ThemeProvider theme={createTheme()}>
        <MainNav token="manager-token" setToken={jest.fn()} />
      </ThemeProvider>
    );

    const toolbar = screen.getByTestId("global-mobile-toolbar");
    expect(within(toolbar).getByAltText("Schedulaa")).toBeInTheDocument();
    expect(await within(toolbar).findByRole("button", { name: "Open manager navigation" })).toBeInTheDocument();
    expect(within(toolbar).getByRole("button", { name: "Open account navigation" })).toBeInTheDocument();

    fireEvent.click(within(toolbar).getByRole("button", { name: "Open manager navigation" }));
    expect(onManagerNavigation).toHaveBeenCalledTimes(1);

    window.removeEventListener(OPEN_MANAGER_NAVIGATION_EVENT, onManagerNavigation);
  });

  it.each([true, false])("uses current employee permissions on the shared navigation (mobile %s)", async mobile => {
    mockLocation.pathname = "/employee/ai-assistant";
    api.get.mockResolvedValue({ data: { is_manager: false, checkout_scope: "none" } });
    window.matchMedia.mockImplementation(query => ({
      matches: mobile, media: query, addListener: jest.fn(), removeListener: jest.fn(),
      addEventListener: jest.fn(), removeEventListener: jest.fn(),
    }));
    render(<ThemeProvider theme={createTheme()}><MainNav token="employee-token" /></ThemeProvider>);
    if (mobile) fireEvent.click(screen.getByRole("button", { name: "Open account navigation" }));
    expect(await screen.findByRole("link", { name: "Employee Dashboard" })).toBeInTheDocument();
    for (const label of ["Settings", "Manager Dashboard", "Billing & Subscription", "Stripe Hub", "Checkout Pro & Payments"]) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });

  it("preserves delegated billing without giving payroll users manager payment settings", async () => {
    mockLocation.pathname = "/recruiter/my-time";
    api.get.mockResolvedValue({ data: { is_manager: false, can_manage_payroll: true } });
    render(<ThemeProvider theme={createTheme()}><MainNav token="payroll-token" /></ThemeProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Open account navigation" }));
    expect(await screen.findByText("Billing & Subscription")).toBeVisible();
    expect(screen.getByRole("link", { name: "Manager Dashboard" })).toBeVisible();
    expect(screen.queryByText("Stripe Hub")).toBeNull();
    expect(screen.queryByText("Checkout Pro & Payments")).toBeNull();
  });
});
