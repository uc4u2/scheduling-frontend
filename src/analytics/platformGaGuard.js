/**
 * Decide whether Schedulaa's optional platform Google Analytics may start.
 *
 * The decision is pure and synchronous. index.js consults it before initGA().
 * Nothing here loads a script, sends a hit, or tears GA down after startup.
 *
 * REACT_APP_PLATFORM_GA_CONTEXT_GUARD
 *   Default: unset / false.
 *   Tenant booking iframes, embed=1, and legacy public tenant routes never
 *   start platform GA, whether this flag is on or off.
 *   On a verified platform page, off keeps the historical initGA() call.
 *   On: initGA() runs only when shouldInitializePlatformGA returns true.
 *
 * The flag is independent of SCHEDULAA_PUBLIC_PRIVACY_CONSENT_ROLLOUT.
 * Turning the guard on does not enable tenant consent UI, and turning the
 * public consent rollout on does not change this decision.
 */

const FLAG_NAME = "REACT_APP_PLATFORM_GA_CONTEXT_GUARD";
const EXTRA_HOSTS_NAME = "REACT_APP_PLATFORM_GA_HOSTS";

const VERIFIED_PLATFORM_HOSTS = new Set([
  "app.schedulaa.com",
  "www.schedulaa.com",
  "schedulaa.com",
  "scheduling-frontend.onrender.com",
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
]);

// First path segments owned by the React platform application. A first
// segment outside this list on app.schedulaa.com is a tenant public slug.
// Transaction and public-tenant roots are intentionally absent so those
// contexts fail closed even when they are loaded without embed=1.
const VERIFIED_PLATFORM_PREFIXES = new Set([
  "about",
  "acceptable-use",
  "account-deletion",
  "admin",
  "alternatives",
  "analytics",
  "app",
  "apply",
  "audit-logs",
  "billing",
  "blog",
  "booking",
  "calendar",
  "candidate",
  "card-on-file",
  "compare",
  "contact",
  "cookie",
  "customers",
  "dashboard",
  "data-processing",
  "deals",
  "demo",
  "docs",
  "document-request",
  "email-sdr",
  "employee",
  "employee-document-request",
  "faq",
  "features",
  "forgot-password",
  "help",
  "inbound",
  "industries",
  "kiosk",
  "leads",
  "ledger",
  "legal",
  "login",
  "manage",
  "manager",
  "marketing",
  "more",
  "packages",
  "payouts",
  "payroll",
  "payslips",
  "platform",
  "prediction",
  "pricing",
  "pricing-local",
  "privacy",
  "recruiter",
  "recruiter-stats",
  "register",
  "reset-password",
  "resources",
  "sales",
  "search",
  "security",
  "settings",
  "shifts",
  "signup",
  "status",
  "summary",
  "team",
  "tenants",
  "terms",
  "tickets",
  "today",
  "track",
  "upgrade",
  "user-agreement",
  "webinars",
  "website-builder",
  "workforce",
  "xero",
  "zapier",
  "ai-commerce-copilot",
  "client-document-request",
  "client-photos",
]);

const flagEnabled = (value) => /^(1|true|yes|on)$/i.test(String(value || "").trim());

export function isPlatformGaContextGuardEnabled(env = process.env) {
  return flagEnabled(env?.[FLAG_NAME]);
}

export function isTenantOrLegacyPublicSurface(locationLike, options = {}) {
  if (options.framed === true) return true;
  const host = normalizeHost(locationLike?.hostname ?? locationLike?.host);
  const env = options.env || (typeof process !== "undefined" ? process.env : {});
  if (!host || !isVerifiedPlatformHost(host, env)) return true;

  const search = String(locationLike?.search || "");
  let params;
  try {
    params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  } catch {
    return true;
  }
  if (params.get("embed") === "1") return true;
  if (String(params.get("site") || "").trim()) return true;
  if (params.get("client") === "1") return true;

  const pathname = String(locationLike?.pathname || "");
  if (!pathname.startsWith("/")) return true;
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return false;
  return !VERIFIED_PLATFORM_PREFIXES.has(segments[0].toLowerCase());
}

export function shouldInitializePlatformGA(locationLike, options = {}) {
  const env = options.env || (typeof process !== "undefined" ? process.env : {});
  const host = normalizeHost(locationLike?.hostname ?? locationLike?.host);
  if (!host || !isVerifiedPlatformHost(host, env)) return false;
  if (options.framed === true) return false;

  const search = String(locationLike?.search || "");
  let params;
  try {
    params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  } catch {
    return false;
  }
  if (params.get("embed") === "1") return false;
  if (String(params.get("site") || "").trim()) return false;
  if (params.get("client") === "1") return false;

  const pathname = String(locationLike?.pathname || "");
  if (!pathname.startsWith("/")) return false;
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return true;
  return VERIFIED_PLATFORM_PREFIXES.has(segments[0].toLowerCase());
}

function normalizeHost(value) {
  let host = String(value || "").trim().toLowerCase();
  if (!host) return "";
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    host = end > 0 ? host.slice(1, end) : host;
  }
  if (host.includes(":") && host.split(":").length === 2 && !host.includes("::")) {
    host = host.split(":")[0];
  }
  return host.replace(/\.$/, "");
}

function isVerifiedPlatformHost(host, env) {
  if (VERIFIED_PLATFORM_HOSTS.has(host)) return true;
  if (host.endsWith(".localhost") || host.endsWith(".local")) return true;
  const extras = String(env?.[EXTRA_HOSTS_NAME] || "")
    .split(",")
    .map((item) => normalizeHost(item))
    .filter(Boolean);
  return extras.includes(host);
}

export const platformGaGuardFlagName = FLAG_NAME;
