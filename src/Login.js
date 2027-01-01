// src/Login.js
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Typography,
  TextField,
  Button,
  Box,
  Alert,
  Stack,
  FormControlLabel,
  Checkbox,
  CircularProgress,
  Link as MuiLink,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import PasswordField from "./PasswordField";
import TimezoneSelect from "./components/TimezoneSelect";
import RoleSelect from "./components/RoleSelect";
import { useNavigate, useLocation } from "react-router-dom";
import { api, publicSite } from "./utils/api";
import AuthCardShell, { authButtonSx, authInputSx } from "./components/auth/AuthCardShell";
import { getSessionUser, getAuthRedirectTarget } from "./utils/authRedirect";
import { buildMarketingUrl } from "./config/origins";
import { isMobileAppMode, isNativeRuntime } from "./utils/runtime";
import { getUserTimezone, formatTimezoneLabel } from "./utils/timezone";

const ROLE_OPTIONS = [
  {
    value: "customer",
    label: "Customer",
    description: "Book services or shop with your business",
    apiValue: "client",
  },
  {
    value: "employee",
    label: "Employee",
    description: "Access your schedule, shifts, or payroll",
    apiValue: "recruiter",
  },
  {
    value: "owner",
    label: "Business Owner",
    description: "Manage your company, team, and online bookings",
    apiValue: "manager",
  },
];

const detectedTz = getUserTimezone();

// Helper: append query params to a URL safely
function appendQuery(url, paramsObj = {}) {
  const hasQ = url.includes("?");
  const qs = new URLSearchParams();
  Object.entries(paramsObj).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, String(v));
    }
  });
  const tail = qs.toString();
  if (!tail) return url;
  return url + (hasQ ? "&" : "?") + tail;
}

const getRoleMeta = (value) =>
  ROLE_OPTIONS.find((option) => option.value === value) || ROLE_OPTIONS[1];

const getRoleHome = (role) => {
  const normalized = String(role || "").toLowerCase();
  if (normalized === "employee" || normalized === "recruiter") return "/employee/my-time";
  if (normalized === "client") return "/dashboard";
  return "/manager/dashboard";
};

const getAuthErrorMessage = (err, fallback) => {
  const payload = err?.response?.data || {};
  const code = payload.code || payload.error_code || payload.error;
  if (code === "USER_DISABLED") return "This user account is disabled.";
  if (code === "TENANT_DISABLED") return "This tenant account is disabled.";
  return payload.message || payload.error || fallback;
};

