import React from "react";
import { render, screen } from "@testing-library/react";
import ManagerSlots from "./ManagerSlots";
import api from "../../utils/api";

jest.mock("../../utils/api", () => ({ get: jest.fn() }));
jest.mock("./ClassicManagerSlots", () => () => <div>Classic Slots</div>);
jest.mock("./AllEmployeeSlotsCalendar", () => () => <div>Team pilot</div>);

it.each([
  [{ is_manager: true, booking_calendar_pilot: true }, "Team pilot"],
  [{ is_manager: true, booking_calendar_pilot: false }, "Classic Slots"],
  [{ is_manager: true }, "Classic Slots"],
  [{ is_manager: false, booking_calendar_pilot: true }, "Classic Slots"],
  [{}, "Classic Slots"],
])("uses only the current authenticated rollout response %j", async (data, expected) => {
  api.get.mockResolvedValueOnce({ data });
  const { rerender } = render(<ManagerSlots token="fixture" />);
  expect(await screen.findByText(expected)).toBeInTheDocument();
  api.get.mockRejectedValueOnce(new Error("Unavailable"));
  rerender(<ManagerSlots token="different-fixture" />);
  expect(screen.queryByText("Team pilot")).not.toBeInTheDocument();
  expect(await screen.findByText("Classic Slots")).toBeInTheDocument();
});
