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
