import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { workspacePresentation } from "./WorkspacePresentation";
import { observeScheduleWrites } from "./freshness";
import { Box, Button, Skeleton, Stack, ThemeProvider, useTheme } from "@mui/material";

const SignatureContext = createContext({ active: false, available: false });
const classicKey = scope => "schedulaa:classic:" + scope;

function prefersClassic(scope) {
  try { return window.sessionStorage.getItem(classicKey(scope)) === "1"; }
  catch { return false; }
}
export const useSignature = () => useContext(SignatureContext);
export const signatureConfigEvent = "schedulaa:signature-config";

export function signatureScope(config) {
  if (!config || config.enabled !== true || config.disabled !== false ||
      ![config.companyId, config.userId].every(id => Number.isSafeInteger(id) && id > 0)) return null;
  return `${config.companyId}:${config.userId}`;
}

const globalScope = "all-workspaces";

function readScope() {
  const policy = window.__SCHEDULAA_SIGNATURE_POLICY__;
  if (policy !== undefined && (policy?.enabled !== true || !Number.isSafeInteger(policy.expiresAt) ||
    policy.expiresAt <= Date.now())) return null;
  if (window.__SCHEDULAA_SIGNATURE__ !== undefined) return signatureScope(window.__SCHEDULAA_SIGNATURE__);
  const mode = process.env.REACT_APP_SIGNATURE_DEFAULT ?? "signature";
  return mode === "signature" ? globalScope : null;
}

function accountScope(data, requested) {
  const id = data?.id;
  const company = data?.company?.id;
  if (![id, company].every(value => Number.isSafeInteger(value) && value > 0)) return null;
  const key = `${company}:${id}`;
  if (requested !== globalScope) return key === requested ? key : null;
  if (typeof data.is_manager !== "boolean") return null;
  const role = String(data.role || "").trim().toLowerCase();
  // /auth/me returns recruiter records. Older staff titles can differ from the login role.
  // Require the full staff identity contract for those titles.
  if (role && !["manager", "recruiter", "employee"].includes(role)) {
    if (typeof data.is_primary !== "boolean" || ["client", "customer", "platform_admin", "platform_owner"].includes(role)) return null;
  }
  const selectedCompany = localStorage.getItem("company_id");
  return selectedCompany && selectedCompany !== String(company) ? null : key;
}

export const navigationSurface = {
  background: "#12243c", color: "#f3f7ff", boxShadow: "none",
  "& .MuiListItemButton-root": {
    color: "inherit", backgroundColor: "transparent", borderColor: "transparent",
    whiteSpace: "normal", minHeight: 44, borderRadius: 1.5,
    "&:hover": { backgroundColor: "#223955" },
    "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: "#2a4566", color: "white" },
    "&.Mui-selected::before": { backgroundColor: "#ff914d" },
  },
  "& .MuiListItemText-primary, & .MuiListItemIcon-root, & .MuiIconButton-root": {
    color: "inherit", overflowWrap: "anywhere",
  },
  "& .MuiListItemText-primary": { whiteSpace: "normal", fontWeight: 550, fontSize: 14 },
  "& .MuiTypography-root": { color: "inherit" },
  "& .MuiInputBase-root": { color: "inherit", backgroundColor: "#213852" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#6f86a1" },
};

// The editor is mounted inside a portalled dialog. Keep its theme independent of the management tools.
export function WebsiteEditorSurface({ children }) {
  const { baseTheme } = useSignature();
  return baseTheme ? <ThemeProvider theme={() => baseTheme}>{children}</ThemeProvider> : children;
}

function WorkspaceLoading() {
  return (
    <Stack aria-label="Loading workspace" role="status" aria-busy="true"
      sx={{ minHeight: "100vh", bgcolor: "background.default", p: { xs: 2, lg: 4 }, gap: 2 }}>
      <Skeleton variant="rounded" animation={false} height={48} />
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "3fr 2fr" }, gap: 2 }}>
        <Skeleton variant="rounded" animation={false} height={190} />
        <Skeleton variant="rounded" animation={false} height={140} />
      </Box>
    </Stack>
  );
}

