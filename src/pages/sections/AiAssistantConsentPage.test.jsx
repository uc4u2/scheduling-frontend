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
  expect(await screen.findByText(/Read only your own shifts/)).toBeVisible();
  expect(screen.queryByText(/Manager access/)).toBeNull();
  expect(screen.queryByText("Back to settings")).toBeNull();
  const approve = screen.getByRole("button", { name: "Approve" });
  expect(approve).toBeDisabled();
  expect(tenantAssistant.decide).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox", { name: /I approve/i }));
  fireEvent.click(approve);
  await waitFor(() => expect(tenantAssistant.decide).toHaveBeenCalledWith("demo", {
    decision: "approve", consent: true, scopes: ["employee.schedule.read"],
  }));
  window.localStorage.removeItem("token");
});
