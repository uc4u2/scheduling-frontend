import React from "react";
import { render, screen } from "@testing-library/react";
import Settings from "../Settings";

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock("react-i18next", () => ({
  Trans: ({ children }) => <>{children}</>,
  useTranslation: () => ({ t: (key, fallback) => (typeof fallback === "string" ? fallback : key) }),
}));

jest.mock("react-router-dom", () => ({
  useLocation: () => ({ search: "?tab=ai-assistants" }),
}), { virtual: true });

jest.mock("../../../utils/api", () => ({
  get: (...args) => mockGet(...args),
  post: (...args) => mockPost(...args),
}));

jest.mock("../../../components/ui/TabShell", () => ({
  __esModule: true,
  default: ({ tabs, defaultIndex }) => (
    <div>
      {tabs.map((tab) => <span key={tab.label}>{tab.label}</span>)}
      <div data-testid="active-settings-tab">{tabs[defaultIndex]?.content}</div>
    </div>
  ),
}));

jest.mock("../SettingsAiAssistants", () => ({
  __esModule: true,
  default: () => <div data-testid="ai-assistants-settings">AI assistant settings</div>,
}));

describe("Settings integration hub", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockResolvedValue({ data: {} });
  });

  test("opens AI assistants from the integrations settings URL", () => {
    render(<Settings />);

    expect(screen.getByText("AI assistants")).toBeTruthy();
    expect(screen.getByTestId("active-settings-tab")).toContainElement(
      screen.getByTestId("ai-assistants-settings")
    );
  });
});
