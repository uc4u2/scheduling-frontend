import React, { useMemo, useState } from "react";
import {
  Button,
  Alert,
  Typography,
  TextField,
  Box,
  Stack,
  FormControlLabel,
  Checkbox,
  Link as MuiLink,
  CircularProgress,
  Chip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import PasswordField from "./PasswordField";
import api from "./utils/api";
import TimezoneSelect from "./components/TimezoneSelect";
import RoleSelect from "./components/RoleSelect";
import AuthCardShell, { authButtonSx, authInputSx } from "./components/auth/AuthCardShell";
import { getSessionUser, getAuthRedirectTarget } from "./utils/authRedirect";
import { buildMarketingLegalUrl, buildMarketingUrl } from "./config/origins";
import { getUserTimezone, formatTimezoneLabel } from "./utils/timezone";
import { WEBSITE_SETUP_SERVICES } from "./landing/data/pricingCatalog";
import { trackGAEvent, trackGAEventOnce } from "./analytics/ga";
import {
  firstRegistrationErrorField,
  passwordRequirements,
  validateRegistrationForm,
} from "./utils/registrationValidation";

const ROLE_OPTIONS = [
  {
    value: "customer",
    label: "Customer",
    description: "Book services or shop with your business",
    apiValue: "client",
  },
  {
    value: "owner",
    label: "Business Owner",
    description: "Manage your company, team, and online bookings",
    apiValue: "manager",
  },
];

const getRoleMeta = (value) =>
  ROLE_OPTIONS.find((option) => option.value === value) || ROLE_OPTIONS[1];

const USER_AGREEMENT_URL = buildMarketingLegalUrl("/user-agreement");
const TERMS_URL = buildMarketingLegalUrl("/terms");
const PRIVACY_URL = buildMarketingLegalUrl("/privacy");
const DATA_PROCESSING_URL = buildMarketingLegalUrl("/data-processing");
const BASIC_WEBSITE_SETUP = WEBSITE_SETUP_SERVICES.items.find(({ key }) => key === "basic");

const formatOfferMoney = (amount, currency = "usd") => new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: String(currency || "usd").toUpperCase(),
}).format((amount || 0) / 100);

