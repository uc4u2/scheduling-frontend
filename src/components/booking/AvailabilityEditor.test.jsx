import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import api from "../../utils/api";
import AvailabilityEditor from "./AvailabilityEditor";
import { EventLabel } from "./BookingCalendar";

jest.mock("../../utils/api", () => ({ post: jest.fn() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ i18n: { language: "en" } }) }));

test("partial block reviews server intervals and requires a new preview if the slot changed", async () => {
  const onBlocked = jest.fn();
  const url = "/api/employee/availability/7/block";
  const slot = { localDate: "2027-01-12", startHH: "09:00", endHH: "18:00", tz: "America/Toronto" };
  const cut = { date: slot.localDate, start_time: "14:00", end_time: "16:00" };
  api.post.mockResolvedValueOnce({ data: {
    version: "v1", remaining_minutes: 420,
    after: [
      { start_utc: "a", start_time: "09:00", end_time: "14:00" },
      { start_utc: "b", start_time: "16:00", end_time: "18:00" },
    ],
  }}).mockRejectedValueOnce({ response: { data: { error: "Slot changed" } } });
  render(<AvailabilityEditor mobile slot={slot} blockUrl={url} onBlocked={onBlocked} onClose={jest.fn()}/>);
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: cut.start_time } });
  fireEvent.change(screen.getByLabelText("End time"), { target: { value: cut.end_time } });
  fireEvent.click(screen.getByText("Review block"));
  expect(await screen.findByText("9:00 AM – 2:00 PM")).toBeInTheDocument();
  expect(screen.getByText("4:00 PM – 6:00 PM")).toBeInTheDocument();
  expect(api.post).toHaveBeenCalledWith(url, cut);
  expect(onBlocked).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Confirm block"));
  expect(await screen.findByText("Slot changed")).toBeInTheDocument();
  expect(api.post).toHaveBeenLastCalledWith(url, { ...cut, version: "v1" });
  expect(screen.getByText("Review block")).toBeEnabled();
  expect(onBlocked).not.toHaveBeenCalled();
});

test("an appointment with masked identity displays only the permitted service and time", () => {
  const event = {
    start: "2027-01-12T14:00:00Z", end: "2027-01-12T15:00:00Z", title: "Private customer",
    extendedProps: { __kind: "appointment", service_name: "Haircut" },
  };
  render(<EventLabel event={event} zone="America/Toronto"/>);
  expect(screen.getByText("Haircut")).toBeInTheDocument();
  expect(screen.getByText("9:00–10:00 AM")).toBeInTheDocument();
  expect(screen.queryByText("Private customer")).not.toBeInTheDocument();
});
