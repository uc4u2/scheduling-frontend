import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import WebsiteAnalyticsView from "./WebsiteAnalyticsView";
import api, { wb } from "../../../utils/api";

jest.mock("recharts", () => {
  const React = require("react");
  const passthrough = ({ children }) => React.createElement("div", null, children);
  return {
    ResponsiveContainer: passthrough,
    LineChart: passthrough,
    BarChart: passthrough,
    Line: () => null,
    Bar: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Legend: () => React.createElement("div", null, "Sessions"),
    CartesianGrid: () => null,
  };
});

jest.mock("../../../utils/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
  wb: { saveSettings: jest.fn() },
}));

const theme = createTheme();

const collected = {
  status: "Active",
  notice: "These statistics include visits from people who allow analytics.",
  timezone: "America/Toronto",
  range: "today",
  draft_enabled: true,
  published_enabled: true,
  draft_status: "On",
  published_status: "On",
  completeness_note: null,
  overview: {
    live_visitors: 1,
    sessions: 1,
    page_views: 2,
    sessions_change: null,
    page_views_change: 25,
    average_duration_seconds: 75,
    average_duration_change: null,
  },
  trends: [{ date: "2026-12-15", sessions: 1, page_views: 2 }],
  live_visitors: [{
    label: "Visitor #2",
    live: true,
    page: "Services",
    source: "Instagram",
    channel: "Campaign",
    device: "Mobile",
    entry_page: "Home",
    browser: "Chrome",
    operating_system: "Android",
    page_views: 2,
    active_seconds: 42,
    duration_seconds: 75,
    last_activity_seconds: 10,
    journey: [
      { category: "Home", page: "Home", relative_seconds: 70, active_seconds: 20 },
      { category: "Services", page: "Services", relative_seconds: 10, active_seconds: 22, current: true },
    ],
  }],
  traffic_sources: [{
    label: "Instagram / Campaign",
    source: "Instagram",
    channel: "Campaign",
    sessions: 1,
    percent: 100,
    page_views: 2,
    average_duration_seconds: 75,
  }],
  devices: [{ device: "Mobile", sessions: 1, page_views: 2 }],
  pages: [{ category: "Services", page: "Services", page_views: 1, sessions: 1, percent: 50, entry_count: 0, exit_count: 0, average_active_seconds: null }],
};

function renderView(props) {
  return render(
    <ThemeProvider theme={theme}>
      <WebsiteAnalyticsView {...props} />
    </ThemeProvider>,
  );
}

describe("website analytics dashboard", () => {
  beforeEach(() => {
    api.get.mockReset();
    wb.saveSettings.mockReset();
  });

  it("keeps the collected label and hides an empty prior-period change", () => {
    renderView({ initialReport: collected });
    expect(screen.getAllByText("Instagram").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Campaign").length).toBeGreaterThan(0);
    expect(screen.getByText("Compared with the previous period: +25%")).toBeTruthy();
    expect(screen.queryByText(/Compared with the previous period: —/)).toBeNull();
    expect(screen.getByText("Traffic trends")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Revenue" }));
    expect(screen.getByText(/primary owner/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Conversions" }));
    expect(screen.getByText("Website conversion rate")).toBeTruthy();
    expect(screen.getByText("Booking funnel")).toBeTruthy();
    expect(screen.getByText("See how visitors move from browsing to booking.")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Live Visitors" }));
    expect(screen.getByRole("tab", { name: "Live Visitors" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByTestId("live-indicator").length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByText("Visitor #2")[0]);
    expect(screen.getByText("Home · 1 min ago · 20s active")).toBeTruthy();
    expect(screen.getByText("Entry page: Home")).toBeTruthy();
    expect(screen.getByText("Browser: Chrome · Android")).toBeTruthy();
    expect(screen.queryByText(/youtube/i)).toBeNull();
  });

  it("puts the draft switch in Settings and saves without publishing", async () => {
    wb.saveSettings.mockResolvedValue({});
    renderView({ initialReport: { ...collected, status: "Turned off", draft_enabled: false, draft_status: "Off", published_status: "Off" } });
    expect(screen.queryByLabelText("Enable website analytics")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Settings" })[0]);
    fireEvent.click(screen.getByLabelText("Enable website analytics"));
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(wb.saveSettings).toHaveBeenCalledWith(
      null,
      { website_analytics: { schema_version: 1, enabled: true } },
      { publish: false, draftOnly: true },
    ));
  });

  it("uses a compact empty state without inventing a timezone", () => {
    renderView({ initialReport: {
      ...collected,
      status: "Turned off",
      timezone: null,
      trends: [],
      traffic_sources: [],
      devices: [],
      pages: [],
      overview: { ...collected.overview, live_visitors: 0, sessions: 0, page_views: 0 },
    } });
    expect(screen.queryByText(/^Times use/)).toBeNull();
    expect(screen.getByText("No allowed visits in this period yet.")).toBeTruthy();
    expect(screen.queryByText("Traffic trends")).toBeNull();
    expect(screen.getByRole("tablist", { name: "Website analytics sections" })).toBeTruthy();
  });

  it("loads the selected range from the API and stops polling when hidden", async () => {
    api.get.mockResolvedValue({ data: collected });
    const view = renderView({});
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/manager/website-analytics?range=30"));
    const calls = api.get.mock.calls.length;
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.get.mock.calls.length).toBe(calls);
    view.unmount();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(api.get.mock.calls.length).toBe(calls);
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
  });

  it("asks for another date range", async () => {
    api.get.mockResolvedValue({ data: collected });
    renderView({});
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    fireEvent.mouseDown(screen.getByLabelText("Date range"));
    fireEvent.click(screen.getByRole("option", { name: "Yesterday" }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/manager/website-analytics?range=yesterday"));
  });
});
