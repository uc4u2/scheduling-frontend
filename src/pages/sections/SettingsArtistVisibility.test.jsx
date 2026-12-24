import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "../../utils/api";
import SettingsArtistVisibility from "./SettingsArtistVisibility";

jest.mock("../../utils/api", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

beforeEach(() => {
  jest.clearAllMocks();
  api.get.mockImplementation((url) => Promise.resolve({ data: url.includes("availability-permissions")
    ? { can_create_availability: false, can_close_slots: false, can_edit_availability: true, version: 4 }
    : {} }));
  api.post.mockResolvedValue({ data: { can_create_availability: false, can_close_slots: true, can_edit_availability: true, version: 5 } });
});

test("saving the close setting preserves the loaded individual edit setting", async () => {
  render(<SettingsArtistVisibility />);
  const close = await screen.findByRole("checkbox", { name: /settings.artist.permissions.closeSlots.label/ });
  expect(screen.getByRole("checkbox", { name: /settings.artist.permissions.editSlots.label/ })).toBeChecked();
  fireEvent.click(close);
  fireEvent.click(screen.getByRole("button", { name: "settings.artist.actions.save" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith(
    "/admin/availability-permissions",
    { can_close_slots: true, version: 4 },
    expect.any(Object)
  ));
  expect(screen.getByRole("checkbox", { name: /settings.artist.permissions.editSlots.label/ })).toBeChecked();
  expect(api.post).toHaveBeenCalledTimes(1);
});

test("cannot save default settings after the current policy fails to load", async () => {
  api.get.mockRejectedValue(new Error("unavailable"));
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  render(<SettingsArtistVisibility />);
  expect(await screen.findByRole("button", { name: "settings.artist.actions.save" })).toBeDisabled();
  expect(api.post).not.toHaveBeenCalled();
  consoleError.mockRestore();
});


test("an independent create grant submits only the changed flag and loaded version", async () => {
  render(<SettingsArtistVisibility />);
  fireEvent.click(await screen.findByRole("checkbox", { name: /permissions.createSlots.label/ }));
  fireEvent.click(screen.getByRole("button", { name: "settings.artist.actions.save" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith(
    "/admin/availability-permissions", { can_create_availability: true, version: 4 }, expect.any(Object)
  ));
});

test("a stale policy prevents overwriting another manager's changes", async () => {
  api.post.mockRejectedValueOnce({ response: { status: 409 } });
  render(<SettingsArtistVisibility />);
  fireEvent.click(await screen.findByRole("checkbox", { name: /permissions.createSlots.label/ }));
  fireEvent.click(screen.getByRole("button", { name: "settings.artist.actions.save" }));
  expect(await screen.findByText("settings.artist.permissions.conflict")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "settings.artist.actions.save" })).toBeDisabled();
  expect(api.post).toHaveBeenCalledTimes(1);
});

test("an incomplete policy cannot silently reset another permission", async () => {
  api.get.mockResolvedValue({ data: { can_close_slots: true } });
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  render(<SettingsArtistVisibility />);
  expect(await screen.findByRole("button", { name: "settings.artist.actions.save" })).toBeDisabled();
  expect(api.post).not.toHaveBeenCalled();
  consoleError.mockRestore();
});
