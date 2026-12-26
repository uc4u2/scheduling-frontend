import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AddRecruiter from "./AddRecruiter";
import mockApi, { payrollSetupApi } from "./utils/api";

jest.mock("./utils/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
  payrollSetupApi: {
    listWorkLocations: jest.fn(),
    getPayrollSetupProfile: jest.fn(),
  },
}));
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("./components/billing/useBillingStatus", () => () => ({ status: {} }));
jest.mock("./pages/sections/management/components/AddMemberHelpDrawer", () => () => null);
jest.mock("./pages/sections/management/components/TeamMemberImportDialog", () => () => null);
jest.mock("./components/TimezoneSelect", () => () => null);
jest.mock("./pages/sections/hooks/useRecruiterDepartments", () => ({ useDepartments: () => [] }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, fallback) => fallback || key }) }));

test("AddRecruiter can keep a new employee private from the initial request", async () => {
  mockApi.get.mockResolvedValue({ data: {} });
  mockApi.post.mockResolvedValue({ data: {} });
  payrollSetupApi.listWorkLocations.mockResolvedValue({ items: [] });
  payrollSetupApi.getPayrollSetupProfile.mockResolvedValue({ profile: {} });
  render(<AddRecruiter />);
  const publicBooking = await screen.findByRole("checkbox", { name: /allow public booking/i });
  expect(publicBooking).toBeChecked();
  fireEvent.click(publicBooking);
  fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: "Test" } });
  fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: "Barber" } });
  fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "test-barber@example.test" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /confirm I am authorized/i }));
  fireEvent.click(screen.getByRole("button", { name: /Add team member/i }));
  await waitFor(() => expect(mockApi.post).toHaveBeenCalledWith(
    "/manager/recruiters",
    expect.objectContaining({ allow_public_booking: false, role: "recruiter", confirm_authority: true }),
    expect.any(Object),
  ));
});
