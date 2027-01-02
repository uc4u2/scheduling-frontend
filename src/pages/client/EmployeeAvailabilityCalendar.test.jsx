import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import EmployeeAvailabilityCalendar from "./EmployeeAvailabilityCalendar";
import { api } from "../../utils/api";

jest.mock(
  "react-router-dom",
  () => ({
    useParams: () => ({}),
    useNavigate: () => jest.fn(),
  }),
  { virtual: true }
);

jest.mock("../../utils/api", () => ({
  api: { get: jest.fn() },
}));

jest.mock("../../utils/timezone", () => ({
  getUserTimezone: () => "America/Toronto",
}));

const ymd = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

describe("EmployeeAvailabilityCalendar", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    api.get.mockReset();
  });

  function renderManagerSlot(startISO) {
    const selected = jest.fn();
    const row = { date: "2027-11-07", start_time: "01:30", end_time: "02:30",
      timezone: "America/Toronto", availability_id: 42, start_utc: "2027-11-07T06:30:00Z",
      end_utc: "2027-11-07T07:30:00Z", type: "available" };
    api.get.mockImplementation(url => Promise.resolve({ data: { slots: url.endsWith("/availability") ? [row] : [] } }));
    render(<EmployeeAvailabilityCalendar companySlug="studio" artistId="2" serviceId="1"
      autoSelectFirstTime={false} onSlotSelect={selected} managerDraftItems={[]}
      initialManagerSlot={{ localDate: row.date, tz: row.timezone, availability_id: 42,
        startISO }}/>);
    return { selected, row };
  }

  it("prefills the exact available occurrence for a manager", async () => {
    const { selected, row } = renderManagerSlot("2027-11-07T01:30:00-05:00");
    await waitFor(() => expect(selected).toHaveBeenCalledWith(expect.objectContaining({ start_utc: row.start_utc })));
    expect(selected).toHaveBeenCalledTimes(1);
  });

  it("rejects the other occurrence of the same local time", async () => {
    const { selected } = renderManagerSlot("2027-11-07T01:30:00-04:00");
    expect(await screen.findByText(/no longer available for this service/)).toBeInTheDocument();
    expect(selected).not.toHaveBeenCalled();
  });

  const mockAvailability = ({ timezone }) => {
    const todayKey = ymd(new Date());
    api.get.mockImplementation((url) => {
      if (url.endsWith("/availability")) {
        return Promise.resolve({
          data: {
            slots: [
              {
                date: todayKey,
                start_time: "09:00",
                end_time: "10:00",
                ...(timezone ? { timezone } : {}),
              },
            ],
          },
        });
      }
      if (url.includes("/availability-by-artist/")) {
        return Promise.resolve({ data: { slots: [] } });
      }
      if (url.includes("/service/")) {
        return Promise.resolve({ data: { name: "Consultation", base_price: 80 } });
      }
      return Promise.resolve({ data: {} });
    });
  };

  it("prefers the slot timezone over a different browser timezone", async () => {
    mockAvailability({ timezone: "America/Los_Angeles" });

    render(
      <EmployeeAvailabilityCalendar
        companySlug="test-studio"
        artistId="7"
        serviceId="12"
        serviceName="Consultation"
      />
    );

    expect(await screen.findByText("TZ: America/Los_Angeles")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(
      "/public/test-studio/availability-by-artist/7",
      expect.objectContaining({ params: { service_id: "12" } })
    );
    expect(screen.queryByText("TZ: America/Toronto")).not.toBeInTheDocument();
  });

  it("falls back to the browser timezone when the slot timezone is missing", async () => {
    mockAvailability({ timezone: null });

    render(
      <EmployeeAvailabilityCalendar
        companySlug="test-studio"
        artistId="7"
        serviceId="12"
        serviceName="Consultation"
      />
    );

    expect(await screen.findByText("TZ: America/Toronto")).toBeInTheDocument();
  });

  it("keeps the known provider timezone when the selected day has no slots", async () => {
    api.get.mockResolvedValue({ data: { slots: [] } });
    render(<EmployeeAvailabilityCalendar companySlug="test-studio" artistId="7" serviceId="12"
      providerTimezone="America/Los_Angeles" serviceName="Consultation" />);
    expect(await screen.findByText("TZ: America/Los_Angeles")).toBeInTheDocument();
    expect(screen.queryByText("TZ: America/Toronto")).not.toBeInTheDocument();
  });

  it("hands off the selected occurrence when two slots have the same wall time", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2027-11-07T12:00:00Z"));
    try {
      const slots = ["2027-11-07T05:15:00Z", "2027-11-07T06:15:00Z"].map(
        (start_utc, index) => ({
          date: "2027-11-07", start_time: "01:15", end_time: "01:45",
          timezone: "America/Toronto", start_utc, availability_id: index + 1,
          end_utc: index === 0 ? "2027-11-07T05:45:00Z" : "2027-11-07T06:45:00Z",
        })
      );
      api.get.mockImplementation((url) => Promise.resolve({
        data: url.endsWith("/availability") ? { slots } : { slots: [] },
      }));
      const onSlotSelect = jest.fn();
      render(
        <EmployeeAvailabilityCalendar companySlug="test-studio" artistId="7"
          serviceId="12" serviceName="Consultation" onSlotSelect={onSlotSelect} />
      );
      const options = await screen.findAllByRole("button", { name: /^01:15/ });
      expect(options).toHaveLength(2);
      expect(options[0]).toHaveTextContent("UTC-04:00");
      expect(options[1]).toHaveTextContent("UTC-05:00");
      fireEvent.click(options[1]);
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      expect(onSlotSelect).toHaveBeenCalledWith(expect.objectContaining({
        start_time: "01:15", start_utc: slots[1].start_utc,
        end_utc: slots[1].end_utc, availability_id: 2,
        timezone: "America/Toronto",
      }));
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps the calendar stable while another date loads and does not auto-scroll", async () => {
    const today = new Date();
    const todayKey = ymd(today);
    let dayRequestCount = 0;
    const pendingDayRequest = new Promise(() => {});
    const scrollIntoView = jest.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;

    api.get.mockImplementation((url) => {
      if (url.endsWith("/availability")) {
        dayRequestCount += 1;
        if (dayRequestCount > 1) return pendingDayRequest;
        return Promise.resolve({
          data: {
            slots: [
              {
                date: todayKey,
                start_time: "07:00",
                end_time: "08:00",
                timezone: "America/Toronto",
              },
            ],
          },
        });
      }
      if (url.includes("/availability-by-artist/")) {
        return Promise.resolve({ data: { slots: [] } });
      }
      if (url.includes("/service/")) {
        return Promise.resolve({ data: { name: "Consultation", base_price: 80 } });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <EmployeeAvailabilityCalendar
        companySlug="test-studio"
        artistId="7"
        serviceId="12"
        serviceName="Consultation"
      />
    );

    expect(await screen.findByText("Choose a time — Consultation")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /^07:00/ })).toBeInTheDocument();
    expect(scrollIntoView).not.toHaveBeenCalled();

    const nextAvailableDateButton = screen
      .getAllByRole("button")
      .find((button) => button.getAttribute("aria-pressed") === "false" && !button.disabled);
    expect(nextAvailableDateButton).toBeTruthy();
    fireEvent.click(nextAvailableDateButton);

    expect(await screen.findByRole("status", {}, { timeout: 1500 })).toHaveTextContent("Checking this day…");
    expect(screen.queryByRole("button", { name: /^07:00/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Previous month")).toBeInTheDocument();
    expect(screen.getByLabelText("Next month")).toBeInTheDocument();
    expect(scrollIntoView).not.toHaveBeenCalled();
    await waitFor(() => expect(dayRequestCount).toBe(2));
  });
  it("uses a single inline time picker on embedded mobile provider pages", async () => {
    const original = window.matchMedia;
    const previous = window.location.href;
    window.history.replaceState({}, "", "/test-studio/services/12/employees/7?embed=1");
    window.matchMedia = jest.fn(query => ({ matches: true, media: query, addListener: jest.fn(), removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: jest.fn() }));
    try {
      mockAvailability({ timezone: "America/Los_Angeles" });
      render(<EmployeeAvailabilityCalendar companySlug="test-studio" artistId="7" serviceId="12"
        providerTimezone="America/Los_Angeles" renderSelectionActions={() => <button>Continue selected appointment</button>} />);
      fireEvent.click(await screen.findByRole("button", { name: "09:00" }));
      expect(await screen.findByRole("button", { name: "Continue selected appointment" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Close available times" })).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "09:00" })).toHaveLength(1);
    } finally {
      window.matchMedia = original;
      window.history.replaceState({}, "", previous);
    }
  });

  it("closes the mobile drawer after explicitly choosing a time, including the preselected first time", async () => {
    const original = window.matchMedia;
    window.matchMedia = jest.fn(query => ({ matches: true, media: query, addListener: jest.fn(), removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: jest.fn() }));
    try {
      mockAvailability({ timezone: "America/Los_Angeles" });
      const { rerender } = render(<EmployeeAvailabilityCalendar companySlug="test-studio" artistId="7" serviceId="12"
        providerTimezone="America/Los_Angeles" renderSelectionActions={() => <button>Continue selected appointment</button>} />);
      await screen.findByText("Select a time");
      expect(await screen.findByRole("button", { name: "Close available times" })).toBeVisible();
      fireEvent.click(await screen.findByRole("button", { name: "09:00" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Close available times" })).not.toBeInTheDocument());
      expect(await screen.findByRole("button", { name: "Continue selected appointment" })).toBeInTheDocument();
      rerender(<EmployeeAvailabilityCalendar companySlug="test-studio" artistId="7" serviceId="12" selectionCartKey="updated"
        providerTimezone="America/Los_Angeles" renderSelectionActions={() => <button>Continue selected appointment</button>} />);
      expect(await screen.findByRole("button", { name: "Continue selected appointment" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Close available times" })).not.toBeInTheDocument();
    } finally { window.matchMedia = original; }
  });

});

it("manager draft mode commits only an explicit time click and ignores the public cart", async () => {
  const todayKey = ymd(new Date());
  sessionStorage.setItem("booking_cart", JSON.stringify([{ date: todayKey, artist_id: 7, service_id: 12, start_time: "09:00" }]));
  const slot = { date: todayKey, start_time: "09:00", end_time: "10:00",
    start_utc: `${todayKey}T17:00:00Z`, end_utc: `${todayKey}T18:00:00Z`,
    timezone: "America/Vancouver", availability_id: 42, type: "available" };
  api.get.mockReset();
  api.get.mockImplementation(url => Promise.resolve({ data: url.endsWith("/availability") ? { slots: [slot] } : { slots: [] } }));
  const selected = jest.fn();
  render(<EmployeeAvailabilityCalendar companySlug="test-studio" artistId="7" serviceId="12"
    autoSelectFirstTime={false} managerDraftItems={[]} onSlotSelect={selected} />);
  const button = await screen.findByRole("button", { name: /^09:00/ });
  expect(selected).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Continue" })).not.toBeInTheDocument();
  const request = api.get.mock.calls.find(([url]) => url.endsWith("/availability"));
  expect(request[1].params.cart).toBe("[]");
  fireEvent.click(button);
  expect(selected).toHaveBeenCalledTimes(1);
  expect(selected).toHaveBeenCalledWith(expect.objectContaining({ start_utc: slot.start_utc, availability_id: 42 }));
});
