import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SearchPage from "./SearchPage";

const mockGet = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../../api/platformAdminApi", () => ({ __esModule: true, default: { get: (...args) => mockGet(...args), post: jest.fn() } }));
jest.mock("../../components/TimezoneSelect", () => () => null);
jest.mock("../components/OfferAssignmentDialog", () => () => null);

beforeEach(() => {
  mockGet.mockResolvedValue({ data: { tenants: [], promotions: [] } });
});

test("applies the selected tier and derived expired assignment filter to tenant search", async () => {
  render(<SearchPage />);
  fireEvent.click(screen.getByRole("button", { name: "Offer and consent filters" }));
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Service" }));
  fireEvent.click(screen.getByRole("option", { name: "Growth" }));
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Offer status" }));
  fireEvent.click(screen.getByRole("option", { name: "expired" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply offer filters" }));
  await waitFor(() => expect(mockGet).toHaveBeenCalledWith("/tenants", { params: expect.objectContaining({ service_key: "website_design_growth", assignment_status: "expired" }) }));
});