const Register = ({ slugOverride = "" }) => {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [timezone, setTimezone] = useState(getUserTimezone());
  const [showTimezoneSelect, setShowTimezoneSelect] = useState(false);
  const [role, setRole] = useState("owner");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [agreement, setAgreement] = useState(null);
  const [agreementLoading, setAgreementLoading] = useState(true);
  const [businessName, setBusinessName] = useState("");
  const [companySlug, setCompanySlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugEditing, setSlugEditing] = useState(false);
  const [slugChecking, setSlugChecking] = useState(false);
  const [slugAvailable, setSlugAvailable] = useState(null);
  const [slugPublicUrl, setSlugPublicUrl] = useState("");
  const [publishStarterWebsite, setPublishStarterWebsite] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [websiteDesignPromoCode, setWebsiteDesignPromoCode] = useState("");
  const [websiteDesignPromoClaim, setWebsiteDesignPromoClaim] = useState("");
  const [websiteDesignPromoOffer, setWebsiteDesignPromoOffer] = useState(null);
  const [websiteDesignPromoError, setWebsiteDesignPromoError] = useState("");
  const [websiteDesignPromoBusy, setWebsiteDesignPromoBusy] = useState(false);
  const [websiteDesignInterest, setWebsiteDesignInterest] = useState(false);
  const [websiteDesignExpanded, setWebsiteDesignExpanded] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("");

  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [searchParams] = useSearchParams();
  const siteParam = (searchParams.get("site") || "").trim();
  const addonParam = (searchParams.get("addon") || "").toLowerCase();
  const intervalParam = (searchParams.get("interval") || "").toLowerCase();
  const returnToParam = (searchParams.get("returnTo") || "").trim();
  const persistedSite =
    typeof localStorage !== "undefined" ? (localStorage.getItem("site") || "").trim() : "";
  const clientSite = useMemo(
    () => String(slugOverride || "").trim() || siteParam || persistedSite,
    [persistedSite, siteParam, slugOverride]
  );
  const passwordChecklist = useMemo(() => passwordRequirements(password), [password]);

  const showPasswordRequirements = passwordFocused || Boolean(password) || Boolean(fieldErrors.password);
  const isBusinessOwner = getRoleMeta(role).apiValue === "manager";
  const agreementDocumentUrl = (key, fallback) =>
    agreement?.documents?.find((document) => document.key === key)?.url || fallback;
  const clearFieldError = (field) => {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const focusField = (field) => {
    if (!field || typeof document === "undefined") return;
    window.setTimeout(() => document.getElementById(`register-${field}`)?.focus(), 0);
  };

  const applyWebsiteDesignPromo = async () => {
    setWebsiteDesignPromoBusy(true);
    setWebsiteDesignPromoError("");
    try {
      const { data } = await api.post("/api/public/website-design/promo/validate", { code: websiteDesignPromoCode.trim() });
      setWebsiteDesignPromoClaim(data?.claim || "");
      setWebsiteDesignPromoOffer(data?.offer || null);
    } catch (requestError) {
      setWebsiteDesignPromoClaim("");
      setWebsiteDesignPromoOffer(null);
      setWebsiteDesignPromoError(requestError?.response?.data?.error === "promotion_validation_unavailable" ? "We could not check that code right now. You can still create your free account." : "That code is unavailable for Website Design. You can still create your free account.");
    } finally { setWebsiteDesignPromoBusy(false); }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const clientErrors = validateRegistrationForm({
      firstName,
      lastName,
      email,
      phone,
      password,
      // The API contract still requires this field. The single-password UI
      // intentionally supplies the same value after local policy validation.
      confirmPassword: password,
      timezone,
      acceptedTerms,
    });
    if (Object.keys(clientErrors).length) {
      setFieldErrors(clientErrors);
      setError("A few details need your attention.");
      focusField(firstRegistrationErrorField(clientErrors));
      return;
    }
    setLoading(true);
    setError("");
    setMessage("");
    setFieldErrors({});
    const targetRole = getRoleMeta(role).apiValue;
    if (targetRole === "recruiter") {
      setError("Employees are invited by their manager.");
      setLoading(false);
      return;
    }

    try {
      if (targetRole === "manager" && !businessName.trim()) {
        setFieldErrors({ business_name: "Business name is required." });
        setError("A few details need your attention.");
        focusField("business_name");
        setLoading(false);
        return;
      }
      if (targetRole === "manager" && slugAvailable !== true) {
        setFieldErrors({ company_slug: "Choose an available website address before continuing." });
        setSlugEditing(true);
        setError("A few details need your attention.");
        focusField("company_slug");
        setLoading(false);
        return;
      }
      const response = await api.post(`/register`, {
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        password,
        password_confirm: password,
        timezone,
        role: targetRole,
        company_slug: targetRole === "client" ? clientSite || undefined : undefined,
        business_name: targetRole === "manager" ? businessName.trim() : undefined,
        slug: targetRole === "manager" ? companySlug : undefined,
        publish_starter_website: targetRole === "manager" ? publishStarterWebsite : undefined,
        marketing_consent: targetRole === "manager" ? marketingConsent : undefined,
        website_design_promo_claim: targetRole === "manager" ? websiteDesignPromoClaim || undefined : undefined,
        website_design_interest: targetRole === "manager" ? websiteDesignInterest : undefined,
        agreed_to_terms: acceptedTerms,
        terms_version: targetRole === "manager" ? agreement?.version : undefined,
      });
      trackGAEvent("registration_complete", {
        account_role: targetRole,
        selected_plan: selectedPlan || "none",
      });
      setMessage(`${response.data.message}${targetRole === "manager" && (websiteDesignPromoClaim || websiteDesignInterest) ? response.data.website_design_offer_saved ? " Your Website Design offer was saved." : " Your account was created, but the optional Website Design offer could not be saved." : ""}`);
      if (targetRole === "client" && clientSite) {
        localStorage.setItem("site", clientSite);
      }
      const loginParams = new URLSearchParams();
      if (targetRole === "client" && clientSite) loginParams.set("site", clientSite);
      if (selectedPlan) loginParams.set("plan", selectedPlan);
      if (addonParam) loginParams.set("addon", addonParam);
      if (intervalParam) loginParams.set("interval", intervalParam === "yearly" ? "annual" : intervalParam);
      if (returnToParam) loginParams.set("returnTo", returnToParam);
      const nextPath = loginParams.toString() ? `/login?${loginParams.toString()}` : "/login";
      setTimeout(() => navigate(nextPath), 1500);
    } catch (err) {
      const serverErrors = err.response?.data?.field_errors;
      if (serverErrors && typeof serverErrors === "object") {
        setFieldErrors(serverErrors);
        setError("A few details need your attention.");
        focusField(firstRegistrationErrorField(serverErrors));
      } else if (err.response?.data?.error === "account_exists") {
        setFieldErrors({ email: err.response?.data?.message || "An account already exists for this email. Please log in or reset your password." });
        setError("An account already exists for this email.");
        focusField("email");
      } else {
        setError(err.response?.data?.message || "We could not create your account right now. Please try again.");
      }
    }
    setLoading(false);
  };

  React.useEffect(() => {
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
        setAuthChecking(false);
        return;
      }

      const redirectTarget = getAuthRedirectTarget({ user, searchParams });
      navigate(redirectTarget, { replace: true });
    })();

    return () => {
      active = false;
    };
  }, [navigate, searchParams]);

  React.useEffect(() => {
    const planParam = (searchParams.get("plan") || "").toLowerCase();
    if (["starter", "pro", "business"].includes(planParam)) {
      setSelectedPlan(planParam);
      try {
        localStorage.setItem("pending_plan_key", planParam);
        if (intervalParam) localStorage.setItem("pending_plan_interval", intervalParam === "yearly" ? "annual" : intervalParam);
      } catch {}
    }
  }, [intervalParam, searchParams]);

  React.useEffect(() => {
    let active = true;
    api.get("/api/public/business-owner-agreement")
      .then((response) => {
        if (active) setAgreement(response.data || null);
      })
      .catch(() => {
        if (active) setError("We could not load the current agreement. Please refresh and try again.");
      })
      .finally(() => {
        if (active) setAgreementLoading(false);
      });
    return () => { active = false; };
  }, []);

  React.useEffect(() => {
    if (!isBusinessOwner || slugEdited) return;
    const suggested = businessName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100);
    setCompanySlug(suggested);
  }, [businessName, isBusinessOwner, slugEdited]);

  React.useEffect(() => {
    if (!isBusinessOwner || !companySlug) {
      setSlugAvailable(null);
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSlugChecking(true);
      try {
        const response = await api.get("/api/public/company-slug-availability", { params: { slug: companySlug } });
        if (active) {
          setCompanySlug(response.data?.slug || companySlug);
          setSlugAvailable(response.data?.available === true);
          setSlugPublicUrl(response.data?.public_url_preview || "");
        }
      } catch {
        if (active) setSlugAvailable(false);
      } finally {
        if (active) setSlugChecking(false);
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [companySlug, isBusinessOwner]);

  React.useEffect(() => {
    if (isBusinessOwner && slugAvailable === false) {
      setSlugEditing(true);
    }
  }, [isBusinessOwner, slugAvailable]);

  if (authChecking) {
    return (
      <AuthCardShell
        layout="single"
        eyebrow="Schedulaa"
        title="Create your free account"
        subtitle="Checking your session..."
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
      layout="split"
      contentMaxWidth={720}
      eyebrow="Schedulaa"
      title="Create your free account"
      subtitle="Build your website and manage your business in one place."
      heroTitle="Your business starts here."
      heroSubtitle="Build your website, accept bookings, sell online and manage your business from one place."
      heroCards={[]}
      heroBadge=""
      heroImageFit="cover"
      heroInset={0}
      splitColumns="minmax(0, 1.22fr) minmax(360px, 1fr)"
    >
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {message && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {message}
            </Alert>
          )}
          {selectedPlan && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Plan selected: {selectedPlan.toUpperCase()} {intervalParam ? `(${intervalParam === "yearly" ? "ANNUAL" : intervalParam.toUpperCase()})` : ""} — you’ll get a 14-day trial after signup.
            </Alert>
          )}

          <Box
            component="form"
            onSubmit={handleRegister}
            onChangeCapture={() =>
              trackGAEventOnce("registration_start", "registration_start", {
                page_path: "/register",
              })
            }
            noValidate
          >
            <Stack spacing={isMobile ? 1.8 : 2.15}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={isMobile ? 1.8 : 2.5}>
                <TextField
                  id="register-first_name"
                  label="First Name"
                  fullWidth
                  sx={authInputSx}
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    clearFieldError("first_name");
                  }}
                  autoComplete="given-name"
                  inputProps={{ autoCapitalize: "words" }}
                  required
                  error={Boolean(fieldErrors.first_name)}
                  helperText={fieldErrors.first_name}
                />
                <TextField
                  id="register-last_name"
                  label="Last Name"
                  fullWidth
                  sx={authInputSx}
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    clearFieldError("last_name");
                  }}
                  autoComplete="family-name"
                  inputProps={{ autoCapitalize: "words" }}
                  required
                  error={Boolean(fieldErrors.last_name)}
                  helperText={fieldErrors.last_name}
                />
              </Stack>
              {isBusinessOwner ? (
                <Stack spacing={isMobile ? 1.4 : 1.8}>
                  <TextField
                    id="register-business_name"
                    label="Business name"
                    fullWidth
                    sx={authInputSx}
                    value={businessName}
                    onChange={(e) => {
                      setBusinessName(e.target.value);
                      clearFieldError("business_name");
                    }}
                    helperText={fieldErrors.business_name || "Use your own name if you are a sole proprietor."}
                    error={Boolean(fieldErrors.business_name)}
                    required
                  />
                  <Box
                    sx={{
                      px: { xs: 1.5, sm: 2 },
                      py: 1.25,
                      border: "1px solid",
                      borderColor: slugAvailable === false || fieldErrors.company_slug ? "error.main" : "rgba(226,232,240,0.95)",
                      borderRadius: 2.5,
                      bgcolor: "rgba(248,250,252,0.72)",
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontWeight: 700 }}>
                          Your free website
                        </Typography>
                        <Typography
                          variant="body2"
                          fontWeight={700}
                          sx={{
                            overflowWrap: "anywhere",
                            wordBreak: "break-word",
                            "@media (min-width:600px)": {
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            },
                          }}
                        >
                          {slugChecking ? "Checking your website address…" : (slugPublicUrl || companySlug || "Enter your business name")}
                        </Typography>
                      </Box>
                      <Button
                        type="button"
                        data-testid="register-slug-edit"
                        size="small"
                        onClick={() => setSlugEditing((current) => !current)}
                        aria-expanded={slugEditing}
                        sx={{ minWidth: 0, whiteSpace: "nowrap" }}
                      >
                        {slugEditing ? "Done" : "Edit"}
                      </Button>
                    </Stack>
                    {slugEditing ? (
                      <TextField
                        id="register-company_slug"
                        label="Website address"
                        fullWidth
                        size="small"
                        sx={{ ...authInputSx, mt: 1.25 }}
                        value={companySlug}
                        onChange={(e) => {
                          setSlugEdited(true);
                          setCompanySlug(e.target.value);
                          setSlugAvailable(null);
                          clearFieldError("company_slug");
                        }}
                        helperText={
                          fieldErrors.company_slug ||
                          (slugChecking
                            ? "Checking availability…"
                            : slugAvailable === true
                              ? "This address is available."
                              : slugAvailable === false
                                ? "This address is unavailable or invalid. Choose another one."
                                : "Use letters, numbers, and hyphens."
                          )
                        }
                        error={Boolean(fieldErrors.company_slug) || slugAvailable === false}
                        InputProps={{ endAdornment: slugChecking ? <CircularProgress size={18} /> : null }}
                        inputProps={{ "aria-label": "Website address" }}
                        required
                      />
                    ) : null}
                    {!slugEditing && (fieldErrors.company_slug || slugAvailable === false) ? (
                      <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.75 }}>
                        {fieldErrors.company_slug || "This address is unavailable or invalid. Edit it to choose another one."}
                      </Typography>
                    ) : null}
                  </Box>
                </Stack>
              ) : null}
              <Stack direction={{ xs: "column", sm: "row" }} spacing={isMobile ? 1.8 : 2.5}>
                <TextField
                  id="register-email"
                  label="Email"
                  fullWidth
                  sx={authInputSx}
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError("email");
                  }}
                  inputProps={{ inputMode: "email", autoCapitalize: "none" }}
                  autoComplete="email"
                  required
                  error={Boolean(fieldErrors.email)}
                  helperText={fieldErrors.email}
                />
                <TextField
                  id="register-phone"
                  label="Phone"
                  fullWidth
                  sx={authInputSx}
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    clearFieldError("phone");
                  }}
                  inputProps={{ inputMode: "tel" }}
                  autoComplete="tel"
                  required
                  error={Boolean(fieldErrors.phone)}
                  helperText={fieldErrors.phone || "For example: +1 416 555 0123"}
                />
              </Stack>
              <PasswordField
                id="register-password"
                label="Password"
                fullWidth
                sx={authInputSx}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError("password");
                  clearFieldError("password_confirm");
                }}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                InputLabelProps={{
                  shrink: true,
                  sx: { transform: "translate(14px, -12px) scale(0.75)" },
                }}
                autoComplete="new-password"
                error={Boolean(fieldErrors.password) || Boolean(fieldErrors.password_confirm)}
                helperText={fieldErrors.password || fieldErrors.password_confirm}
                required
              />
              {showPasswordRequirements ? <Box sx={{ mt: isMobile ? -1.1 : -1.4, px: 0.5 }} aria-live="polite">
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.35 }}>
                  Your password needs:
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.65}>
                  {passwordChecklist.map((requirement) => (
                    <Typography
                      key={requirement.key}
                      variant="caption"
                      sx={{ color: requirement.pass ? "success.main" : "text.secondary", fontWeight: requirement.pass ? 700 : 400 }}
                    >
                      {requirement.pass ? "✓" : "○"} {requirement.label}
                    </Typography>
                  ))}
                </Stack>
              </Box> : null}

              <Stack direction={{ xs: "column", sm: "row" }} spacing={isMobile ? 1.8 : 2.5} alignItems="flex-start">
              {role === "customer" ? (
                <Stack spacing={isMobile ? 0.75 : 1} sx={{ width: "100%" }}>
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
                      onChange={(value) => {
                        setTimezone(value);
                        clearFieldError("timezone");
                      }}
                      textFieldSx={authInputSx}
                      helperText={fieldErrors.timezone || ""}
                      showQuickAction={!isMobile}
                      required
                    />
                  ) : null}
                </Stack>
              ) : (
                <TimezoneSelect
                  label="Timezone"
                  value={timezone}
                  onChange={(value) => {
                    setTimezone(value);
                    clearFieldError("timezone");
                  }}
                  textFieldSx={authInputSx}
                  helperText={fieldErrors.timezone || ""}
                  showQuickAction={!isMobile}
                  required
                />
              )}

              <Stack spacing={0.5} sx={{ width: "100%" }}>
                <RoleSelect
                  label="Role"
                  value={role}
                  onChange={setRole}
                  options={ROLE_OPTIONS}
                  textFieldSx={authInputSx}
                  required
                  helperText=""
                />
                <Typography variant="caption" color="text.secondary" sx={{ px: 0.25, fontSize: isMobile ? "0.74rem" : undefined }}>
                  Employees are invited by their manager.
                </Typography>
              </Stack>
              </Stack>

              {isBusinessOwner ? <Accordion
                disableGutters
                elevation={0}
                expanded={websiteDesignExpanded}
                onChange={(_, expanded) => setWebsiteDesignExpanded(expanded)}
                sx={{
                  border: "1px solid rgba(249,115,22,0.26)",
                  borderRadius: 2,
                  overflow: "hidden",
                  bgcolor: "rgba(249,115,22,0.045)",
                  "&:before": { display: "none" },
                }}
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls="website-design-promo-content" id="website-design-promo-header">
                  <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flex: 1, pr: 1 }}>
                    <LocalOfferOutlinedIcon sx={{ color: "#f97316" }} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography fontWeight={800}>Professional website design &amp; promo code</Typography>
                      <Typography variant="body2" color="text.secondary">Have a promo code or need help building your website?</Typography>
                    </Box>
                    {!websiteDesignExpanded && websiteDesignPromoOffer ? <Chip size="small" color="success" label={`Save ${formatOfferMoney(websiteDesignPromoOffer.discount_amount, websiteDesignPromoOffer.currency)}`} /> : null}
                  </Stack>
                </AccordionSummary>
                <AccordionDetails id="website-design-promo-content"><Stack spacing={1.5}>
                  <Typography variant="body2" color="text.secondary">Your starter website is free. Our team can customize an existing Schedulaa template for your business, with up to five pages.</Typography>
                  <Typography variant="subtitle2">{BASIC_WEBSITE_SETUP?.name || "Basic Website Setup"} — {BASIC_WEBSITE_SETUP?.price || "US$499"}</Typography>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <TextField label="Promo code" value={websiteDesignPromoCode} onChange={(event) => { setWebsiteDesignPromoCode(event.target.value); setWebsiteDesignPromoClaim(""); setWebsiteDesignPromoOffer(null); setWebsiteDesignPromoError(""); }} fullWidth size="small" inputProps={{ autoCapitalize: "characters" }} />
                    <Button variant="outlined" onClick={applyWebsiteDesignPromo} disabled={!websiteDesignPromoCode.trim() || websiteDesignPromoBusy}>{websiteDesignPromoBusy ? "Checking…" : "Apply"}</Button>
                  </Stack>
                  {websiteDesignPromoOffer ? <Alert severity="success">Regular price: {formatOfferMoney(websiteDesignPromoOffer.original_amount, websiteDesignPromoOffer.currency)}. Discount: {formatOfferMoney(websiteDesignPromoOffer.discount_amount, websiteDesignPromoOffer.currency)}. Final pre-tax price: <strong>{formatOfferMoney(websiteDesignPromoOffer.final_amount, websiteDesignPromoOffer.currency)}</strong>{websiteDesignPromoOffer.stripe_expires_at ? ` • Expires ${new Date(websiteDesignPromoOffer.stripe_expires_at).toLocaleString()}` : ""}. It will be saved after successful registration.</Alert> : null}
                  {websiteDesignPromoError ? <Alert severity="info">{websiteDesignPromoError}</Alert> : null}
                  <FormControlLabel control={<Checkbox checked={websiteDesignInterest} onChange={(event) => setWebsiteDesignInterest(event.target.checked)} />} label="I’m interested in professional Website Design setup." />
                  <Typography variant="caption" color="text.secondary">Domain registration is not included. Domain connection assistance is included only when an eligible offer says so. Registration is free and no payment is required today. <MuiLink href={buildMarketingUrl("/en/pricing")} target="_blank" rel="noopener">View service details</MuiLink>.</Typography>
                </Stack></AccordionDetails>
              </Accordion> : null}
              {isBusinessOwner ? (
                <FormControlLabel
                  control={
                    <Checkbox
                      inputProps={{ id: "register-publish_starter_website" }}
                      checked={publishStarterWebsite}
                      onChange={(e) => setPublishStarterWebsite(e.target.checked)}
                      color="primary"
                      size={isMobile ? "small" : "medium"}
                    />
                  }
                  label={
                    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                      <strong>Publish my free website after signup.</strong>
                      <br />
                      It will be publicly accessible. You can edit or unpublish it anytime from your dashboard.
                    </Typography>
                  }
                  sx={{ alignItems: "flex-start", ml: -0.25 }}
                />
              ) : null}
              <FormControlLabel
                control={
                  <Checkbox
                    inputProps={{ id: "register-agreed_to_terms" }}
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      clearFieldError("agreed_to_terms");
                    }}
                    color="primary"
                    size={isMobile ? "small" : "medium"}
                  />
                }
                label={
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: isMobile ? "0.94rem" : undefined, lineHeight: isMobile ? 1.55 : undefined }}
                  >
                    {isBusinessOwner ? "I confirm that I am authorized to create and manage this business account. I agree to the " : "I agree to the "}
                    <MuiLink href={agreementDocumentUrl("user_agreement", USER_AGREEMENT_URL)} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                      User Agreement
                    </MuiLink>
                    ,{" "}
                    <MuiLink href={agreementDocumentUrl("terms", TERMS_URL)} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                      Terms of Service
                    </MuiLink>
                    {isBusinessOwner ? " including the " : ", the "}
                    <MuiLink href={agreementDocumentUrl("data_processing", DATA_PROCESSING_URL)} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                      Data Processing Addendum
                    </MuiLink>
                    {isBusinessOwner ? " where applicable, and acknowledge the " : ", and the "}
                    <MuiLink href={agreementDocumentUrl("privacy", PRIVACY_URL)} target="_blank" rel="noopener" sx={{ fontWeight: 600 }}>
                      Privacy Policy
                    </MuiLink>
                    .
                  </Typography>
                }
                sx={{ alignItems: "flex-start", ml: -0.25 }}
              />
              {fieldErrors.agreed_to_terms ? (
                <Typography color="error" variant="caption" sx={{ mt: isMobile ? -1.1 : -1.5, px: 0.25 }}>
                  {fieldErrors.agreed_to_terms}
                </Typography>
              ) : null}
              {isBusinessOwner ? (
                <FormControlLabel
                  control={
                    <Checkbox
                      inputProps={{ id: "register-marketing_consent" }}
                      checked={marketingConsent}
                      onChange={(e) => setMarketingConsent(e.target.checked)}
                      color="primary"
                      size={isMobile ? "small" : "medium"}
                    />
                  }
                  label={
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: isMobile ? "0.94rem" : undefined, lineHeight: isMobile ? 1.55 : undefined }}>
                      I&apos;d like to receive occasional product updates, helpful tips, and special offers from Schedulaa. I can unsubscribe at any time.
                    </Typography>
                  }
                  sx={{ alignItems: "flex-start", ml: -0.25 }}
                />
              ) : null}

              <Button
                variant="contained"
                fullWidth
                type="submit"
                disabled={loading || (isBusinessOwner && (agreementLoading || !agreement))}
                sx={authButtonSx}
              >
                {loading ? "Creating your account..." : "Create free account"}
              </Button>
              <Typography
                variant="body2"
                color="text.secondary"
                textAlign="center"
                sx={{
                  pt: isMobile ? 0.75 : 1,
                  borderTop: "1px solid rgba(226,232,240,0.9)",
                }}
              >
                Already have an account?{" "}
                <MuiLink
                  component={RouterLink}
                  to={
                    (() => {
                      const nextParams = new URLSearchParams();
                      if (selectedPlan) nextParams.set("plan", selectedPlan);
                      if (clientSite) nextParams.set("site", clientSite);
                      const suffix = nextParams.toString();
                      return suffix ? `/login?${suffix}` : "/login";
                    })()
                  }
                  sx={{ fontWeight: 600 }}
                >
                  Log in
                </MuiLink>
              </Typography>
              {!clientSite ? (
                <Typography variant="body2" color="text.secondary" textAlign="center">
                  <MuiLink href={buildMarketingUrl("/en")} sx={{ fontWeight: 600 }}>
                    Back to website
                  </MuiLink>
                </Typography>
              ) : null}
            </Stack>
          </Box>
    </AuthCardShell>
  );
};

export default Register;
