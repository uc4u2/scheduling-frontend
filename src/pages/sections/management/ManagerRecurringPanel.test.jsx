import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ManagerRecurringPanel from "./ManagerRecurringPanel";
import api from "../../../utils/api";

jest.mock("../../../utils/api", () => ({ __esModule: true, default: { post: jest.fn() } }));

const first = { date: "2027-01-04", start_time: "10:00", timezone: "America/Vancouver",
  start_utc: "2027-01-04T17:00:00Z", artist_id: 1, service_id: 2, service_name: "Training" };

it.each([20, 52])("allows manager preview for %s appointments without applying the customer limit", async count => {
  api.post.mockResolvedValue({ data: { occurrences: [], available_credits: null } });
  render(<ManagerRecurringPanel first={first} others={[]} auth={{}} onAdd={jest.fn()} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText("Total appointments"), { target: { value: String(count) } });
  fireEvent.click(screen.getByRole("button", { name: "Check Availability" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/manager/booking-draft/recurring-preview", expect.objectContaining({ count }), {}));
});

it("rejects 53 appointments and requires explicit resolution of unavailable occurrences", async () => {
  const onAdd = jest.fn();
  api.post.mockResolvedValue({ data: { occurrences: [
    { index: 0, requested_date: first.date, requested_time: "10:00", status: "available", options: [first] },
    { index: 1, requested_date: "2027-01-11", requested_time: "10:00", status: "unavailable", options: [] }
  ], available_credits: 1 } });
  render(<ManagerRecurringPanel first={first} others={[]} auth={{}} onAdd={onAdd} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText("Total appointments"), { target: { value: "53" } });
  expect(screen.getByRole("button", { name: "Check Availability" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Total appointments"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Check Availability" }));
  const add = await screen.findByRole("button", { name: "Add 1 appointment" });
  expect(add).toBeDisabled();
  fireEvent.mouseDown(screen.getAllByRole("combobox")[2]);
  fireEvent.click(screen.getByRole("option", { name: "Exclude occurrence" }));
  expect(add).not.toBeDisabled();
  fireEvent.click(add);
  expect(onAdd).toHaveBeenCalledWith([first]);
});

it("displays a Vancouver option using the same instant as the submitted occurrence", async () => {
  const onAdd = jest.fn();
  api.post.mockResolvedValue({ data: { occurrences: [
    { index: 0, requested_date: first.date, requested_time: first.start_time, status: "available", options: [first] },
  ] } });
  render(<ManagerRecurringPanel first={first} others={[]} auth={{}} onAdd={onAdd} onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Check Availability" }));
  expect(await screen.findByText("2027-01-04 · 10:00 · America/Vancouver")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Add 1 appointment/i }));
  expect(onAdd).toHaveBeenCalledWith([first]);
});
