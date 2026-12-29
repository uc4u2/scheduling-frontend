import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import "../../i18n";

import api from "../../utils/api";
import PilotCalendar from "./AllEmployeeSlotsCalendar";
import useEmployeePermissions from "../../components/recruiter/useEmployeePermissions";

function AllEmployeeSlotsCalendar(props) {
  const permissions = useEmployeePermissions(props.token);
  return <PilotCalendar {...props} permissions={permissions} />;
}

jest.mock("react-router-dom", () => ({
  useParams: () => ({}),
  useNavigate: () => jest.fn(),
}), { virtual: true });

let mockFullCalendarProps;

jest.mock("../../utils/api", () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn(),
}));

jest.mock("./SecondMasterCalendar", () => ({
  useRecruiterMeetingHandler: () => ({
    handleRecruiterSaveMeeting: jest.fn(),
    handleRecruiterDirectBooking: jest.fn(),
  }),
}));

jest.mock("@fullcalendar/react", () => {
  const ReactModule = require("react");
  return ReactModule.forwardRef((props, ref) => {
    mockFullCalendarProps = props;
    ReactModule.useImperativeHandle(ref, () => ({
      getApi: () => ({ changeView: jest.fn(), today: jest.fn() }),
    }));
    return (
      <div data-testid="team-calendar">
        <div data-testid="calendar-timezone">{props.timeZone}</div>
        <button
          type="button"
          data-testid="select-october-14"
          onClick={() => props.dateClick({
            date: new Date("2026-10-14T04:00:00.000Z"),
            dateStr: "2026-10-14T00:00:00-04:00",
          })}
        >
          Select October 14
        </button>
        {props.events.map((event) => (
          <div key={event.id} data-testid={`calendar-event-${event.id}`}>
            {props.eventContent({
              event,
              timeText: "11:00",
            })}
          </div>
        ))}
      </div>
    );
  });
});

jest.mock("xlsx", () => ({
  utils: { json_to_sheet: jest.fn(), book_new: jest.fn(), book_append_sheet: jest.fn() },
  writeFile: jest.fn(),
}));
jest.mock("jspdf", () => jest.fn());
jest.mock("jspdf-autotable", () => ({}));

