import { getAuthRedirectTarget } from "./authRedirect";

jest.mock("./api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

describe("getAuthRedirectTarget", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("allows only the manager's AI Assistant destination from the welcome email", () => {
    const searchParams = "returnTo=%2Fmanager%2Fai-assistant";
    expect(getAuthRedirectTarget({ user: { role: "manager" }, searchParams })).toBe("/manager/ai-assistant");
    expect(getAuthRedirectTarget({ user: { role: "employee" }, searchParams })).toBe("/employee");
    expect(getAuthRedirectTarget({ user: { role: "", is_manager: true }, searchParams })).toBe("/manager/ai-assistant");
    expect(getAuthRedirectTarget({ user: { role: "manager" }, searchParams: "returnTo=//example.com" })).toBe("/manager/dashboard");
  });

  test("uses tenant-aware dashboard for client when site is known", () => {
    window.localStorage.setItem("site", "sale");

    expect(getAuthRedirectTarget({ user: { role: "client" }, searchParams: "" })).toBe(
      "/dashboard?site=sale"
    );
  });

  test("prefers query-string site for client redirect", () => {
    window.localStorage.setItem("site", "sale");

    expect(
      getAuthRedirectTarget({
        user: { role: "client" },
        searchParams: new URLSearchParams("site=tenant-b"),
      })
    ).toBe("/dashboard?site=tenant-b");
  });

  test("preserves a website-design purchase intent until the manager can review it", () => {
    expect(
      getAuthRedirectTarget({
        user: { role: "manager" },
        searchParams: new URLSearchParams("addon=website_design"),
      })
    ).toBe("/upgrade?addon=website_design");
  });
});
