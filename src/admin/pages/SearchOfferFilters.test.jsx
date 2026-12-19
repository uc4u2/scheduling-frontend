import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SearchPage from "./SearchPage";

const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../../api/platformAdminApi", () => ({ __esModule: true, default: { get: (...args) => mockGet(...args), post: (...args) => mockPost(...args) } }));
jest.mock("../../components/TimezoneSelect", () => () => null);
jest.mock("../components/OfferAssignmentDialog", () => () => null);

beforeEach(() => {
  mockPost.mockReset();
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

test("loads and selects businesses beyond the first 200 results", async () => {
  const tenants = Array.from({ length: 250 }, (_, index) => ({ id: index + 1, name: `Business ${index + 1}`, slug: `business-${index + 1}` }));
  mockGet.mockImplementation((path, options) => path === "/tenants"
    ? Promise.resolve({ data: { total: 250, tenants: tenants.slice(options.params.offset || 0, (options.params.offset || 0) + options.params.limit), selection_bounds: {} } })
    : Promise.resolve({ data: { promotions: [] } }));
  render(<SearchPage />);
  fireEvent.click(screen.getByRole("button", { name: "Search + Filters" }));
  expect(await screen.findByText("Business 1")).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /rows per page/i }));
  fireEvent.click(screen.getByRole("option", { name: "100" }));
  fireEvent.click(screen.getByRole("button", { name: /next page/i }));
  fireEvent.click(screen.getByRole("button", { name: /next page/i }));
  expect(await screen.findByText("Business 201")).toBeInTheDocument();
  expect(mockGet).toHaveBeenCalledWith("/tenants", { params: expect.objectContaining({ limit: 100, offset: 200 }) });
  fireEvent.click(screen.getByRole("checkbox", { name: "Select current page" }));
  expect(screen.getByText("50 businesses selected")).toBeInTheDocument();
}, 20000);

test("exports only the reviewed contacts snapshot and prompts for a new review on failure", async () => {
  mockGet.mockImplementation((path) => Promise.resolve({ data: path === "/tenants" ? { tenants: [{ id: 1, name: "Fictional business", slug: "fictional" }], total: 1 } : { promotions: [] } }));
  mockPost.mockImplementation((path) => path.endsWith("google-contacts-preview")
    ? Promise.resolve({ data: { summary: { businesses_selected: 1, eligible_unique_recipients: 1 }, review_token: "reviewed-token" } })
    : Promise.reject(new Error("expired")));
  render(<SearchPage />);
  fireEvent.click(screen.getByRole("button", { name: "Search + Filters" }));
  await screen.findByText("Fictional business");
  fireEvent.click(screen.getByRole("checkbox", { name: "Select current page" }));
  fireEvent.click(screen.getByRole("button", { name: "Export selected contacts" }));
  const download = await screen.findByRole("button", { name: "Download Google Contacts CSV" });
  await waitFor(() => expect(download).toBeEnabled());
  fireEvent.click(download);
  await waitFor(() => expect(mockPost).toHaveBeenCalledWith("/tenant-audience/google-contacts.csv", { review_token: "reviewed-token", label: "Schedulaa" }, { responseType: "blob" }));
  expect(await screen.findByText(/review contacts again/i)).toBeInTheDocument();
  expect(download).toBeDisabled();
});
