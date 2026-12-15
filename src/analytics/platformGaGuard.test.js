import { isPlatformGaContextGuardEnabled, isTenantOrLegacyPublicSurface, shouldInitializePlatformGA } from "./platformGaGuard";

const platform = (pathname, search = "", hostname = "app.schedulaa.com") => ({
  hostname,
  pathname,
  search,
});

describe("platform GA context guard", () => {
  it("stays disabled unless the deployment flag is explicitly on", () => {
    expect(isPlatformGaContextGuardEnabled({})).toBe(false);
    expect(isPlatformGaContextGuardEnabled({ REACT_APP_PLATFORM_GA_CONTEXT_GUARD: "false" })).toBe(false);
    expect(isPlatformGaContextGuardEnabled({ REACT_APP_PLATFORM_GA_CONTEXT_GUARD: "true" })).toBe(true);
    expect(isPlatformGaContextGuardEnabled({ REACT_APP_PLATFORM_GA_CONTEXT_GUARD: "1" })).toBe(true);
  });

  it("allows verified platform marketing, manager, and staff contexts", () => {
    expect(shouldInitializePlatformGA(platform("/"))).toBe(true);
    expect(shouldInitializePlatformGA(platform("/dashboard"))).toBe(true);
    expect(shouldInitializePlatformGA(platform("/manager/website"))).toBe(true);
    expect(shouldInitializePlatformGA(platform("/employee/schedule"))).toBe(true);
    expect(shouldInitializePlatformGA(platform("/pricing"), { env: {} })).toBe(true);
    expect(shouldInitializePlatformGA(platform("/login"), { env: {} })).toBe(true);
    expect(shouldInitializePlatformGA(platform("/", "", "www.schedulaa.com"))).toBe(true);
    expect(shouldInitializePlatformGA(platform("/register", "", "localhost"))).toBe(true);
  });

  it("treats booking iframes and legacy public routes as tenant surfaces even when the guard is off", () => {
    expect(isTenantOrLegacyPublicSurface(platform("/services/12", "?embed=1"), { framed: true })).toBe(true);
    expect(isTenantOrLegacyPublicSurface(platform("/beauty-salon/book"))).toBe(true);
    expect(isTenantOrLegacyPublicSurface(platform("/checkout"))).toBe(true);
    expect(isTenantOrLegacyPublicSurface(platform("/", "", "booking.customer-domain.com"))).toBe(true);
    expect(isTenantOrLegacyPublicSurface(platform("/dashboard"))).toBe(false);
    expect(isTenantOrLegacyPublicSurface(platform("/"), { framed: true })).toBe(true);
  });

  it("denies embed=1 before any platform route can initialize GA", () => {
    expect(shouldInitializePlatformGA(platform("/dashboard", "?embed=1"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/checkout", "?embed=1&site=studio"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/login", "?bootstrap=1&embed=1&client=1&site=studio"))).toBe(false);
  });

  it("denies tenant transaction iframes and tenant public paths", () => {
    expect(shouldInitializePlatformGA(platform("/beauty-salon"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/beauty-salon/checkout"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/basket", "?site=studio"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/services/12", "?embed=1"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/", "", "www.lumiere.example"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/dashboard", "", "booking.customer-domain.com"))).toBe(false);
  });

  it("fails closed when the context could be a tenant or embed context", () => {
    expect(shouldInitializePlatformGA(null)).toBe(false);
    expect(shouldInitializePlatformGA({})).toBe(false);
    expect(shouldInitializePlatformGA(platform("/dashboard", "", ""))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/dashboard"), { framed: true })).toBe(false);
    expect(shouldInitializePlatformGA(platform("/login", "?site=studio"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/login", "?client=1"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/checkout"))).toBe(false);
    expect(shouldInitializePlatformGA(platform("/", "", "preview.onrender.com"))).toBe(false);
  });

  it("accepts an explicitly configured extra platform host and still denies its tenant paths", () => {
    const env = { REACT_APP_PLATFORM_GA_HOSTS: "staging.schedulaa.example" };
    expect(shouldInitializePlatformGA(platform("/dashboard", "", "staging.schedulaa.example"), { env })).toBe(true);
    expect(shouldInitializePlatformGA(platform("/studio", "", "staging.schedulaa.example"), { env })).toBe(false);
  });
});
