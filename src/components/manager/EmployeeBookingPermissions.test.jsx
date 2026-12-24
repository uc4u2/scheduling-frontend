import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import EmployeeBookingPermissions from "./EmployeeBookingPermissions";
import api from "../../utils/api";
import "../../i18n";

jest.mock("../../utils/api", () => ({ patch: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

test.each([
  ["Cancel own bookings", "allow_cancel_bookings"],
  ["Mark own bookings as no-show", "allow_mark_no_show"],
  ["View clients", "allow_view_clients"],
])("patches only %s and confirms the grant on success", async (name, field) => {
  api.patch.mockResolvedValueOnce({});
  const onSaved = jest.fn();
  render(<EmployeeBookingPermissions employee={{ id: 42 }} onSaved={onSaved} />);
  fireEvent.click(screen.getByRole("checkbox", { name }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(field, true));
  expect(api.patch).toHaveBeenCalledWith("/manager/recruiters/42", { [field]: true });
  expect(screen.queryByRole("checkbox", { name: /edit bookings/i })).not.toBeInTheDocument();
});

test("a rejected grant leaves the previous value visible", async () => {
  api.patch.mockRejectedValueOnce({ response: { status: 403 } });
  const onSaved = jest.fn();
  render(<EmployeeBookingPermissions employee={{ id: 42, allow_cancel_bookings: true }} onSaved={onSaved} />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Cancel own bookings" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
  expect(screen.getByRole("checkbox", { name: "Cancel own bookings" })).toBeChecked();
});
