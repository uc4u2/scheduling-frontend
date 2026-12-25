import React from "react";
import { render, screen } from "@testing-library/react";
import { api, publicSite } from "../../utils/api";
import ServiceDetails, {
  buildServiceDetailsBookingParams,
  mergeAvailabilityResponse,
  aggregateAvailabilityByUTC,
} from "./ServiceDetails";

jest.mock("../../utils/api", () => ({
  __esModule: true,
  api: { get: jest.fn() },
  publicSite: { getService: jest.fn(), getServiceEmployees: jest.fn() },
}));

jest.mock("react-router-dom", () => ({
  useParams: () => ({ slug: "sale", serviceId: "39" }),
  useSearchParams: () => [new URLSearchParams(mockSearch)],
}), { virtual: true });

jest.mock("../../embed", () => ({
  useNavWithEmbed: () => jest.fn(),
}));

jest.mock("../../utils/tenant", () => ({
  getTenantHostMode: () => "custom",
}));

jest.mock("../../utils/timezone", () => ({
  getUserTimezone: () => "America/Toronto",
}));

jest.mock("./PublicPageShell", () => ({ children }) => children);
jest.mock("./TenantTransactionalShell", () => ({ useTenantTransactionalShell: () => null }));
jest.mock("./AppointmentSelectionActions", () => ({
  useAppointmentSelection: () => ({ items: [] }),
  AppointmentSelectionSummary: () => null,
  AppointmentSelectionActions: () => null,
}));

let mockSearch = "";
describe("ServiceDetails calendar entry", () => {
  const query = "embed=1&dialog=1&mode=calendar";
  beforeEach(() => {
    mockSearch = query;
    publicSite.getService.mockResolvedValue({ id: 39, name: "Blow-Dry", base_price: 75, duration: 60 });
    publicSite.getServiceEmployees.mockResolvedValue([{ id: 1, full_name: "Sam", timezone: "America/Toronto" }]);
    api.get.mockResolvedValue({ data: { slots: [] } });
  });

  test.each(["", "embed=1&dialog=1&mode=modal", query])("retains the service page for a standalone link %s", async search => {
    mockSearch = search;
    render(<ServiceDetails />);
    expect(await screen.findByRole("button", { name: /Check Availability/ })).toBeEnabled();
    expect(screen.queryByText("Select a Time Slot")).not.toBeInTheDocument();
  });

  test("loads the service and providers before opening the calendar in the frame", async () => {
    const iframe = document.body.appendChild(document.createElement("iframe"));
    const frameDocument = iframe.contentDocument;
    const container = frameDocument.body.appendChild(frameDocument.createElement("div"));
    // JSDOM has only one global window. Exercise the iframe guard separately.
    const original = window.self;
    Object.defineProperty(window, "self", { configurable: true, value: iframe.contentWindow });
    try {
      render(<ServiceDetails />, { container });
      expect(await screen.findByText("Select a Time Slot")).toBeVisible();
      expect(publicSite.getService).toHaveBeenCalledWith("sale", "39", "");
      expect(publicSite.getServiceEmployees).toHaveBeenCalledWith("sale", "39", "");
      expect(screen.queryByRole("button", { name: /Check Availability|Close calendar/ })).not.toBeInTheDocument();
      expect(await screen.findByRole("alert")).toHaveTextContent("No available times for this date. Choose another day.");
    } finally {
      Object.defineProperty(window, "self", { configurable: true, value: original });
      iframe.remove();
    }
  });
});

describe("ServiceDetails availability helpers", () => {
  test("keeps available group slots when seats are still left", () => {
    const merged = mergeAvailabilityResponse(
      {
        slots: [
          {
            date: "2026-08-01",
            start_time: "10:00",
            end_time: "14:00",
            timezone: "America/Toronto",
            start_utc: "2026-08-01T14:00:00Z",
            end_utc: "2026-08-01T18:00:00Z",
            mode: "group",
            seats_left: 6,
            type: "available",
          },
        ],
        booked: [],
        service_duration: 240,
      },
      240,
    );

    expect(merged).toHaveLength(1);
    expect(merged[0].type).toBe("available");
    expect(merged[0].seats_left).toBe(6);
  });

  test("keeps both repeated provider wall times as distinct UTC choices", () => {
    const artist = { id: 16, timezone: "America/Toronto" };
    const slots = ["2027-11-07T05:15:00Z", "2027-11-07T06:15:00Z"].map(
      (start_utc, index) => ({
        date: "2027-11-07", start_time: "01:15", end_time: "01:45",
        start_utc, end_utc: index ? "2027-11-07T06:45:00Z" : "2027-11-07T05:45:00Z",
        availability_id: index + 1, timezone: artist.timezone, type: "available",
      })
    );
    const aggregated = aggregateAvailabilityByUTC("2027-11-07", [{ emp: artist, slots }], 12);
    expect(aggregated).toHaveLength(2);
    const selected = buildServiceDetailsBookingParams({ slot: aggregated[1], artist, serviceId: 12 });
    expect(selected.get("start_time")).toBe("01:15");
    expect(selected.get("start_utc")).toBe(slots[1].start_utc);
    expect(selected.get("end_utc")).toBe(slots[1].end_utc);
    expect(selected.get("availability_id")).toBe("2");
  });

  test("preserves canonical provider availability fields through aggregation and booking handoff", () => {
    const aggregated = aggregateAvailabilityByUTC(
      "2026-09-19",
      [
        {
          emp: {
            id: 16,
            full_name: "Zahra",
            profile_image_url: "",
          },
          slots: [
            {
              availability_id: 5112,
              date: "2026-09-19",
              start_time: "10:00",
              end_time: "22:00",
              start_utc: "2026-09-19T14:00:00Z",
              end_utc: "2026-09-20T02:00:00Z",
              timezone: "America/Toronto",
              type: "available",
              mode: "group",
              seats_left: 1,
              service_id: 105,
            },
          ],
        },
      ],
      105,
    );

    expect(aggregated).toHaveLength(1);
    expect(aggregated[0].providers).toHaveLength(1);
    expect(aggregated[0].providers[0].availability_id).toBe(5112);
    expect(aggregated[0].providers[0].end_utc).toBe("2026-09-20T02:00:00Z");
    expect(aggregated[0].providers[0].end_time).toBe("22:00");

    const params = buildServiceDetailsBookingParams({
      slot: aggregated[0],
      artist: { id: 16, timezone: "America/Toronto" },
      serviceId: 105,
      departmentId: "",
    });

    expect(params.get("employee_id")).toBe("16");
    expect(params.get("service_id")).toBe("105");
    expect(params.get("date")).toBe("2026-09-19");
    expect(params.get("start_time")).toBe("10:00");
    expect(params.get("end_time")).toBe("22:00");
    expect(params.get("start_utc")).toBe("2026-09-19T14:00:00Z");
    expect(params.get("end_utc")).toBe("2026-09-20T02:00:00Z");
    expect(params.get("availability_id")).toBe("5112");
    expect(params.get("timezone")).toBe("America/Toronto");
  });
});
