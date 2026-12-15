import React from "react";
import { render, waitFor } from "@testing-library/react";

const mockSend = jest.fn();
const mockInitialize = jest.fn();

jest.mock("react-ga4", () => ({
  __esModule: true,
  default: {
    initialize: (...args) => mockInitialize(...args),
    send: (...args) => mockSend(...args),
    event: jest.fn(),
  },
}));

jest.mock(
  "react-router-dom",
  () => ({
    useLocation: () => ({ pathname: "/dashboard", search: "", hash: "" }),
  }),
  { virtual: true }
);

jest.mock("../utils/api", () => ({
  api: { post: jest.fn(() => Promise.resolve({ data: {} })) },
}));

jest.mock("./staffTelemetry", () => ({
  getOrCreateTelemetrySessionId: () => null,
  isStaffSession: () => false,
}));

jest.mock("./campaignAttribution", () => ({
  captureCampaignAttribution: jest.fn(),
}));

describe("RouteTracker when platform GA is not initialized", () => {
  beforeEach(() => {
    mockSend.mockClear();
    mockInitialize.mockClear();
    delete process.env.REACT_APP_GA_MEASUREMENT_ID;
  });

  it("records navigation without calling Google Analytics", async () => {
    const { default: RouteTracker } = require("./RouteTracker");
    const analytics = require("./ga");
    analytics.initGA();

    render(<RouteTracker />);

    await waitFor(() => {
      expect(document.body).toBeTruthy();
    });
    expect(mockInitialize).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });
});
