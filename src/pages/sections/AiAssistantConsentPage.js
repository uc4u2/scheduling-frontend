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

import AccessPresets, { accessPresets } from "./AccessPresets";
import AutomaticExecution, { automaticReady, eligibleGroups } from "./AutomaticExecution";

const groups = [
  ["booking", ["services", "availability", "bookings", "packages"]],
  ["clients", ["customers"]],
  ["team", ["employees", "schedules", "workforce", "attendance", "leave", "training"]],
  ["finance", ["finance", "invoices", "payments", "payroll", "billing", "tax"]],
  ["website", ["website", "media", "domains", "products", "orders", "shipping", "marketing", "analytics"]],
  ["business", ["assistant", "company", "ownership"]],
];

const defaultReads = ["assistant.whoami", "customers.read", "employee.schedule.read"];
const writeScopes = ["customers.communications.write", "customers.notes.write", "employee.availability.write", "employees.permissions.write", "workforce.write"];

function accessLabel(item, t) {
  if (["bookings.operations", "marketing.drafts.write", "bookings.manage", "marketing.write"].includes(item.scope)
    || item.scope.startsWith("workforce.")) return item.description;
  const scope = item.scope.replaceAll(".", "_");
  return t(`settings.aiAssistants.scopeLabels.${scope}`, item.description);
}

// Older servers recommended staff profiles, delegation and booking payment details. Ignore these
// during a staggered release and take all other defaults from this transaction.
const legacyPrivateDefaults = new Set(["employees.read", "employees.permissions.write", "bookings.manage"]);

function recommended(record) {
  const choices = record.recommended_scopes || defaultReads;
  return (record.requested_scopes || [])
    .filter(item => choices.includes(item.scope) && !legacyPrivateDefaults.has(item.scope))
    .map(item => item.scope);
}

function prerequisites(item, requested) {
  if (!item) return null;
  const needed = new Set(requirements(item));
  for (const scope of needed) {
    const parent = requested.find(choice => choice.scope === scope);
    if (!parent) return null;
    requirements(parent).forEach(value => needed.add(value));
  }
  return [...needed];
}