describe("AllEmployeeSlotsCalendar presentation", () => {
  beforeEach(() => {
    mockFullCalendarProps = null;
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
    localStorage.setItem("timezone", "America/Toronto");
    api.get.mockImplementation((url) => {
      if (url === "/api/departments") return Promise.resolve({ data: [{ id: 7, name: "Salon" }] });
      if (url === "/manager/recruiters") {
        return Promise.resolve({ data: { recruiters: [{ id: 19, first_name: "Lily", last_name: "Rahjoo", department_id: 7 }] } });
      }
      if (url === "/manager/calendar") {
        return Promise.resolve({
          data: {
            events: [{
              id: "avail-1-free-0",
              booked: false,
              recruiter_id: 19,
              department_id: 7,
              date: "2026-10-09",
              start_time: "11:00",
              end_time: "11:30",
              start: "2026-10-09T11:00:00-04:00",
              end: "2026-10-09T11:30:00-04:00",
              timezone: "America/Toronto",
            }],
          },
        });
      }
      if (url === "/api/manager/bookings") return Promise.resolve({ data: [] });
      if (url === "/api/employee/permissions") return Promise.resolve({ data: { is_manager: true, can_manage_team_availability: true, can_close_slots: true, can_edit_availability: true } });
      return Promise.resolve({ data: {} });
    });
  });

  it.each([
    ["unpaid", "completed", true, "Proceed to checkout"],
    ["partial_payment", "completed", true, "Collect remaining balance"],
    ["paid", "booked", true, "Manage payments"],
    ["paid", "booked", false, null],
    ["unpaid", "booked", true, null],
  ])("limits payment actions for %s, %s, team checkout %s", async (payment_status, status, allowed, action) => {
    const original = api.get.getMockImplementation();
    const booking = { id: 42, status, payment_status, client: { id: 2 },
      amount_contract: { status: "resolved", remaining_cents: 2500 },
      currency_contract: { status: "resolved", currency: "CAD" } };
    api.get.mockImplementation(url => {
      if (url === "/api/manager/bookings") return Promise.resolve({ data: [booking] });
      if (url === "/api/employee/permissions") return Promise.resolve({ data: { is_manager: true, can_manage_team_checkout: allowed } });
      return original(url);
    });
    render(<ThemeProvider theme={createTheme()}><AllEmployeeSlotsCalendar token="fixture"/></ThemeProvider>);
    await screen.findByTestId("team-calendar");
    const event = mockFullCalendarProps.events[0];
    act(() => mockFullCalendarProps.eventClick({ event: { ...event,
      extendedProps: { ...event.extendedProps, booked: true, appointment_ids: [42] } } }));
    await screen.findByRole("dialog", { name: "Client Booking" });
    for (const name of ["Proceed to checkout", "Collect remaining balance", "Manage payments"]) {
      expect(!!screen.queryByRole("button", { name })).toBe(action === name);
    }
    expect(!!screen.queryByRole("button", { name: "Refund" })).toBe(allowed && payment_status === "paid");
    fireEvent.click(screen.getByRole("button", { name: "Cancel booking" }));
    expect(screen.getByRole("button", { name: "Confirm cancellation" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep appointment" }));
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each(["free slot", "different appointment", "changed filter"])(
    "discards an old appointment response after selecting a %s", async next => {
      const original = api.get.getMockImplementation();
      let finish;
      const pending = new Promise(resolve => { finish = resolve; });
      api.get.mockImplementation(url => url === "/api/appointments/1002/details" ? pending : original(url));
      render(<ThemeProvider theme={createTheme()}><AllEmployeeSlotsCalendar token="fixture"/></ThemeProvider>);
      await screen.findByTestId("team-calendar");
      const event = mockFullCalendarProps.events[0];
      const clickAppointment = id => mockFullCalendarProps.eventClick({ event: {
        ...event, extendedProps: { ...event.extendedProps, booked: true, appointment_ids: [id] },
      } });
      act(() => clickAppointment(1002));
      expect(api.get).toHaveBeenCalledWith("/api/appointments/1002/details", expect.any(Object));
      if (next === "free slot") {
        act(() => mockFullCalendarProps.eventClick({ event }));
        await screen.findByRole("dialog", { name: "Available time" });
      } else if (next === "different appointment") {
        act(() => clickAppointment(1003));
        await screen.findByText("Booking ID: 1003");
      } else {
        fireEvent.click(screen.getByText("Filters & calendar options"));
        fireEvent.mouseDown(screen.getByLabelText("Employee"));
        fireEvent.click(await screen.findByRole("option", { name: "Lily Rahjoo" }));
      }
      await act(async () => finish({ data: { client: { full_name: "Old booking" } } }));
      expect(screen.queryByText("Old booking")).not.toBeInTheDocument();
      expect(screen.queryByText("Booking ID: 1002")).not.toBeInTheDocument();
      expect(screen.queryAllByRole("dialog")).toHaveLength(next === "changed filter" ? 0 : 1);
      expect(api.post).not.toHaveBeenCalled();
    },
  );

  it("a personal grant never enables team close or edit actions", async () => {
    const implementation = api.get.getMockImplementation();
    api.get.mockImplementation((url) => url === "/api/employee/permissions"
      ? Promise.resolve({ data: { can_close_slots: true, can_edit_availability: true, can_manage_team_availability: false } })
      : implementation(url));
    render(
      <ThemeProvider theme={createTheme()}>
        <AllEmployeeSlotsCalendar token="employee-token" timezone="America/Toronto" />
      </ThemeProvider>
    );
    await screen.findByTestId("team-calendar");
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/employee/permissions", expect.any(Object)));
    expect(screen.queryByRole("button", { name: "Close day" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit availability/ })).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  afterEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("shows employee names instead of internal ids and keeps filters collapsed", async () => {
    render(
      <ThemeProvider theme={createTheme()}>
        <AllEmployeeSlotsCalendar token="manager-token" timezone="America/Toronto" />
      </ThemeProvider>
    );

    expect((await screen.findAllByText("Lily Rahjoo")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Emp 19/)).not.toBeInTheDocument();
    expect(screen.queryByText(/• 19(?:\s|$)/)).not.toBeInTheDocument();
    expect(screen.getByText("Filters & calendar options")).toBeInTheDocument();
    expect(screen.getByText("Calendar timezone: America/Toronto")).toBeInTheDocument();
    expect(await screen.findByTestId("team-calendar")).toBeInTheDocument();
    expect(mockFullCalendarProps.height).toBe(540);
    expect(mockFullCalendarProps.expandRows).toBe(true);
    expect(mockFullCalendarProps.dayMaxEvents).toBe(true);
  });

  it("opens an individual artist slot directly in the all-employees view", async () => {
    render(<ThemeProvider theme={createTheme()}>
      <AllEmployeeSlotsCalendar token="manager-token" timezone="America/Toronto" />
    </ThemeProvider>);
    await screen.findAllByText("Lily Rahjoo");
    const event = mockFullCalendarProps.events[0];
    act(() => mockFullCalendarProps.eventClick({ event }));
    const dialog = await screen.findByRole("dialog", { name: "Available time" });
    expect(dialog).toHaveTextContent("Lily Rahjoo");
    fireEvent.click(screen.getByRole("button", { name: "Edit availability" }));
    expect(await screen.findByRole("button", { name: "Save changes" })).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it.each([
    { id: 43 },
    { recruiter: { id: 20 } },
    { availability_id: 99 },
    { local_start_time: "12:00" },
    { local_end_time: "13:00" },
  ])("rejects mismatched appointment information %j", async mismatch => {
    const original = api.get.getMockImplementation();
    api.get.mockImplementation(url => url === "/api/appointments/42/details"
      ? Promise.resolve({ data: { id: 42, recruiter: { id: 19 }, ...mismatch } }) : original(url));
    render(<ThemeProvider theme={createTheme()}><AllEmployeeSlotsCalendar token="fixture"/></ThemeProvider>);
    await screen.findByTestId("team-calendar");
    const event = mockFullCalendarProps.events[0];
    act(() => mockFullCalendarProps.eventClick({ event: { ...event,
      extendedProps: { ...event.extendedProps, booked: true, appointment_ids: [42] } } }));
    expect(await screen.findByText(/appointment or employee changed/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Client Booking" })).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("ignores a touch that ends on a different calendar event", async () => {
    render(<ThemeProvider theme={createTheme()}><AllEmployeeSlotsCalendar token="fixture"/></ThemeProvider>);
    const first = await screen.findByTestId("calendar-timezone");
    first.classList.add("fc-event");
    const down = new Event("pointerdown", { bubbles: true });
    Object.defineProperty(down, "pointerType", { value: "touch" });
    fireEvent(first, down);
    act(() => mockFullCalendarProps.eventClick({
      event: mockFullCalendarProps.events[0], el: screen.getByTestId(`calendar-event-${mockFullCalendarProps.events[0].id}`), jsEvent: { detail: 1 },
    }));
    expect(await screen.findByText(/appointment or employee changed/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("requires a specific appointment choice on a merged booking block", async () => {
    render(<ThemeProvider theme={createTheme()}>
      <AllEmployeeSlotsCalendar token="manager-token" timezone="America/Toronto" />
    </ThemeProvider>);
    await screen.findAllByText("Lily Rahjoo");
    const event = mockFullCalendarProps.events[0];
    act(() => mockFullCalendarProps.eventClick({
      event: { ...event, extendedProps: { ...event.extendedProps, booked: true, appointment_ids: [5, 6] } },
    }));
    expect(await screen.findByRole("dialog", { name: "Choose an appointment" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel booking" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Booking #6/ }));
    expect(await screen.findByRole("dialog", { name: "Client Booking" })).toHaveTextContent(/Booking ID: 6/);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("opens a mobile deep link on the requested employee/day and scrolls to daily slots", async () => {
    window.history.replaceState(
      {},
      "",
      "/manager/advanced-management?panel=slots&recruiterId=19&date=2026-10-09&focus=day-slots"
    );
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: query.includes("max-width"),
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
    window.requestAnimationFrame = (callback) => callback();
    Element.prototype.scrollIntoView = jest.fn();

    render(
      <ThemeProvider theme={createTheme()}>
        <AllEmployeeSlotsCalendar token="manager-token" timezone="America/Toronto" />
      </ThemeProvider>
    );

    await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    }));
    fireEvent.click(screen.getByText("Filters & calendar options"));
    expect(screen.getByLabelText("Employee")).toHaveTextContent("Lily Rahjoo");
    expect(screen.getByText(/Friday, October 9, 2026/)).toBeInTheDocument();
  });

  it("uses the selected employee timezone for display, day grouping, and mutation dates", async () => {
    localStorage.setItem("timezone", "America/Los_Angeles");
    api.get.mockImplementation((url) => {
      if (url === "/api/departments") return Promise.resolve({ data: [{ id: 7, name: "Salon" }] });
      if (url === "/manager/recruiters") {
        return Promise.resolve({ data: { recruiters: [{
          id: 19,
          first_name: "Lily",
          last_name: "Rahjoo",
          department_id: 7,
          timezone: null,
          effective_timezone: "America/Toronto",
        }] } });
      }
      if (url === "/manager/calendar") {
        return Promise.resolve({ data: { events: [{
          id: "avail-midnight",
          booked: false,
          recruiter_id: 19,
          department_id: 7,
          date: "2026-10-14",
          start_time: "00:30",
          end_time: "01:00",
          start: "2026-10-14T00:30:00-04:00",
          end: "2026-10-14T01:00:00-04:00",
          timezone: "America/Toronto",
        }] } });
      }
      if (url === "/api/manager/bookings") return Promise.resolve({ data: [] });
      if (url === "/api/employee/permissions") return Promise.resolve({ data: { is_manager: true, can_manage_team_availability: true, can_close_slots: true, can_edit_availability: true } });
      return Promise.resolve({ data: {} });
    });
    api.post.mockResolvedValue({ data: { deleted: 1, skipped_booked: 2, skipped_manager_created: 3 } });

    render(
      <ThemeProvider theme={createTheme()}>
        <AllEmployeeSlotsCalendar token="manager-token" timezone="America/Los_Angeles" />
      </ThemeProvider>
    );

    await screen.findByTestId("team-calendar");
    fireEvent.click(screen.getByText("Filters & calendar options"));
    fireEvent.mouseDown(screen.getByLabelText("Employee"));
    fireEvent.click(await screen.findByRole("option", { name: "Lily Rahjoo" }));

    await waitFor(() => expect(screen.getByTestId("calendar-timezone")).toHaveTextContent("America/Toronto"));
    expect(mockFullCalendarProps.events[0].start).toBe("2026-10-14T00:30:00-04:00");

    fireEvent.click(screen.getByTestId("select-october-14"));
    expect(await screen.findByText(/Wednesday, October 14, 2026/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close day" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      "/api/manager/availability/close-day",
      { recruiter_id: 19, date: "2026-10-14" },
      expect.any(Object)
    ));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Close entire day" })).not.toBeInTheDocument());
    expect(await screen.findByText(/Manager-created slots protected: 3/)).toHaveTextContent("Slots with existing appointments skipped: 2");
    expect(api.delete).not.toHaveBeenCalled();

    api.post.mockRejectedValueOnce({ response: { data: { error: "Protection check failed" } } });
    fireEvent.click(screen.getByRole("button", { name: "Close day" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Protection check failed")).toBeInTheDocument();
    expect(api.delete).not.toHaveBeenCalled();
  });
});
