import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Tenant360Page from "./Tenant360Page";

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock("react-router-dom", () => ({ useParams: () => ({ companyId: "7" }) }), { virtual: true });
jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("../../api/platformAdminApi", () => ({ __esModule: true, default: { get: (...args) => mockGet(...args), post: (...args) => mockPost(...args) } }));
jest.mock("../../utils/api", () => ({ API_BASE_URL: "https://api.example.test" }));
jest.mock("../../config/origins", () => ({ APP_ORIGIN: "https://app.example.test" }));
jest.mock("../components/OfferAssignmentDialog", () => () => null);

const tenant = {
  id: 7, name: "Example Studio", slug: "example-studio", account_status: "active", website: {}, entitlements: {}, stats: {},
  website_design_assignments: [{ id: 12, status: "available", promotion: { campaign_name: "Growth campaign", promotion_code: "GROWTH", original_amount: 150000, final_amount: 70000, currency: "usd" } }],
};

beforeEach(() => {
  mockGet.mockImplementation((path) => {
    if (path === "/auth/me") return Promise.resolve({ data: { role: "platform_owner" } });
    if (path === "/tenants/7") return Promise.resolve({ data: tenant });
    if (path === "/tenants/7/users") return Promise.resolve({ data: { users: [] } });
    if (path === "/tenants/7/billing/events") return Promise.resolve({ data: { events: [], risk_events: [] } });
    if (path === "/tenants/7/notes") return Promise.resolve({ data: { notes: [] } });
    return Promise.resolve({ data: {} });
  });
  mockPost.mockResolvedValue({ data: {} });
});

test("owner must confirm assignment revocation and sees the result", async () => {
  render(<Tenant360Page />);
  fireEvent.click(await screen.findByRole("button", { name: "Revoke" }));
  expect(mockPost).not.toHaveBeenCalled();
  const dialog = screen.getByRole("dialog", { name: "Revoke this assigned offer?" });
  expect(within(dialog).getByText(/does not change a separately eligible public code/i)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Revoke assignment" }));
  await waitFor(() => expect(mockPost).toHaveBeenCalledWith("/website-design/offer-assignments/12/revoke"));
  expect(await screen.findByText("Offer assignment revoked.")).toBeInTheDocument();
});

test("non-owner is not offered assignment management controls", async () => {
  const defaultGet = mockGet.getMockImplementation();
  mockGet.mockImplementation((path) => path === "/auth/me" ? Promise.resolve({ data: { role: "platform_support" } }) : defaultGet(path));
  render(<Tenant360Page />);
  expect(await screen.findByText("Growth campaign")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Revoke" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Assign another offer" })).not.toBeInTheDocument();
});