function AccessSummary({ record, selected }) {
  const { t } = useTranslation();
  const has = scope => selected.includes(scope);
  const lines = [];
  const add = (key, text) => lines.push(t(`settings.aiAssistants.summary.${key}`, text));
  const optional = [];
  const dailyScopes = recommended(record);
  if (record.profile === "employee") {
    if (has("employee.schedule.read")) {
      add("personal", "See your assigned appointments, booking availability and shifts.");
    }
    if (has("employee.availability.write")) {
      const actions = record.employee_actions || [];
      if (actions.length === 3) {
        add("allTimes", "Propose opening, editing and closing your booking times.");
      } else {
        if (actions.includes("employee_availability_open")) add("open", "Propose opening your booking times.");
        if (actions.includes("employee_availability_edit")) add("edit", "Propose edits to your free booking times.");
        if (actions.includes("employee_availability_close")) add("close", "Propose closing your booking times.");
      }
    }
  } else {
    const topics = [];
    const topic = (key, label, ...scopes) => {
      if (scopes.some(has)) topics.push(t(`settings.aiAssistants.summary.${key}`, label));
    };
    topic("appointments", "appointments", "bookings.read");
    topic("clientNames", "customer names", "customers.read");
    topic("servicesAndPrices", "services and prices", "services.read");
    topic("bookingTimes", "open booking times", "availability.read");
    topic("teamSchedule", "team schedules and swaps", "workforce.read");
    topic("leaveRequests", "leave requests", "leave.read");
    topic("trainingOverview", "training", "training.read");
    topic("missingPunches", "missed clock-ins and clock-outs", "attendance.read");
    topic("shopDetails", "stock", "products.read");
    topic("siteDetails", "website details", "website.read");
    topic("businessReports", "reports", "analytics.read");
    if (topics.length) {
      lines.push(t("settings.aiAssistants.summary.view", "View {{topics}}.", { topics: topics.join(", ") }));
    } else if (has("assistant.whoami")) {
      add("account", "See your account and past requests.");
    }

    const changes = [];
    const change = (key, label, ...scopes) => {
      if (scopes.some(has)) changes.push(t(`settings.aiAssistants.summary.${key}`, label));
    };
    if (has("schedules.read") && !has("schedules.write")) add("planning", "Prepare shift suggestions without assigning anyone.");
    change("bookingChanges", "appointment changes and cancellations", "bookings.manage");
    change("newBookings", "new bookings and payment requests", "bookings.write");
    change("openTimes", "availability changes", "availability.write", "workforce.write");
    change("staffChanges", "shift changes and swaps", "workforce.write");
    if (!has("workforce.write")) change("assignments", "shift assignments", "schedules.write");
    change("leaveDecisions", "leave decisions", "leave.review");
    change("trainingAssignments", "training assignments", "training.assign");
    change("attendanceReports", "attendance reports", "attendance.reports.write");
    if (changes.length) {
      lines.push(t("settings.aiAssistants.summary.propose", "Propose {{changes}} for your approval.", {
        changes: changes.join(", "),
      }));
    }
    (record.requested_scopes || []).filter(item => has(item.scope) && !dailyScopes.includes(item.scope))
      .forEach(item => optional.push(accessLabel(item, t)));
  }
  return (
    <Box>
      <Typography fontWeight={600}>{selected.length
        ? t("settings.aiAssistants.canHelp", "Your assistant can help you")
        : t("settings.aiAssistants.noAccess", "Choose access under Customize access to connect.")}</Typography>
      {lines.map(line => <Typography key={line} variant="body2" sx={{ mt: 0.5, lineHeight: 1.5 }}>{line}</Typography>)}
      {optional.length > 0 && <Alert severity="info" sx={{ mt: 1 }}>
        <Typography fontWeight={600}>{t("settings.aiAssistants.extraAccess", "Additional access you selected")}</Typography>
        {optional.map(line => <Typography key={line} variant="body2">{line}</Typography>)}
      </Alert>}
      {record.profile === "employee" && <Typography variant="body2">{has("employee.availability.write")
        ? t("settings.aiAssistants.employeeApproval", "Your manager controls your access. You approve each change in Schedulaa.")
        : t("settings.aiAssistants.employeeReadOnly", "Read only")}</Typography>}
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

function ConsentChoices({ record, selected, toggle, disabled, sensitive = false, toggleGroup }) {
  const { t } = useTranslation();
  const requested = record.requested_scopes || [];
  const optional = record.manager_presets?.sensitive || [];
  const restrictedScopes = record.manager_presets?.restricted || [];
  const options = record.manager_presets
    ? requested.filter(item => optional.includes(item.scope) === sensitive)
    : requested;
  const renderOption = item => {
    const parents = prerequisites(item, requested);
    const restricted = restrictedScopes.includes(item.scope) || parents?.some(scope => restrictedScopes.includes(scope));
    const missing = (parents || []).filter(scope => !selected.includes(scope));
    const description = accessLabel(item, t);
    return (
      <Box key={item.scope}>
        <FormControlLabel
          control={<Checkbox
            checked={selected.includes(item.scope)}
            disabled={disabled || !parents || restricted}
            onChange={() => toggle(item.scope)}
            inputProps={{ "aria-label": description }}
          />}
          label={<>
            {description}
            {missing.length > 0 && <Typography variant="caption" display="block" color="text.secondary">
              {t("settings.aiAssistants.alsoIncludes", "Also selects")} {missing.map(scope =>
                accessLabel(requested.find(choice => choice.scope === scope), t)).join(" · ")}
            </Typography>}
            {restricted && <Typography variant="caption" display="block" color="text.secondary">
              This access requires additional permissions, a feature or a different subscription.
            </Typography>}
            {!parents && <Typography variant="caption" display="block" color="text.secondary">
              {t("settings.aiAssistants.missingAccess", "The assistant must request the required access first.")}
            </Typography>}
          </>}
        />
      </Box>
    );
  };
  if (sensitive || record.profile === "employee" || (!record.manager_presets && requested.length <= 3)) {
    return options.map(renderOption);
  }

  const categories = groups.map(([key, prefixes]) => [
    key, options.filter(item => prefixes.includes(item.scope.split(".")[0])),
  ]);
  categories.push(["other", options.filter(item => !categories.some(([, items]) => items.includes(item)))]);
  return (
    <>
      {categories.filter(([, items]) => items.length).map(([key, items]) => {
        const label = t(`settings.aiAssistants.groups.${key}`);
        const scopes = items.filter(item => !restrictedScopes.includes(item.scope)
          && prerequisites(item, requested)?.every(scope => !restrictedScopes.includes(scope) && !optional.includes(scope)))
          .map(item => item.scope);
        const selectedCount = scopes.filter(scope => selected.includes(scope)).length;
        return (
          <Stack key={key} direction="row" alignItems="flex-start">
            {toggleGroup && (
              <Checkbox size="small" inputProps={{ "aria-label": "Select standard permissions for " + label }}
                checked={scopes.length > 0 && selectedCount === scopes.length}
                indeterminate={selectedCount > 0 && selectedCount < scopes.length}
                disabled={disabled || !scopes.length}
                onChange={event => toggleGroup(scopes, event.target.checked)} />
            )}
            <Accordion disableGutters elevation={0} sx={{ border: 1, borderColor: "divider", flex: 1, minWidth: 0 }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Stack sx={{ width: "100%" }}>
                  <Typography fontWeight={600}>{label}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {items.filter(item => selected.includes(item.scope)).length} / {items.length} {t("settings.aiAssistants.selected", "selected")}
                  </Typography>
                </Stack>
              </AccordionSummary>
              <AccordionDetails>{items.map(renderOption)}</AccordionDetails>
            </Accordion>
          </Stack>
        );
      })}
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
  const [preset, setPreset] = useState("daily");
  const [expanded, setExpanded] = useState(false);
  const [consent, setConsent] = useState(false);
  const [automatic, setAutomatic] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem("token");
    setPreset("daily");
    setExpanded(false);
    setRecord(null);
    setSelected([]);
    setAutomatic(null);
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
        const requestedScopes = payload.requested_scopes?.map(item => ({
          ...item, requires: payload.access_dependencies?.[item.scope] || item.requires,
        }));
        setRecord({ ...payload, requested_scopes: requestedScopes });
        const choices = payload.manager_presets?.daily || recommended(payload);
        const requested = requestedScopes || [];
        setSelected(choices.filter(scope => {
          const item = requested.find(entry => entry.scope === scope);
          return !payload.manager_presets?.restricted?.includes(scope)
            && !payload.manager_presets?.sensitive?.includes(scope)
            && prerequisites(item, requested)?.every(parent => choices.includes(parent));
        }));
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

  const choosePreset = key => {
    setPreset(key);
    setExpanded(key === "custom");
    setConsent(false);
    setAutomatic(null);
    if (key !== "custom") {
      const choices = record.manager_presets[key];
      setSelected(choices.filter(scope => {
        const item = record.requested_scopes.find(entry => entry.scope === scope);
        return !record.manager_presets.restricted.includes(scope) && !record.manager_presets.sensitive.includes(scope)
          && prerequisites(item, record.requested_scopes)?.every(parent => choices.includes(parent));
      }));
    }
  };

  const keepPreviousAccess = () => {
    choosePreset("custom");
    const old = record.previous_access.scopes;
    const allowed = record.requested_scopes.filter(item =>
      old.includes(item.scope) && !record.manager_presets.restricted.includes(item.scope)
      && prerequisites(item, record.requested_scopes)?.every(parent => old.includes(parent))
    );
    setSelected(allowed.map(item => item.scope));
  };

  const toggle = (scope) => {
    if (record.manager_presets && !record.manager_presets.sensitive.includes(scope)) setPreset("custom");
    setAutomatic(null);
    setConsent(false);
    setSelected((current) => {
      if (current.includes(scope)) {
        return removeDependentChoices(current, scope, record.requested_scopes);
      }
      const item = record.requested_scopes.find(entry => entry.scope === scope);
      const parents = prerequisites(item, record.requested_scopes);
      if (!parents) return current;
      const next = new Set([...current, ...parents, scope]);
      return record.requested_scopes.filter(entry => next.has(entry.scope)).map(entry => entry.scope);
    });
  };

  const toggleGroup = (scopes, enabled) => {
    setAutomatic(null);
    setConsent(false);
    setSelected(current => {
      const requested = record.requested_scopes;
      if (!enabled) return scopes.reduce((next, scope) => removeDependentChoices(next, scope, requested), current);
      const next = new Set(current);
      scopes.forEach(scope => {
        const item = requested.find(entry => entry.scope === scope);
        next.add(scope);
        prerequisites(item, requested).forEach(parent => next.add(parent));
      });
      return requested.filter(item => next.has(item.scope)).map(item => item.scope);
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
        ...(approved && record.manager_presets && { manager_consent: true }),
        ...(approved && automatic && { automatic }),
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
  const manager = record?.manager_presets;
  const automaticGroups = eligibleGroups(record?.automatic_options, selected);
  const activePreset = manager && accessPresets(manager).find(item => item.key === preset);
  const directChanges = [
    selected.includes("customers.write") && "Basic customer updates",
    selected.some(scope => ["website.drafts.write", "marketing.drafts.write", "finance.drafts.write"].includes(scope)) && (selected.includes("customers.write") ? "private drafts" : "Private drafts"),
  ].filter(Boolean).join(" and ");
  const readOnly = employeeAccess && selected.includes("employee.schedule.read") && !selected.includes("employee.availability.write");

  return (
    <Container maxWidth="sm" sx={{ py: 1.5, overflowWrap: "anywhere" }}>
      <Stack spacing={1}>
        <Typography variant="h5" component="h1" sx={{ fontSize: { xs: "1.25rem", sm: "1.5rem" } }}>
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
            <Stack spacing={manager ? 0.5 : 1}>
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
              {manager ? (
                <>
                  <Typography variant="subtitle2" fontWeight={700}>What should your assistant manage?</Typography>
                  <AccessPresets choices={manager} value={preset} onChange={choosePreset} disabled={submitting} />
                  <Typography variant="body2" color="text.secondary">{activePreset?.summary}</Typography>
                  {!selected.length && <Alert severity="info">Choose an available permission to connect.</Alert>}
                  {record.previous_access && <Box>
                    <Button size="small" disabled={submitting} onClick={keepPreviousAccess}>
                      Start with my current access
                    </Button>
                    {record.previous_access.missing.length > 0 && <Alert severity="warning">
                      Some current permissions are unavailable for this request. Check the list before continuing.
                    </Alert>}
                  </Box>}
                  {preset === "custom" && (
                    <ConsentChoices record={record} selected={selected} toggle={toggle} toggleGroup={toggleGroup} disabled={submitting} />
                  )}
                  {preset !== "read_only" && manager.sensitive.length > 0 && (
                    <Accordion disableGutters elevation={0} sx={{ border: 1, borderColor: "divider" }}>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 40 }}>
                        <Typography variant="body2">Sensitive permissions (optional) · {manager.sensitive.filter(scope => selected.includes(scope)).length} selected</Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        <ConsentChoices record={record} selected={selected} toggle={toggle} sensitive disabled={submitting} />
                      </AccordionDetails>
                    </Accordion>
                  )}
                  <Box component="details" sx={{ typography: "body2" }}>
                    <summary>Review access · {selected.length} of {record.requested_scopes.length} requested</summary>
                    {record.requested_scopes.filter(item => selected.includes(item.scope)).map(item =>
                      <Typography key={item.scope} variant="body2">{accessLabel(item, t)}</Typography>)}
                    {manager.restricted.length > 0 && <Typography variant="body2">
                      {manager.restricted.length} requested permissions are unavailable for this account.
                    </Typography>}
                  </Box>
                  {directChanges && (
                    <Typography variant="body2">{directChanges} can take effect immediately.</Typography>
                  )}
                </>
              ) : <AccessSummary record={record} selected={selected} />}
              {!employeeAccess && !manager && <Typography variant="body2" color="text.secondary">
                {t("settings.aiAssistants.protectedAccess", "Payment details, payroll, private profiles and permissions are optional.")}
              </Typography>}
              {!manager && <Typography variant="body2" color="text.secondary">
                {t("settings.aiAssistants.newAuthorizationExplanation", "This applies only to the new connection.")}
              </Typography>}
              {!manager && record.requested_scopes?.length > 0 && (
                <Accordion disableGutters elevation={0} TransitionProps={{ unmountOnExit: true }}
                  expanded={expanded} onChange={(_, open) => setExpanded(open)}
                  sx={{ border: 1, borderColor: "divider" }}>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    {t("settings.aiAssistants.customizeOptional", "Customize access (optional)")}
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
            {!employeeAccess && <AutomaticExecution compact={Boolean(manager)}
              groups={automaticGroups} value={automatic}
              onChange={value => { setAutomatic(value); setConsent(false); }} disabled={submitting} />}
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
              <Button variant="contained" disabled={!consent || submitting || selected.length === 0 || !automaticReady(automatic, automaticGroups)} onClick={() => decide("approve")}>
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