const Login = ({ setToken, slugOverride = "", allowStoredSite = true }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [authChecking, setAuthChecking] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [selectedRole, setSelectedRole] = useState("owner");
  const [timezone, setTimezone] = useState(detectedTz);
  const [forceChange, setForceChange] = useState(false);
  const [showTimezoneSelect, setShowTimezoneSelect] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const resendTimerRef = useRef(null);

  // Read optional redirect + site from query
  const qs = new URLSearchParams(location.search);
  const nextParam = qs.get("next") || "";
  const siteParam = qs.get("site") || "";
  const planParam = (qs.get("plan") || "").toLowerCase();
  const addonParam = (qs.get("addon") || "").toLowerCase();
  const intervalParam = (qs.get("interval") || "").toLowerCase();
  const returnToParam = (qs.get("returnTo") || "").trim();
  const disabledReasonParam = (qs.get("reason") || "").trim();
  const siteFromStorage =
    allowStoredSite && typeof localStorage !== "undefined"
      ? (localStorage.getItem("site") || "").trim()
      : "";
  const effectiveSite = useMemo(() => {
    return (
      String(slugOverride || "").trim() ||
      String(siteParam || "").trim() ||
      siteFromStorage
    );
  }, [siteParam, siteFromStorage, slugOverride]);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");

    if (!token) {
      setAuthChecking(false);
      return () => {
        active = false;
      };
    }

    (async () => {
      const user = await getSessionUser();
      if (!active) return;

      if (!user) {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        if (typeof setToken === "function") setToken("");
        setAuthChecking(false);
        return;
      }

      const redirectTarget = getAuthRedirectTarget({
        user,
        searchParams: new URLSearchParams(location.search),
      });
      navigate(redirectTarget, { replace: true });
    })();

    return () => {
      active = false;
    };
  }, [location.search, navigate, setToken]);

  useEffect(() => {
    if (disabledReasonParam) {
      setError(disabledReasonParam);
    }
  }, [disabledReasonParam]);

  // Persist site from query once present
  useEffect(() => {
    if (effectiveSite) localStorage.setItem("site", effectiveSite);
  }, [effectiveSite]);

  // Consistent way to figure out the site slug
  const siteForRedirect = () => {
    if (effectiveSite) return effectiveSite;

    // As a last resort, infer from same-origin referrer path (/slug or /slug/*)
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin === window.location.origin) {
        const seg = ref.pathname.split("/").filter(Boolean)[0];
        if (
          seg &&
          ![
            "login",
            "dashboard",
            "manager",
            "recruiter",
            "employee",
            "owner",
            "customer",
          ].includes(seg)
        ) {
          return seg;
        }
      }
    } catch {}
    return "";
  };

  const buildUpgradeTarget = ({ planKey = "", addonKey = "" } = {}) => {
    const upgradeQs = new URLSearchParams();
    if (planKey) upgradeQs.set("plan", planKey);
    if (addonKey) upgradeQs.set("addon", addonKey);
    if (intervalParam) upgradeQs.set("interval", intervalParam === "yearly" ? "annual" : intervalParam);
    if (returnToParam) upgradeQs.set("returnTo", returnToParam);
    return `/upgrade?${upgradeQs.toString()}`;
  };

  // Resolve and persist company id so builder requests include X-Company-Id
  const resolveAndStoreCompanyId = async (token, hintedCompanyId) => {
    // 1) If backend returned a company id, use it
    if (hintedCompanyId) {
      localStorage.setItem("company_id", String(hintedCompanyId));
      return String(hintedCompanyId);
    }

    // 2) Try manager endpoints if available
    try {
      const r1 = await api.get("/manager/profile");
      const id =
        r1?.data?.company_id ||
        r1?.data?.company?.id ||
        r1?.data?.profile?.company_id;
      if (id) {
        localStorage.setItem("company_id", String(id));
        return String(id);
      }
    } catch {}

    try {
      const r2 = await api.get("/api/company/me");
      const id =
        r2?.data?.company_id ||
        r2?.data?.company?.id ||
        r2?.data?.profile?.company_id;
      if (id) {
        localStorage.setItem("company_id", String(id));
        return String(id);
      }
    } catch {}

    // 3) Fall back to resolving by site slug (public endpoint)
    const site = siteForRedirect();
    if (site) {
      try {
        const r3 = await publicSite.getWebsiteShell(site);
        const id = r3?.company_id || r3?.company?.id;
        if (id) {
          localStorage.setItem("company_id", String(id));
          return String(id);
        }
      } catch {}
    }

    return null;
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    const targetRole = getRoleMeta(selectedRole).apiValue;

    try {
      const res = await api.post(
        `/login`,
        {
        email,
        password,
        role: targetRole,
        timezone,
        remember_device: rememberDevice,
        company_slug: targetRole === "client" ? siteForRedirect() || undefined : undefined,
        },
        { noAuth: true, noCompanyHeader: true }
      );

      if (targetRole === "client" && res.data?.access_token) {
        const token = res.data.access_token;
        const site = siteForRedirect();
        localStorage.setItem("token", token);
        localStorage.setItem("role", targetRole);
        localStorage.setItem("timezone", timezone);
        if (site) localStorage.setItem("site", site);
        setToken(token);

        await resolveAndStoreCompanyId(token, res.data?.company_id);

        if (isNativeRuntime() || isMobileAppMode()) {
          navigate(getRoleHome(targetRole), { replace: true });
          return;
        }

        const next =
          nextParam ||
          (site ? `/dashboard?site=${encodeURIComponent(site)}` : "/dashboard");
        if (addonParam) {
          navigate(buildUpgradeTarget({ addonKey: addonParam }));
        } else if (planParam) {
          localStorage.setItem("pending_plan_key", planParam);
          if (intervalParam) localStorage.setItem("pending_plan_interval", intervalParam === "yearly" ? "annual" : intervalParam);
          navigate(buildUpgradeTarget({ planKey: planParam }));
        } else {
          navigate(next);
        }
        return;
      }

      setMessage(res.data?.message || "Check your email for the OTP.");
      setStep(2);
      setResendCooldown(45);
      if (res.data?.force_password_change) setForceChange(true);
    } catch (err) {
      setError(getAuthErrorMessage(err, "Login failed."));
    }
  };

  const handleOTPSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const res = await api.post(
        `/verify-otp`,
        { email, otp },
        { noAuth: true, noCompanyHeader: true }
      );

      const token = res.data?.access_token;
      if (!token) throw new Error("No access token returned.");

      const targetRole = getRoleMeta(selectedRole).apiValue;

      localStorage.setItem("token", token);
      localStorage.setItem("role", targetRole);
      localStorage.setItem("timezone", timezone);
      setToken(token);

      const site = siteForRedirect();
      if (site) localStorage.setItem("site", site);

      const cid = await resolveAndStoreCompanyId(token, res.data?.company_id);

      if (forceChange) {
        navigate("/reset-password/temp", {
          state: { email, currentPassword: password },
        });
        return;
      }

      if (isNativeRuntime() || isMobileAppMode()) {
        navigate(getRoleHome(targetRole), { replace: true });
        return;
      }

      if (nextParam) {
        const isBuilder = nextParam.startsWith("/manage/website/builder");
        const url = isBuilder
          ? appendQuery(nextParam, {
              company_id: cid || undefined,
              site: site || undefined,
            })
          : nextParam;
        navigate(url);
        return;
      }

      if (addonParam) {
        navigate(buildUpgradeTarget({ addonKey: addonParam }));
        return;
      }

      if (planParam) {
        localStorage.setItem("pending_plan_key", planParam);
        if (intervalParam) localStorage.setItem("pending_plan_interval", intervalParam === "yearly" ? "annual" : intervalParam);
        navigate(buildUpgradeTarget({ planKey: planParam }));
        return;
      }

      if (targetRole === "manager") {
        const destination = getAuthRedirectTarget({ user: { role: targetRole }, searchParams: location.search });
        if (destination === "/manager/ai-assistant") {
          navigate(destination);
          return;
        }
        const url = appendQuery("/manager/dashboard", {
          view: "CompanyProfile",
          company_id: cid || undefined,
        });
        navigate(url);
      } else if (targetRole === "recruiter") {
        navigate("/employee");
      } else {
        navigate(site ? `/dashboard?site=${encodeURIComponent(site)}` : "/dashboard");
      }
    } catch (err) {
      setError(getAuthErrorMessage(err, "OTP verification failed."));
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !email) return;
    setError("");
    setMessage("Sending a new code...");
    try {
      await api.post(
        `/login/resend-otp`,
        { email },
        { noAuth: true, noCompanyHeader: true }
      );
      setMessage("We just sent a new code. It may take a moment to arrive.");
      setResendCooldown(45);
    } catch (err) {
      setError(getAuthErrorMessage(err, "Unable to resend the code right now."));
    }
  };

  useEffect(() => {
    if (resendCooldown <= 0) {
      if (resendTimerRef.current) {
        clearTimeout(resendTimerRef.current);
        resendTimerRef.current = null;
      }
      return;
    }

    resendTimerRef.current = setTimeout(() => {
      setResendCooldown((prev) => Math.max(prev - 1, 0));
    }, 1000);

    return () => {
      if (resendTimerRef.current) {
        clearTimeout(resendTimerRef.current);
        resendTimerRef.current = null;
      }
    };
  }, [resendCooldown]);

  if (authChecking) {
    return (
      <AuthCardShell
        eyebrow="Client, team, and owner access"
        title="Welcome back"
        subtitle="Checking your session..."
        heroTitle="Run bookings, staffing, payroll, and client access from one secure workspace."
        heroSubtitle="Sign in to continue where scheduling, customer experience, and operations stay aligned."
      >
        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="center">
          <CircularProgress size={22} />
          <Typography variant="body2" color="text.secondary">
            Redirecting to your workspace
          </Typography>
        </Stack>
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      eyebrow={step === 1 ? "Secure sign in" : "Secure verification"}
      title={step === 1 ? "Welcome back" : "Verify your sign in"}
      subtitle={
        step === 1
          ? isMobile
            ? ""
            : "Sign in to manage bookings, staffing, payroll, and operations from one workspace."
          : "Enter the one-time passcode we emailed you to complete secure access."
      }
      heroTitle={
        step === 1
          ? isMobile
            ? ""
            : "Scheduling that feels premium. Operations that stay disciplined."
          : "Protected access for bookings, staffing, payroll, and operations."
      }
      heroSubtitle={
        step === 1
          ? isMobile
            ? ""
            : "Schedulaa keeps client access, bookings, and business workflows connected inside one secure workspace."
          : "One-time verification keeps your workspace protected without adding friction to the sign-in flow."
      }
    >

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {message && (
            <Alert severity={step === 1 ? "info" : "success"} sx={{ mb: 2 }}>
              {message}
            </Alert>
          )}

          {step === 1 ? (
            <Box component="form" onSubmit={handleLoginSubmit} noValidate>
              <Stack spacing={isMobile ? 1.75 : 2.5}>
                <Typography
                  variant="overline"
                  sx={{
                    color: "text.secondary",
                    letterSpacing: 1.2,
                    fontSize: isMobile ? "0.68rem" : undefined,
                  }}
                >
                  Account access
                </Typography>
                <TextField
                  label="Email"
                  type="email"
                  sx={authInputSx}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  fullWidth
                  required
                  autoComplete="email"
                  autoFocus
                  inputProps={{ inputMode: "email", autoCapitalize: "none" }}
                />

                <PasswordField
                  label="Password"
                  sx={authInputSx}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  InputLabelProps={{
                    shrink: true,
                    sx: {
                      transform: "translate(14px, -12px) scale(0.75)",
                    },
                  }}
                  fullWidth
                  required
                  autoComplete="current-password"
                />

                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", sm: "center" }}
                  spacing={isMobile ? 0.35 : 1}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={rememberDevice}
                        onChange={(e) => setRememberDevice(e.target.checked)}
                        size={isMobile ? "small" : "medium"}
                      />
                    }
                    label={
                      <Typography variant="body2" sx={{ fontSize: isMobile ? "0.94rem" : undefined }}>
                        Remember this device for 30 days
                      </Typography>
                    }
                    sx={{ ml: -0.25 }}
                  />
                  <Button
                    size="small"
                    variant="text"
                    sx={{ px: 0.5, minHeight: 28 }}
                    onClick={() => {
                      const search = new URLSearchParams();
                      const site = siteForRedirect();
                      const forgotRole = getRoleMeta(selectedRole).apiValue;
                      if (site) search.set("site", site);
                      if (forgotRole) search.set("role", forgotRole);
                      const qs = search.toString();
                      navigate(qs ? `/forgot-password?${qs}` : "/forgot-password");
                    }}
                  >
                    Forgot password?
                  </Button>
                </Stack>

                <RoleSelect
                  label="Role"
                  value={selectedRole}
                  onChange={setSelectedRole}
                  options={ROLE_OPTIONS}
                  textFieldSx={authInputSx}
                  helperText={
                    isMobile
                      ? ""
                      : "Select your account type to ensure the right dashboard experience."
                  }
                />

                {selectedRole === "customer" ? (
                  <Stack spacing={isMobile ? 0.75 : 1}>
                    {!isMobile ? (
                      <Alert severity="info">
                        Timezone detected automatically: <strong>{formatTimezoneLabel(timezone) || timezone || "UTC"}</strong>
                      </Alert>
                    ) : (
                      <Typography variant="caption" color="text.secondary" sx={{ px: 0.25 }}>
                        Timezone: <strong>{formatTimezoneLabel(timezone) || timezone || "UTC"}</strong>
                      </Typography>
                    )}
                    <Box>
                      <Button size="small" sx={{ px: 0.5, minHeight: 28 }} onClick={() => setShowTimezoneSelect((prev) => !prev)}>
                        {showTimezoneSelect ? "Hide timezone change" : "Change timezone"}
                      </Button>
                    </Box>
                    {showTimezoneSelect ? (
                      <TimezoneSelect
                        label="Timezone"
                        value={timezone}
                        onChange={setTimezone}
                        textFieldSx={authInputSx}
                        helperText={isMobile ? "" : undefined}
                        showQuickAction={!isMobile}
                      />
                    ) : null}
                  </Stack>
                ) : (
                  <TimezoneSelect
                    label="Timezone"
                    value={timezone}
                    onChange={setTimezone}
                    textFieldSx={authInputSx}
                    helperText={
                      isMobile
                        ? ""
                        : "Detected automatically when possible. You can still search any IANA timezone if needed."
                    }
                    showQuickAction={!isMobile}
                  />
                )}

                <Button type="submit" variant="contained" fullWidth sx={authButtonSx}>
                  Sign In
                </Button>

                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={0.75}
                  justifyContent="center"
                  alignItems="center"
                  sx={{
                    pt: isMobile ? 0.75 : 1,
                    borderTop: "1px solid rgba(226,232,240,0.9)",
                  }}
                >
                  {!isMobile ? (
                    <Typography variant="body2" color="text.secondary">
                      New to Schedulaa?
                    </Typography>
                  ) : null}
                  <Button
                    size="small"
                    sx={{ minHeight: 30, px: 1 }}
                    onClick={() => {
                      const registerQs = new URLSearchParams();
                      if (planParam) registerQs.set("plan", planParam);
                      if (addonParam) registerQs.set("addon", addonParam);
                      if (intervalParam) registerQs.set("interval", intervalParam);
                      if (returnToParam) registerQs.set("returnTo", returnToParam);
                      if (siteForRedirect()) registerQs.set("site", siteForRedirect());
                      const suffix = registerQs.toString();
                      navigate(suffix ? `/register?${suffix}` : "/register");
                    }}
                  >
                    Create an account
                  </Button>
                </Stack>
              </Stack>
            </Box>
          ) : (
            <Box component="form" onSubmit={handleOTPSubmit} noValidate>
              <Stack spacing={isMobile ? 1.9 : 2.5}>
                <Typography
                  variant="overline"
                  sx={{
                    color: "text.secondary",
                    letterSpacing: 1.2,
                    fontSize: isMobile ? "0.68rem" : undefined,
                  }}
                >
                  Secure verification
                </Typography>
                {!isMobile ? (
                  <Typography variant="body2" color="text.secondary">
                    Enter the one-time code we emailed you to continue.
                  </Typography>
                ) : null}
                <TextField
                  label="One-time Passcode"
                  sx={authInputSx}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  fullWidth
                  required
                  autoComplete="one-time-code"
                  inputProps={{ inputMode: "numeric", pattern: "[0-9]*" }}
                />
                <Button type="submit" variant="contained" fullWidth sx={authButtonSx}>
                  Verify and continue
                </Button>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between">
                  <Button
                    variant="text"
                    onClick={() => {
                      setStep(1);
                      setOtp("");
                      setMessage("");
                      setError("");
                    }}
                  >
                    Back to sign in
                  </Button>
                  <Button
                    variant="text"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0}
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                  </Button>
                </Stack>
              </Stack>
            </Box>
          )}
          {!effectiveSite ? (
            <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ mt: 2.5 }}>
              <MuiLink href={buildMarketingUrl("/en")} sx={{ fontWeight: 600 }}>
                Back to website
              </MuiLink>
            </Typography>
          ) : null}
    </AuthCardShell>
  );
};

export default Login;