export function SignatureBoundary({ token, eligible, location, api, children }) {
  const base = useTheme();
  const { pathname, search } = location;
  // A pending policy must not trigger the desktop employee Home redirect to My Time.
  const [scope, setScope] = useState(() => {
    const requested = readScope();
    return requested === globalScope ? undefined : requested;
  });
  const [verified, setVerified] = useState(null);
  const [checked, setChecked] = useState(null);
  const [choice, setChoice] = useState(null);
  const [homeSession, setHomeSession] = useState(null);
  const operational = eligible && /^\/(manager|employee|recruiter)(\/|$)/.test(pathname)
    && !/^\/manager\/(website\/(editor|inline)|support)/.test(pathname)
    && !/^support/.test(new URLSearchParams(search).get("view") || "");
  useEffect(() => {
    let timer;
    let current;
    const update = () => {
      clearTimeout(timer);
      current?.abort();
      const requested = readScope();
      if (requested !== globalScope || !token || !operational) {
        setScope(requested === globalScope ? undefined : requested);
      } else if (document.visibilityState !== "hidden") {
        const controller = new AbortController();
        current = controller;
        // Static release policy, independent of identity and entitlement decisions.
        fetch("/static/signature-policy.json", { cache: "no-store", credentials: "omit", signal: controller.signal })
          .then(response => response.ok ? response.json() : null)
          .then(policy => {
            if (!controller.signal.aborted) setScope(policy?.enabled === true ? globalScope : null);
          }).catch(() => {
            if (!controller.signal.aborted) setScope(null);
          });
      }
      const until = window.__SCHEDULAA_SIGNATURE_POLICY__?.expiresAt;
      if (Number.isSafeInteger(until) && until > Date.now()) {
        timer = setTimeout(update, Math.min(until - Date.now(), 2147483647));
      }
    };
    const onShow = event => { if (event.persisted) update(); };
    update();
    window.addEventListener(signatureConfigEvent, update);
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", update);
    return () => {
      current?.abort();
      clearTimeout(timer);
      window.removeEventListener(signatureConfigEvent, update);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", update);
    };
  }, [token, operational]);
  useEffect(() => {
    if (!token || !scope || !operational) {
      if (!token) setHomeSession(null);
      if (!token || !scope) {
        setVerified(null);
        setChoice(null);
      }
      return;
    }
    let current = true;
    api.get("/auth/me", { headers: { Authorization: `Bearer ${token}` }, noCompanyHeader: true })
      .then(({ data }) => {
        if (current) {
          const key = accountScope(data, scope);
          setVerified(previous => !key ? null
            : previous?.key === key && previous?.scope === scope && previous?.token === token ? previous
              : { key, scope, token, account: data });
          if (key && scope === globalScope) {
            setHomeSession(token);
            setChoice(prefersClassic(key) ? key : null);
          }
        }
      }).catch(() => { if (current) setVerified(null); })
      .finally(() => { if (current) setChecked({ scope, token }); });
    return () => { current = false; };
  }, [scope, token, operational, api]);

  const available = Boolean(operational && scope && token && verified?.scope === scope && verified?.token === token);
  const active = available && (scope === globalScope ? choice !== verified.key : choice === verified);
  const accountKey = available ? verified.key : null;
  useEffect(() => active ? observeScheduleWrites(api, accountKey) : undefined, [active, api, accountKey]);
  const checking = Boolean(operational && token && (scope === undefined ||
    (scope && (checked?.scope !== scope || checked?.token !== token))));
  const value = useMemo(() => ({
    active, available, checking, api, baseTheme: base, account: available ? verified.account : null,
    scope: accountKey, retainHome: Boolean(token && token === homeSession),
    toggle: () => {
      if (scope === globalScope) {
        setChoice(active ? verified.key : null);
        try {
          if (active) window.sessionStorage.setItem(classicKey(verified.key), "1");
          else window.sessionStorage.removeItem(classicKey(verified.key));
        } catch { /* Storage may be unavailable in private browsing. */ }
      } else setChoice(active ? null : verified);
      if (!active) setHomeSession(token);
    },
  }), [active, available, checking, verified, token, homeSession, scope, api, accountKey, base]);
  const route = new URLSearchParams(search);
  const bookingLayout = /^\/(manager|employee|recruiter)\/(booking-checkout|employee-availability|booking-calendar)(\/|$)/.test(pathname)
    || ["master-calendar", "booking-checkout"].includes(route.get("view"))
    || ["slots", "client-bookings", "manager-bookings", "employee-availability"].includes(route.get("panel"))
    || ["calendar", "availability"].includes(route.get("tab"));
  const theme = useMemo(() => {
    if (!active) return base;
    const dark = base.palette.mode === "dark";
    const primary = dark ? "#84b6ff" : "#1755bf";
    const scoped = {
      ...base,
      palette: {
        ...base.palette,
        primary: { ...base.palette.primary, main: primary, dark: dark ? "#659fea" : "#11418f",
          light: dark ? "#b5d5ff" : "#477bd9", contrastText: dark ? "#10213c" : "#fff" },
        background: dark ? base.palette.background : { default: "#f6f7f5", paper: "#fff" },
        text: dark ? base.palette.text : { ...base.palette.text, primary: "#152941", secondary: "#42566d" },
      },
      typography: { ...base.typography, button: { ...base.typography.button, fontWeight: 650, textTransform: "none" } },
      shape: { ...base.shape, borderRadius: 10 },
    };
    return bookingLayout ? scoped : { ...scoped, ...workspacePresentation(scoped) };
  }, [base, active, bookingLayout]);
  return (
    <SignatureContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        {checking ? <WorkspaceLoading /> : <Box data-design={active ? "signature" : "classic"} sx={active ? {
          bgcolor: "background.default", color: "text.primary",
          "& :focus-visible": { outline: "3px solid #e77427", outlineOffset: 2 },
          "& .MuiButton-root": { textTransform: "none", letterSpacing: 0, fontWeight: 650 },
          "& .MuiButton-root.Mui-disabled": { opacity: 0.72 },
          "& .MuiButtonBase-root": { transition: "background-color 140ms ease, color 140ms ease" },
          "& .MuiButton-root:hover": { boxShadow: "none", transform: "none" },
          "& .MuiButton-contained": { boxShadow: "none" },
          "& .MuiPaper-root:not(.MuiDrawer-paper)": { backgroundImage: "none", boxShadow: "none" },
          "& .MuiPaper-root.MuiPaper-outlined:not(.MuiDrawer-paper)": {
            borderColor: theme.palette.mode === "dark" ? "divider" : "#d8dfe5", bgcolor: "background.paper", borderRadius: 1,
          },
          "& .MuiAppBar-root": { borderRadius: 0, borderBottom: "1px solid", borderColor: "divider" },
          "& .MuiToolbar-root[data-testid=global-mobile-toolbar]": { minHeight: { xs: 56, sm: 64 } },
          "& .MuiButtonBase-root:focus-visible": { outline: "3px solid #e77427", outlineOffset: 2 },
          "@media (prefers-reduced-motion: reduce)": { "& *": { transition: "none !important" } },
        } : { display: "contents" }}>
          {children}
        </Box>}
      </ThemeProvider>
    </SignatureContext.Provider>
  );
}

export function PreviewSwitch() {
  const { available, active, toggle } = useSignature();
  return available ? (
    <Button onClick={toggle} aria-pressed={active} aria-label={active ? "Switch to Classic" : "Switch to Signature"}
      sx={{ px: 0.75, minWidth: 0, fontSize: 13, minHeight: 44, whiteSpace: "nowrap" }}>
      {active ? "Classic" : "Signature"}
    </Button>
  ) : null;
}
