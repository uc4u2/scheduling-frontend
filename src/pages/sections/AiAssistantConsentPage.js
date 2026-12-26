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
  ["team", ["employees", "schedules", "attendance", "leave", "training"]],
  ["finance", ["finance", "invoices", "payments", "payroll", "billing", "tax"]],
  ["website", ["website", "media", "domains", "products", "orders", "shipping", "marketing", "analytics"]],
  ["business", ["assistant", "company", "ownership"]],
];

const defaultReads = ["assistant.whoami", "customers.read", "employee.schedule.read"];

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
    const description = t(`settings.aiAssistants.scopeLabels.${item.scope.replaceAll(".", "_")}`, item.description);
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
      <Typography variant="subtitle2" sx={{ pt: 1 }}>{t("settings.aiAssistants.selectedAccess", "Your selected access")}</Typography>
      <Stack component="ul" sx={{ pl: 2, mt: 0 }}>
        {requested.filter(item => selected.includes(item.scope)).map(item => (
          <Typography component="li" variant="body2" key={item.scope}>{item.description}</Typography>
        ))}
      </Stack>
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
        setSelected((payload.requested_scopes || []).filter(item => defaultReads.includes(item.scope)).map(item => item.scope));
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
      const confirmWrites = scopes.includes("employee.availability.write") || scopes.includes("employees.permissions.write");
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
  const employeeWrite = record?.requested_scopes?.some(item => item.scope === "employee.availability.write");
  const requestsManagerAccess = !employeeAccess && (record?.requested_scopes || []).some(
    (item) => !["assistant.whoami", "customers.read", "customers.contact.read"].includes(item.scope)
  );

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h1">
          {t("settings.aiAssistants.consentTitle", "Approve assistant access")}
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
            <Typography variant="body1">
              {record.business?.name} · {record.business?.timezone}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("settings.aiAssistants.account", "Signed in as")} {record.account?.display_name}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              {t("settings.aiAssistants.reportedName", "Name reported by the connector (not verified)")}:{" "}
              {record.reported_client_name || t("settings.aiAssistants.unknownClient", "Unknown")}
            </Typography>
            <Alert severity={requestsManagerAccess ? "warning" : "info"} sx={{ mt: 2 }}>
              {employeeAccess ? t(employeeWrite ? "permissions.employeeAiWriteHelp" : "permissions.employeeAiHelp") : requestsManagerAccess
                ? t(
                    "settings.aiAssistants.managerConsentExplanation",
                    "This connector is requesting Manager access. Review every selected permission. Consequential actions still require a separate in-app human approval."
                  )
                : t(
                    "settings.aiAssistants.readConsentExplanation",
                    "This connector is requesting read-only access. It cannot change business data with these permissions."
                  )}
            </Alert>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {t(
                "settings.aiAssistants.newAuthorizationExplanation",
                "Your approval applies only to this new connection."
              )}
            </Typography>
            <Stack spacing={0.5} sx={{ mt: 2 }}>
              {requestsManagerAccess && (
                <Typography variant="body2" fontWeight={600}>
                  {t("settings.aiAssistants.reviewChoices", "Only the permissions you select will be granted. Review sensitive access before approving.")}
                </Typography>
              )}
              <ConsentChoices record={record} selected={selected} toggle={toggle} disabled={submitting} />
            </Stack>
            <FormControlLabel
              sx={{ mt: 1 }}
              control={
                <Checkbox
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  inputProps={{ "aria-label": t("settings.aiAssistants.consentCheck", "I approve the selected access for the signed-in account and this business.") }}
                />
              }
              label={t(
                "settings.aiAssistants.consentCheck",
                "I approve the selected access for the signed-in account and this business."
              )}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2 }}>
              <Button variant="contained" disabled={!consent || submitting || selected.length === 0} onClick={() => decide("approve")}>
                {t("settings.aiAssistants.approve", "Approve")}
              </Button>
              <Button variant="outlined" color="warning" disabled={submitting} onClick={() => decide("deny")}>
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
