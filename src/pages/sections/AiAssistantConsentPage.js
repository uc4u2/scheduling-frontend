import React, { useEffect, useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Container,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { tenantAssistant } from "../../utils/api";

const groups = [
  ["booking", ["services", "availability", "bookings", "packages"]],
  ["clients", ["customers"]],
  ["team", ["employees", "schedules", "workforce", "attendance", "leave", "training"]],
  ["finance", ["finance", "invoices", "payments", "payroll", "billing", "tax"]],
  ["website", ["website", "media", "domains", "products", "orders", "shipping", "marketing", "analytics"]],
  ["business", ["assistant", "company", "ownership"]],
];

const defaultReads = ["assistant.whoami", "customers.read", "employee.schedule.read"];
const writeScopes = ["employee.availability.write", "employees.permissions.write", "workforce.write"];

function accessLabel(item, t) {
  if (item.scope.startsWith("workforce.")) return item.description;
  const scope = item.scope.replaceAll(".", "_");
  return t(`settings.aiAssistants.scopeLabels.${scope}`, item.description);
}

function AccessSummary({ record, selected }) {
  const { t } = useTranslation();
  const has = scope => selected.includes(scope);
  const lines = [];
  const add = (key, text) => lines.push(t(`settings.aiAssistants.summary.${key}`, text));
  const summarized = new Set();
  const include = (scope, key, text) => {
    if (has(scope)) {
      add(key, text);
      summarized.add(scope);
    }
  };
  if (record.profile === "employee") {
    include("employee.schedule.read", "personal", "See your assigned appointments, booking availability and shifts.");
    if (has("employee.availability.write")) {
      const actions = record.employee_actions || [];
      if (actions.length === 3) {
        add("allTimes", "Propose opening, editing and closing your booking times.");
      } else {
        if (actions.includes("employee_availability_open")) add("open", "Propose opening your booking times.");
        if (actions.includes("employee_availability_edit")) add("edit", "Propose edits to your free booking times.");
        if (actions.includes("employee_availability_close")) add("close", "Propose closing your booking times.");
      }
      summarized.add("employee.availability.write");
    }
  } else {
    include("assistant.whoami", "account", "See your account and past requests.");
    if (has("customers.read") && has("services.read")) {
      add("customersServices", "Find customers by name and see services and prices.");
      summarized.add("customers.read");
      summarized.add("services.read");
    } else {
      include("customers.read", "customers", "Find customers by name.");
      include("services.read", "services", "See services, prices and assigned providers.");
    }
    if (has("bookings.manage") && has("bookings.write")) {
      add("bookingsAll", "Review bookings and payments. Propose bookings, changes, cancellations or payment requests.");
      summarized.add("bookings.manage");
      summarized.add("bookings.write");
    } else {
      include("bookings.manage", "bookings", "Review bookings and payment summaries. Propose changes or cancellations.");
      include("bookings.write", "newBooking", "Propose new bookings, including payment requests.");
    }
    if (has("availability.write")) {
      add("availabilityChanges", "Check and propose changes to open times.");
      summarized.add("availability.read");
      summarized.add("availability.write");
    } else {
      include("availability.read", "availability", "See open booking times.");
    }
    if (has("employees.read") && has("employees.permissions.write")) {
      add("staffAccess", "See staff profiles and contact details. Propose changes to booking permissions and AI access.");
      summarized.add("employees.read");
      summarized.add("employees.permissions.write");
    } else {
      include("employees.read", "team", "See staff profiles, addresses, contact details and permissions.");
      include("employees.permissions.write", "teamChanges", "Propose changes to staff booking permissions and AI access.");
    }
    include("schedules.read", "shifts", "View shift rules and suggest schedules.");
    if (has("website.read") && has("products.read")) {
      add("shop", "View website, product and stock details.");
      summarized.add("website.read");
      summarized.add("products.read");
    } else {
      include("website.read", "website", "See website pages, media and domain status.");
      include("products.read", "products", "See products, prices and stock.");
    }
    include("analytics.read", "reports", "View business reports.");
  }
  (record.requested_scopes || []).filter(item => has(item.scope) && !summarized.has(item.scope))
    .forEach(item => lines.push(accessLabel(item, t)));
  return (
    <Box>
      <Typography fontWeight={600}>{lines.length
        ? t("settings.aiAssistants.canHelp", "Your assistant can help you")
        : t("settings.aiAssistants.noAccess", "Choose access under Customize access to connect.")}</Typography>
      <Box component="ul" sx={{ my: 0.5, pl: 2.5 }}>
        {lines.map(line => <Typography key={line} component="li" variant="body2" sx={{ lineHeight: 1.4 }}>{line}</Typography>)}
      </Box>
      {record.profile === "employee" ? (
        <Typography variant="body2">{has("employee.availability.write")
          ? t("settings.aiAssistants.employeeApproval", "Your manager controls your access. You approve each change in Schedulaa.")
          : t("settings.aiAssistants.employeeReadOnly", "Read only")}</Typography>
      ) : has("workforce.write") ? (
        <Typography variant="body2" fontWeight={600}>
          Review affected employees, dates and times in Schedulaa. Each workforce change requires your approval.
        </Typography>
      ) : selected.some(scope => !scope.endsWith(".read") && scope !== "assistant.whoami") && (
        <Typography variant="body2" fontWeight={600}>
          {t("settings.aiAssistants.managerApproval", "You approve booking, availability and permission changes separately.")}
        </Typography>
      )}
    </Box>
  );
}

function requirements(item) {
  if (item.requires) return item.requires;
  // Keep older consent responses usable during a staggered release.
  if (item.scope === "customers.contact.read") return ["customers.read"];
  if (item.scope === "employee.availability.write") return ["employee.schedule.read"];
  if (item.scope === "employees.permissions.write") return ["employees.read"];
  return [];
}

function removeDependentChoices(current, scope, requested) {
  const removed = new Set([scope]);
  let size;
  do {
    size = removed.size;
    requested.forEach(item => {
      if (requirements(item).some(required => removed.has(required))) removed.add(item.scope);
    });
  } while (size !== removed.size);
  return current.filter(choice => !removed.has(choice));
}

function ConsentChoices({ record, selected, toggle, disabled }) {
  const { t } = useTranslation();
  const requested = record.requested_scopes || [];
  const renderOption = item => {
    const missing = requirements(item).filter(scope => !selected.includes(scope));
    const description = accessLabel(item, t);
    return (
      <Box key={item.scope}>
        <FormControlLabel
          control={<Checkbox
            checked={selected.includes(item.scope)}
            disabled={disabled || missing.length > 0}
            onChange={() => toggle(item.scope)}
            inputProps={{ "aria-label": description }}
          />}
          label={description}
        />
        {missing.map(scope => (
          <Typography key={scope} variant="caption" display="block" color="text.secondary">
            {t("settings.aiAssistants.requires", "Select this first")} · {requested.find(item => item.scope === scope)?.description}
          </Typography>
        ))}
      </Box>
    );
  };
  if (record.profile === "employee" || requested.length <= 3) return requested.map(renderOption);

  const categories = groups.map(([key, prefixes]) => [
    key, requested.filter(item => prefixes.includes(item.scope.split(".")[0])),
  ]);
  categories.push(["other", requested.filter(item => !categories.some(([, items]) => items.includes(item)))]);
  return (
    <>
      {categories.filter(([, items]) => items.length).map(([key, items]) => (
        <Accordion key={key} disableGutters elevation={0} sx={{ border: 1, borderColor: "divider" }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Stack sx={{ width: "100%" }}>
              <Typography fontWeight={600}>{t(`settings.aiAssistants.groups.${key}`)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {items.filter(item => selected.includes(item.scope)).length} / {items.length} {t("settings.aiAssistants.selected", "selected")}
              </Typography>
            </Stack>
          </AccordionSummary>
          <AccordionDetails>{items.map(renderOption)}</AccordionDetails>
        </Accordion>
      ))}
    </>
  );
}

export default function AiAssistantConsentPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const transactionId = useMemo(() => new URLSearchParams(location.search).get("transaction") || "", [location.search]);
  const [record, setRecord] = useState(null);
  const [selected, setSelected] = useState([]);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem("token");
    setRecord(null);
    setSelected([]);
    setConsent(false);
    setError("");
    setUnavailable(false);
    setLoading(true);
    if (!transactionId) {
      setLoading(false);
      setError(t("settings.aiAssistants.consentMissing", "This approval link is incomplete."));
      return undefined;
    }
    if (!token) {
      const next = `/manager/ai-assistant-consent?transaction=${encodeURIComponent(transactionId)}`;
      navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true });
      return undefined;
    }
    let active = true;
    tenantAssistant
      .authorization(transactionId)
      .then((payload) => {
        if (!active) return;
        setRecord(payload);
        const choices = payload.recommended_scopes || defaultReads;
        const requested = payload.requested_scopes || [];
        const allowed = requested.filter(item => !item.scope.startsWith("workforce.") && choices.includes(item.scope) &&
          requirements(item).every(parent => choices.includes(parent)));
        setSelected(allowed.map(item => item.scope));
      })
      .catch((requestError) => {
        if (!active) return;
        const status = requestError?.response?.status;
        const code = requestError?.response?.data?.error;
        if (status === 404 && (!code || code === "not_found")) {
          setUnavailable(true);
        } else if (status === 401) {
          const next = `/manager/ai-assistant-consent?transaction=${encodeURIComponent(transactionId)}`;
          navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true });
        } else if (code === "subscription_required") {
          setError(t("settings.aiAssistants.subscriptionRequired", "AI Assistant is included with an eligible Starter or higher subscription. Please review your subscription to connect."));
        } else if (code === "authorization_expired") {
          setError(t("settings.aiAssistants.consentExpired", "This approval link has expired or was already used."));
        } else if (code === "not_manager" || code === "integration_permission" || code === "support_session") {
          setError(
            t(
              "settings.aiAssistants.consentDeniedRole",
              "This account cannot approve an assistant connection."
            )
          );
        } else {
          setError(t("settings.aiAssistants.consentLoadError", "This approval could not be loaded."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [navigate, t, transactionId]);

  const toggle = (scope) => {
    setConsent(false);
    setSelected((current) => {
      if (current.includes(scope)) {
        return removeDependentChoices(current, scope, record.requested_scopes);
      }
      return [...current, scope];
    });
  };

  const decide = async (decision) => {
    setSubmitting(true);
    setError("");
    try {
      const approved = decision === "approve" && consent;
      const scopes = approved ? selected : [];
      const confirmWrites = scopes.some(scope => writeScopes.includes(scope));
      const result = await tenantAssistant.decide(transactionId, {
        decision, consent: approved, scopes,
        ...(confirmWrites && { confirm_write_access: true }),
      });
      if (result?.redirect_to) {
        window.location.assign(result.redirect_to);
        return;
      }
      setError(t("settings.aiAssistants.consentNoReturn", "Schedulaa could not return you to the assistant."));
    } catch (requestError) {
      setError(requestError?.response?.data?.error === "subscription_required"
        ? t("settings.aiAssistants.subscriptionRequired", "AI Assistant is included with an eligible Starter or higher subscription. Please review your subscription to connect.")
        : t("settings.aiAssistants.consentSaveError", "The approval could not be saved."));
    } finally {
      setSubmitting(false);
    }
  };

  const employeeAccess = record?.profile === "employee";
  const name = record?.reported_client_name?.trim();
  const assistant = name || t("settings.aiAssistants.assistantName", "assistant");
  const employeeWrite = employeeAccess && record?.employee_actions?.length > 0;
  const readOnly = employeeAccess && selected.includes("employee.schedule.read") && !selected.includes("employee.availability.write");

  return (
    <Container maxWidth="sm" sx={{ py: 1.5, overflowWrap: "anywhere" }}>
      <Stack spacing={1}>
        <Typography variant="h5" component="h1">
          {record ? t("settings.aiAssistants.consentConnectTitle", "Connect {{name}} to Schedulaa", { name: assistant })
            : t("settings.aiAssistants.consentTitle", "Connect assistant")}
        </Typography>
        {loading && (
          <Stack direction="row" spacing={1} alignItems="center" aria-busy="true">
            <CircularProgress size={18} />
            <Typography>{t("settings.aiAssistants.loading", "Checking whether AI assistant connections are available.")}</Typography>
          </Stack>
        )}
        {!loading && unavailable && (
          <Alert severity="info">
            {t("settings.aiAssistants.unavailable", "AI assistant connections are not available for this account right now.")}
          </Alert>
        )}
        {!loading && error && <Alert severity="error">{error}</Alert>}
        {!loading && record && (
          <Box>
            <Stack spacing={1}>
              <Box sx={{ overflowWrap: "anywhere" }}>
                <Typography variant="body1" fontWeight={600}>{record.business?.name}</Typography>
                <Typography variant="body2">
                  {t("settings.aiAssistants.account", "Signed in as")} {record.account?.display_name}
                  {" · "}{employeeAccess ? t("settings.aiAssistants.artist", "Employee") : t("settings.aiAssistants.manager", "Manager")}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t("settings.aiAssistants.connectorDisclosure", "Connector name unverified")}
                  {record.redirect_host && <> · {record.redirect_host}</>}
                </Typography>
              </Box>
              <AccessSummary record={record} selected={selected} />
              <Typography variant="body2" color="text.secondary">
                {t("settings.aiAssistants.newAuthorizationExplanation", "This applies only to the new connection.")}
              </Typography>
              {(!employeeAccess || employeeWrite || !record.recommended_scopes) && (
                <Accordion disableGutters elevation={0} TransitionProps={{ unmountOnExit: true }}
                  sx={{ border: 1, borderColor: "divider" }}>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    {t("settings.aiAssistants.customize", "Customize access")}
                    {employeeWrite && !readOnly && (
                      <Typography component="span" color="text.secondary" sx={{ ml: 1 }} variant="body2">
                        {t("settings.aiAssistants.readOnlyOption", "Read-only option")}
                      </Typography>
                    )}
                  </AccordionSummary>
                  <AccordionDetails>
                    <ConsentChoices record={record} selected={selected} toggle={toggle} disabled={submitting} />
                  </AccordionDetails>
                </Accordion>
              )}
            </Stack>
            <FormControlLabel
              sx={{ mt: 0.5, "& .MuiFormControlLabel-label": { fontSize: "0.92rem" } }}
              control={
                <Checkbox
                  checked={consent}
                  disabled={submitting || !selected.length}
                  onChange={(event) => setConsent(event.target.checked)}
                  inputProps={{ "aria-label": t("settings.aiAssistants.consentCheck", "I approve this access for my account and business.") }}
                />
              }
              label={t(
                "settings.aiAssistants.consentCheck",
                "I approve this access for my account and business."
              )}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
              <Button variant="contained" disabled={!consent || submitting || selected.length === 0} onClick={() => decide("approve")}>
                {t("settings.aiAssistants.connectName", "Connect {{name}}", { name: assistant })}
              </Button>
              <Button variant="text" color="inherit" disabled={submitting} onClick={() => decide("deny")}>
                {t("settings.aiAssistants.deny", "Deny")}
              </Button>
              {employeeAccess ? (
                <Button component={Link} to="/employee/ai-assistant">{t("permissions.employeeAi")}</Button>
              ) : (
                <Button component={Link} to="/manager/settings?tab=ai-assistants">
                  {t("settings.aiAssistants.back", "Back to settings")}
                </Button>
              )}
            </Stack>
          </Box>
        )}
      </Stack>
    </Container>
  );
}
