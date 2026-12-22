import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { AppointmentSelectionActions, AppointmentSelectionSummary } from "./AppointmentSelectionActions";

jest.mock("../../utils/api", () => ({ api: {} }));
jest.mock("../../embed", () => ({ useNavWithEmbed: () => jest.fn() }));
jest.mock("react-router-dom", () => ({ useLocation: () => ({ search: "" }) }), { virtual: true });
jest.mock("../../utils/tenant", () => ({ getTenantHostMode: () => "custom" }));
jest.mock("./PackageRecurringSelection", () => () => null);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, value) => typeof value === "string" ? value : value?.defaultValue || key }) }));

const service = { id: 2, name: "Studio rental", base_price: 40 };
const artist = { id: 7, full_name: "Provider" };
const slot = { date: "2027-01-30", start_time: "12:00", start_utc: "2027-01-30T20:00:00Z", timezone: "America/Vancouver" };
const oldItem = { id: "first", service_id: 1, artist_id: 7, service_name: "Workshop", price: 260, date: slot.date, start_time: "10:00", timezone: slot.timezone, hold_started_at: new Date().toISOString() };
function makeSelection() {
  return { ready: true, minutes: 10, items: [oldItem], info: { display_currency: "CAD" }, save: jest.fn(), browse: jest.fn(), viewBasket: jest.fn(), remove: jest.fn(), change: jest.fn() };
}

test("the only current forward action saves the selected service before Review", () => {
  const selection = makeSelection();
  const onReview = jest.fn(() => expect(selection.save).toHaveBeenCalledWith(service, artist, slot));
  render(<><AppointmentSelectionActions {...{ selection, service, artist, slot, onReview }} /><AppointmentSelectionSummary selection={selection} hasCurrentSelection /></>);
  expect(screen.queryByRole("button", { name: "Continue to Review" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Review Basket" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Continue", exact: true }));
  expect(selection.save).toHaveBeenCalledTimes(1);
  expect(onReview).toHaveBeenCalledWith(slot);
});

test("Add Another Service saves the slot before returning to the tenant catalogue", () => {
  const selection = makeSelection();
  selection.browse.mockImplementation(() => expect(selection.save).toHaveBeenCalledWith(service, artist, slot));
  const onReview = jest.fn();
  render(<AppointmentSelectionActions {...{ selection, service, artist, slot, onReview }} />);
  fireEvent.click(screen.getByRole("button", { name: /Add Another Service/ }));
  expect(selection.save).toHaveBeenCalledTimes(1);
  expect(selection.browse).toHaveBeenCalledTimes(1);
  expect(onReview).not.toHaveBeenCalled();
});

test("a save failure keeps the customer on the selected appointment", () => {
  const selection = makeSelection();
  selection.save.mockImplementation(() => { throw new Error("Unable to save this appointment. Please try again."); });
  const onReview = jest.fn();
  render(<AppointmentSelectionActions {...{ selection, service, artist, slot, onReview }} />);
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Unable to save this appointment");
  expect(onReview).not.toHaveBeenCalled();
  expect(selection.browse).not.toHaveBeenCalled();
});

test("existing basket is collapsible and accessible without a current explicit choice", () => {
  const selection = makeSelection();
  render(<AppointmentSelectionSummary selection={selection} />);
  expect(document.querySelector("details")).not.toHaveAttribute("open");
  expect(screen.getByText(/1 appointment.*260/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Review Basket" }));
  expect(selection.viewBasket).toHaveBeenCalledTimes(1);
  document.querySelector("details").open = true;
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  expect(selection.change).toHaveBeenCalledWith(oldItem);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(selection.remove).toHaveBeenCalledWith(oldItem.id);
});
