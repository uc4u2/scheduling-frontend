import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PackageRecurringSelection from "./PackageRecurringSelection";
import { api } from "../../utils/api";

jest.mock("../../utils/api", () => ({ api: { get: jest.fn(), post: jest.fn() } }));
jest.mock("../../utils/clientSession", () => ({
  CLIENT_SESSION_STATE_EVENT: "synthetic-session-state",
  readClientCredential: () => ({ kind: "client" }),
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, value) => typeof value === "string" ? value : value?.defaultValue || key }),
}));

const service = { id: 12, allow_packages: true };
const artist = { id: 7, full_name: "Fictional provider" };
const slot = { date: "2027-01-30", start_time: "10:00", start_utc: "2027-01-30T18:00:00Z", timezone: "America/Vancouver" };
const selected = { ...slot, client_package_id: 8, recurrence_token: "server-choice" };
const packages = [{ id: 8, name: "Fictional package", available_credits: 3, maximum: 3 }];

function renderSelection(overrides = {}) {
  const selection = {
    slug: "fixture", ready: true, minutes: 10, items: [], info: { recurring_package_enabled: true },
    saveSeries: jest.fn(), ...overrides,
  };
  render(<PackageRecurringSelection selection={selection} service={service} artist={artist} slot={slot} />);
  return selection;
}

beforeEach(() => {
  jest.clearAllMocks();
  api.get.mockResolvedValue({ data: packages });
});

test("disabled business does not request eligibility or offer recurring booking", () => {
  renderSelection({ info: { recurring_package_enabled: false } });
  expect(screen.queryByText("Schedule Recurring Sessions")).toBeNull();
  expect(api.get).not.toHaveBeenCalled();
});

test("requires package choice, respects limits and explicitly resolves unavailable occurrences", async () => {
  api.post.mockResolvedValue({ data: { occurrences: [
    { index: 0, status: "available", requested_date: slot.date, requested_time: slot.start_time, options: [selected] },
    { index: 1, status: "unavailable", requested_date: "2027-02-06", requested_time: "10:00", options: [] },
  ] } });
  const selection = renderSelection();
  fireEvent.click(await screen.findByRole("button", { name: "Schedule Recurring Sessions" }));
  const preview = screen.getByRole("button", { name: "Check Availability" });
  expect(preview).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Choose package"), { target: { value: "8" } });
  fireEvent.change(screen.getByLabelText("Total appointments (including first)"), { target: { value: "4" } });
  expect(preview).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Total appointments (including first)"), { target: { value: "2" } });
  fireEvent.click(preview);
  const append = await screen.findByRole("button", { name: "Add 1 appointment to basket" });
  expect(append).toBeDisabled();
  fireEvent.change(screen.getAllByLabelText("Appointment choice")[1], { target: { value: "exclude" } });
  await waitFor(() => expect(append).toBeEnabled());
  fireEvent.click(append);
  expect(selection.saveSeries).toHaveBeenCalledWith(service, artist, [selected]);
  expect(api.post).toHaveBeenCalledTimes(1);
});
