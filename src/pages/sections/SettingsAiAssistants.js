import React, { useCallback, useContext, useEffect, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  FormControlLabel,
  IconButton,
  Menu,
  MenuItem,
  Radio,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import BoltOutlined from "@mui/icons-material/BoltOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CloseIcon from "@mui/icons-material/Close";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { useTranslation } from "react-i18next";
import { tenantAssistant } from "../../utils/api";
import { PendingApprovalContext } from "../../components/manager/usePendingApprovalCount";

import AccessPresets, { accessPresets } from "./AccessPresets";
import AutomaticExecution, { ActionPermissions, automaticReady } from "./AutomaticExecution";
import { dateText, titleFor, label } from "./ApprovalPresentation";

function availableGroups(automatic) {
  const blocked = new Set((automatic?.actions || [])
    .filter(action => action.mode === "disabled" || !action.can_enable).map(action => action.tool));
  return (automatic?.options || []).map(group => ({
    ...group, actions: group.actions.filter(action => !blocked.has(action.tool)),
  })).filter(group => group.actions.length);
}

const sectionSx = {
  border: 1,
  borderColor: "divider",
  borderRadius: 1,
  bgcolor: "background.paper",
  p: { xs: 2, sm: 2.5 },
};
const sectionTitleSx = { fontWeight: 700, fontSize: "1rem" };
const mutedTextSx = { fontSize: "0.875rem", lineHeight: 1.55, color: "text.secondary" };

const scopePreview = (scopes, details, limit = 4) => scopes.slice(0, limit).map((scope) => details.get(scope) || scope);

function AssistantHelpDrawer({ open, onClose }) {
  const { t } = useTranslation();
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { width: { xs: "100%", sm: 540 }, maxWidth: "100%" } }}
    >
      <Stack sx={{ height: "100%", color: "text.primary" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} sx={{ p: { xs: 2, sm: 2.5 }, borderBottom: 1, borderColor: "divider" }}>
          <Box>
            <Typography sx={{ ...sectionTitleSx, fontSize: "1.16rem" }}>How AI assistants work with Schedulaa</Typography>
            <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>
              Connect an assistant you already use. Schedulaa does not add a new chatbot or see your assistant conversations.
            </Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="Close AI assistant help">
            <CloseIcon />
          </IconButton>
        </Stack>
        <Stack spacing={2} sx={{ p: { xs: 2, sm: 2.5 }, overflowY: "auto" }}>
          <Alert severity="info">
            Your assistant only receives the access you approve. You can change access or disconnect it here at any time.
          </Alert>
          {[
            {
              title: "1. Start in your assistant",
              body: "In Grok, Muse, or another assistant that supports a Schedulaa connection, open its Connect or Connections controls and choose Schedulaa when it is available.",
            },
            {
              title: "2. Sign in and choose access",
              body: "Your assistant opens the Schedulaa consent page. Sign in, review the plain-language access request, and approve only what you want it to do.",
            },
            {
              title: "3. Ask for everyday business help",
              body: "After connection, continue chatting in that assistant. Schedulaa applies your current manager permissions and business rules to every request.",
            },
          ].map((step) => (
            <Box key={step.title} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.75, bgcolor: "background.paper" }}>
              <Typography sx={{ fontWeight: 800, color: "text.primary" }}>{step.title}</Typography>
              <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>{step.body}</Typography>
            </Box>
          ))}
          <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.75 }}>
            <Typography sx={{ fontWeight: 800 }}>{t("settings.aiAssistants.providerGuides", "Assistant setup guides")}</Typography>
            <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>{t("settings.aiAssistants.providerGuideDescription", "In an assistant that supports custom connections, add the copied link and follow its sign-in prompts. Availability depends on your assistant account and workspace settings.")}</Typography>
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} sx={{ mt: 1 }}>
              <Button component="a" href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noopener noreferrer" size="small">ChatGPT guide</Button>
              <Button component="a" href="https://docs.grok.com/grok/connectors" target="_blank" rel="noopener noreferrer" size="small">Grok guide</Button>
            </Stack>
          </Box>
          <Box sx={{ borderRadius: 2, p: 1.75, bgcolor: "action.hover", border: 1, borderColor: "divider" }}>
            <Typography sx={{ fontWeight: 800, color: "text.primary" }}>Things you can ask for</Typography>
            <Stack component="ul" spacing={0.65} sx={{ my: 1, pl: 2.25 }}>
              {[
                "Find a customer or review their details.",
                "Create or update a customer, then prepare an estimate.",
                "Check today’s bookings, staffing, or availability.",
                "Prepare a website change as a private draft for your approval.",
              ].map((example) => <Typography key={example} component="li" sx={mutedTextSx}>{example}</Typography>)}
            </Stack>
            <Typography sx={{ ...mutedTextSx, fontSize: "0.8rem" }}>
              Sending messages, charging or refunding, publishing a website, changing payment or tax settings, and other consequential changes still need your in-app approval.
            </Typography>
          </Box>
          <Box sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
            <Typography sx={{ fontWeight: 800, color: "text.primary" }}>Need the connection address?</Typography>
            <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>
              Copy the connection link on this page, then add it in your assistant. You choose permissions when you authorize the connection.
            </Typography>
          </Box>
        </Stack>
      </Stack>
    </Drawer>
  );
}

function ConnectionAccess({ connection, onUpdate }) {
  const { access } = connection;
  const matchingPreset = {
    "Daily Operations": "Help with daily operations",
    "Full Manager Access": "Manage my entire business",
    "Custom access": "Customize permissions (Advanced)",
  }[access.matching_preset] || access.matching_preset;
  const connected = access.areas.filter(area => area.connected);
  const missing = access.areas.filter(area => !area.connected);
  return (
    <Stack spacing={0.5} sx={{ mt: 1 }}>
      <Typography variant="body2">{matchingPreset}</Typography>
      <Typography variant="body2">Access to {connected.length} of {access.areas.length} business areas</Typography>
      <Typography variant="body2">{connected.map(area => area.name).join(" · ")}</Typography>
      {missing.length > 0 && <Typography variant="body2" color="text.secondary">
        Restricted areas · {missing.map(area => area.name).join(" · ")}
      </Typography>}
      <Box component="details" sx={{ typography: "body2" }}>
        <summary>Manage Permissions</summary>
        {access.areas.map(area => <Box key={area.name} sx={{ mt: 1 }}>
          <Typography variant="body2" fontWeight={600}>{area.name}</Typography>
          {access.capabilities.filter(item => item.area === area.name).map(item => (
            <Stack key={item.key} direction="row" flexWrap="wrap" alignItems="center" spacing={0.5} useFlexGap>
              <Typography variant="body2">{item.name}</Typography>
              {item.additional_access && onUpdate
                ? <Button size="small" onClick={() => onUpdate(item)}>Update Access</Button>
                : <Typography variant="body2" color="text.secondary">{{
                  automatic: "Automatic within limits", approval_required: "Approval required",
                  available: "Available", disabled: "Disabled", role_restricted: "Role restricted",
                  subscription_restricted: "Subscription required", consent_required: "Permission required",
                  renewal_required: "Reconnect to request access",
                }[item.status]}</Typography>}
            </Stack>
          ))}
        </Box>)}
      </Box>
    </Stack>
  );
}

function UpdateAccess({ connection, focus, choices, onChange, value, scopeDetails }) {
  const profile = accessPresets(choices).find(item => item.key === value);
  const missing = profile?.scopes.filter(scope => !connection.scopes?.includes(scope)) || [];
  return (
    <Stack spacing={1.5}>
      {connection.id && <Typography variant="body2" fontWeight={600}>
        {connection.reported_client_name} · {connection.account_display_name}
      </Typography>}
      {focus && <Alert severity="info">
        {focus.name} requires additional access. Select these permissions on the new consent screen.
        {focus.additional_access.map(item => <Typography key={item} variant="body2">• {item}</Typography>)}
      </Alert>}
      <Typography variant="subtitle2">What should your assistant manage?</Typography>
      <AccessPresets choices={choices} value={value} onChange={onChange} />
      <Typography variant="body2" color="text.secondary">{profile?.summary}</Typography>
      {missing.length > 0 && <Box component="details" sx={{ typography: "body2" }}>
        <summary>Additional access in this preset</summary>
        {missing.map(scope => <Typography key={scope} variant="body2">{scopeDetails.get(scope)}</Typography>)}
      </Box>}
      <Typography variant="body2">
        Reconnect Schedulaa in your assistant. On the new consent screen, choose {profile?.name || "Customize permissions (Advanced)"}.
        {connection.id && " To keep your current permissions, start with your current access if offered, then add only what you need."}
        {" "}Check the list before approving. The assistant must request each permission first. Choose automatic tasks separately for this connection.
      </Typography>
      <Alert severity="info">
        This page cannot change a connection. After approval, refresh tools in your assistant if supported.
        If the list stays the same, check which connection it uses and reconnect.
      </Alert>
    </Stack>
  );
}

export default function SettingsAiAssistants({ employeeOnly = false }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const approvalCount = useContext(PendingApprovalContext) ?? status?.pending_approval_count;
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [accessConnection, setAccessConnection] = useState(null);
  const [focus, setFocus] = useState(null);
  const [linkOpened, setLinkOpened] = useState(false);
  const [policyConnection, setPolicyConnection] = useState(null);
  const [disconnectMenu, setDisconnectMenu] = useState(null);
  const [automatic, setAutomatic] = useState(null);
  const [panel, setPanel] = useState("Connected Assistants");
  const [setupOpen, setSetupOpen] = useState(false);
  const [managedId, setManagedId] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [desiredProfileKey, setDesiredProfileKey] = useState("manager");

  const copyText = async (value, successText) => {
    if (!value || !navigator.clipboard?.writeText) {
      setShowLink(true);
      setMessage({ severity: "info", text: t("settings.aiAssistants.copyUnavailable", "Copy is unavailable. Select the link below.") });
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setMessage({ severity: "success", text: successText });
    } catch (_error) {
      setShowLink(true);
      setMessage({ severity: "info", text: t("settings.aiAssistants.copyUnavailable", "Copy is unavailable. Select the link below.") });
    }
  };

  const copyConnectorUrl = (url) => copyText(url, t("settings.aiAssistants.connectorCopied", "Connection link copied."));

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const payload = await tenantAssistant.status();
      if (!payload || payload.enabled !== true || (employeeOnly && payload.profile !== "employee")) {
        setUnavailable(true);
        setStatus(null);
        setActivity([]);
        return;
      }
      setUnavailable(false);
      setStatus(payload);
      setShowLink(false);
      if (payload.profile !== "employee" && payload.eligible === true && !payload.configuration_error) {
        const history = await tenantAssistant.activity().catch(() => null);
        setActivity(history?.items ?? null);
      } else {
        setActivity(null);
      }
    } catch (error) {
      const code = error?.response?.status;
      setUnavailable(true);
      setStatus(null);
      setActivity([]);
      if (code !== 404 && code !== 501) {
        setMessage({
          severity: "error",
          text: t("settings.aiAssistants.loadError", "AI assistant settings could not be loaded. No connection was changed."),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [employeeOnly, t]);

  useEffect(() => {
    load();
    // The translation function is only used for messages. Reloading when its
    // identity changes would leave the panel spinning.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const editPolicy = (connection) => {
    const { enabled, tools } = connection.automatic;
    const groups = availableGroups(connection.automatic);
    const eligible = new Set(groups.flatMap(group => group.actions.map(action => action.tool)));
    setPolicyConnection({ ...connection, automatic: { ...connection.automatic, options: groups } });
    setAutomatic(enabled ? {
      enabled: true,
      tools: tools.filter(tool => eligible.has(tool)),
      acknowledged: false,
    } : null);
  };

  const setPolicy = async (connection, value, actionChange) => {
    setBusyId(connection.id);
    setMessage(null);
    try {
      const updated = await tenantAssistant.executionPolicy(connection.id,
        actionChange ? { ...actionChange, version: connection.automatic.version }
          : value ? { ...value, version: connection.automatic.version } : { enabled: false });
      setStatus(current => ({ ...current, connections: current.connections.map(row => row.id === updated.id ? updated : row) }));
      setPolicyConnection(null);
      setAutomatic(null);
      setMessage({ severity: "success", text: actionChange ? "Action permissions updated." : value ? "Automatic execution enabled" : "Automatic execution disabled." });
    } catch (error) {
      setPolicyConnection(null);
      setAutomatic(null);
      setMessage({ severity: "error", text: "Could not confirm the change. Refresh the connection before trying again." });
    } finally {
      setBusyId("");
    }
  };

  const disconnect = async (connectionId) => {
    setBusyId(connectionId);
    setMessage(null);
    try {
      await tenantAssistant.disconnect(connectionId);
      setManagedId(null);
      await load();
      setMessage({
        severity: "success",
        text: t(
          "settings.aiAssistants.disconnected",
          "Disconnected. This connection stays off until someone approves a new one."
        ),
      });
    } catch (error) {
      setMessage({
        severity: "error",
        text: error?.response?.data?.error || t("settings.aiAssistants.disconnectError", "Unable to disconnect."),
      });
    } finally {
      setBusyId("");
    }
  };

  const openAccess = (connection = {}, item = null) => {
    setFocus(item);
    setDesiredProfileKey(status?.manager_presets ? item ? "custom" : "daily" : "manager");
    setAccessConnection(connection);
  };

  useEffect(() => {
    if (linkOpened || !status?.eligible || !status.manager_presets || employeeOnly) return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("connection");
    if (!id) return;
    setLinkOpened(true);
    const connection = status.connections.find(row => row.id === id && row.owned_by_self && row.access);
    if (!connection) {
      setMessage({ severity: "info", text: "Select your current connection to update access." });
      return;
    }
    const item = connection.access.capabilities.find(row => row.key === params.get("access") && row.additional_access);
    setFocus(item || null);
    setDesiredProfileKey("custom");
    setAccessConnection(connection);
  }, [linkOpened, status, employeeOnly]);

  const protocolTest = async (connectionId) => {
    setBusyId(connectionId);
    setMessage(null);
    try {
      const result = await tenantAssistant.protocolTest(connectionId);
      setMessage({
        severity: "info",
        text: result?.provider_verified
          ? t("settings.aiAssistants.providerVerified", "Provider verified.")
          : t(
              "settings.aiAssistants.localCheck",
              "Local protocol check passed. This does not verify Grok, Muse, or any other provider."
            ),
      });
      await load();
    } catch (error) {
      setMessage({
        severity: "error",
        text: error?.response?.data?.error || t("settings.aiAssistants.localCheckError", "Local protocol check failed."),
      });
    } finally {
      setBusyId("");
    }
  };

  if (loading) {
    return (
      <Stack direction="row" spacing={1} alignItems="center" aria-busy="true">
        <CircularProgress size={18} />
        <Typography variant="body2">
          {t("settings.aiAssistants.loading", "Checking whether AI assistant connections are available.")}
        </Typography>
      </Stack>
    );
  }

  if (unavailable || !status) {
    return (
      <Stack spacing={1}>
        {message && <Alert severity={message.severity}>{message.text}</Alert>}
        <Alert severity="info">
          {t(
            "settings.aiAssistants.unavailable",
            "AI assistant connections are not available for this account right now."
          )}
        </Alert>
      </Stack>
    );
  }

  const employee = status.profile === "employee";
  const scope = status.scopes_offered?.[0]?.scope;
  const canConnect = status.eligible === true && !status.configuration_error && Boolean(status.mcp_url) &&
    (employee ? Boolean(scope) : Boolean(status.permissions));
  const setup = canConnect && (
    <Box sx={employee ? sectionSx : { overflowWrap: "anywhere" }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between" alignItems={{ md: "center" }}>
        <Box sx={{ overflowWrap: "anywhere" }}>
          <Typography variant="h6" fontWeight={700} component="h2">
            {status.business?.name || t("settings.aiAssistants.connectTitle", "Connect your assistant")}
          </Typography>
          <Typography sx={mutedTextSx}>
            {t("settings.aiAssistants.account", "Signed in as")} {status.account?.display_name}
          </Typography>
          {!employee && (
            <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>
              {t("settings.aiAssistants.planStatus", "Subscription")}
              {" · "}
              {status.subscription_status === "trialing" ? t("settings.aiAssistants.trial", "Trial")
                : status.subscription_status === "grace" ? t("settings.aiAssistants.grace", "Grace period")
                : status.subscription_status === "active" ? t("settings.aiAssistants.active", "Active")
                : t("settings.aiAssistants.included", "Included")}
            </Typography>
          )}
        </Box>
        <Button variant="contained" sx={{ minHeight: 44, flexShrink: 0 }} onClick={() => copyConnectorUrl(status.mcp_url)}>
          {t("settings.aiAssistants.copyLink", "Copy connection link")}
        </Button>
      </Stack>
      {showLink && <Box component="code" sx={{ display: "block", mt: 1, overflowWrap: "anywhere", userSelect: "all" }}>{status.mcp_url}</Box>}
      {employee && (
        <Typography sx={{ ...mutedTextSx, mt: 2 }}>
          {t(status.scopes_offered?.some(item => item.scope === "employee.availability.write")
            ? "permissions.employeeAiWriteHelp" : "permissions.employeeAiHelp")}
        </Typography>
      )}
      <Stack component="ol" spacing={0.75} sx={{ mt: 2, mb: 0, pl: 2.5 }}>
        <Typography component="li" variant="body2">{t("settings.aiAssistants.stepLink", "Paste the connection link into Grok or another compatible assistant.")}</Typography>
        <Typography component="li" variant="body2">{t("settings.aiAssistants.stepConsent", "Sign in to Schedulaa and approve the access you want to share.")}</Typography>
        <Typography component="li" variant="body2">{t("settings.aiAssistants.stepAsk", "Return to your assistant and ask a question.")}</Typography>
      </Stack>
      {!employee && (
        <Button size="small" sx={{ mt: 1 }} startIcon={<HelpOutlineIcon />} onClick={() => setHelpOpen(true)}>
          {t("settings.aiAssistants.setupHelp", "Setup instructions")}
        </Button>
      )}
    </Box>
  );
  const connectionDetails = canConnect && (
    <Box sx={{ overflowWrap: "anywhere" }}>
      <Typography variant="body2" fontWeight={600}>{t("settings.aiAssistants.connectionLink", "Connection link")}</Typography>
      <Box component="code" sx={{ display: "block", mt: 0.5, userSelect: "all" }}>{status.mcp_url}</Box>
      {employee && (
        <>
          <Box component="code" sx={{ display: "block", mt: 1, userSelect: "all" }}>{scope}</Box>
          <Button size="small" onClick={() => copyText(scope, t("settings.aiAssistants.scopeCopied"))}>
            {t("settings.aiAssistants.copyScope")}
          </Button>
        </>
      )}
    </Box>
  );

  const approvalEmail = canConnect && typeof status.approval_notifications === "boolean" && (
    <FormControlLabel label="Email me when my assistant prepares a request for approval"
      control={<Switch checked={status.approval_notifications} disabled={Boolean(busyId)}
        onChange={async event => {
          const approval = event.target.checked;
          setBusyId("approval-email");
          try {
            const result = await tenantAssistant.approvalNotifications(approval);
            setStatus(current => ({ ...current, approval_notifications: result.approval }));
          } catch {
            setMessage({ severity: "error", text: "Could not save your approval email preference." });
          } finally {
            setBusyId("");
          }
        }}/>}/>
  );

  if (employee) {
    const connections = (status.connections || []).filter(item => item.owned_by_self && item.status === "active");
    const canRequestWrites = status.scopes_offered?.some(item => item.scope === "employee.availability.write");
    const pending = Number(status.pending_approval_count) > 0;
    const canReview = status.can_review_ai_approvals ?? connections.some(
      item => item.state !== "expired" && item.scopes?.includes("employee.availability.write")
    );
    const personalActions = {
      employee_availability_open: "can_create_availability",
      employee_availability_edit: "can_edit_availability",
      employee_availability_close: "can_close_slots",
    };
    return (
      <Stack spacing={2} sx={{ maxWidth: 900, mx: "auto", minWidth: 0 }}>
        <Typography variant="h5" component="h1" fontWeight={700}>{t("permissions.employeeAi")}</Typography>
        {message && <Alert severity={message.severity}>{message.text}</Alert>}
        {approvalEmail}
        {canConnect ? setup : <Alert severity="info">{t("settings.aiAssistants.employeeUnavailable")}</Alert>}
        {canConnect && canReview && (
          <Button component="a" href="/employee/ai-assistant-approvals" variant={pending ? "contained" : "outlined"}>
            {t("settings.aiAssistants.employeeReview")} {pending && `(${status.pending_approval_count})`}
          </Button>
        )}
        <Box sx={sectionSx}>
          <Typography component="h2" sx={sectionTitleSx}>{t("settings.aiAssistants.connected", "Connected assistants")}</Typography>
          {!connections.length && <Typography sx={{ ...mutedTextSx, mt: 1 }}>{t("settings.aiAssistants.noConnections")}</Typography>}
          {connections.map(connection => {
            const actions = (connection.usable_tools || []).filter(name => personalActions[name]);
            const hasWriteScope = connection.scopes?.includes("employee.availability.write");
            return (
              <Stack key={connection.id} direction={{ xs: "column", sm: "row" }} spacing={1}
                alignItems={{ sm: "center" }} justifyContent="space-between" sx={{ mt: 1.5 }}>
                <Box sx={{ overflowWrap: "anywhere" }}>
                  <Typography>{connection.reported_client_name || t("settings.aiAssistants.unknownClient", "Unknown")}</Typography>
                  <Typography sx={mutedTextSx}>
                    {!canConnect ? t("settings.aiAssistants.paused", "Paused")
                      : connection.state === "expired" ? t("settings.aiAssistants.expired", "Expired")
                      : t("settings.aiAssistants.authorized", "Authorized")}
                  </Typography>
                  {canConnect && connection.state !== "expired" && (
                    <Typography variant="body2">
                      {t(!hasWriteScope ? "settings.aiAssistants.employeeReadOnly"
                        : actions.length ? "settings.aiAssistants.employeeWrites" : "settings.aiAssistants.employeeWritesUnavailable")}
                      {hasWriteScope && actions.length > 0 && (
                        <Typography component="span" variant="body2" display="block" color="text.secondary">
                          {actions.map(name => t(`permissions.${personalActions[name]}`)).join(" · ")}
                        </Typography>
                      )}
                    </Typography>
                  )}
                </Box>
                <Button color="warning" variant="outlined" disabled={!!busyId} onClick={() => disconnect(connection.id)}>
                  {t("settings.aiAssistants.disconnect", "Disconnect")}
                </Button>
              </Stack>
            );
          })}
        </Box>
        {canConnect && (
          <>
            {canRequestWrites && connections.some(item => !item.scopes?.includes("employee.availability.write")) && (
              <Typography variant="body2">{t("settings.aiAssistants.employeeNewConsent")}</Typography>
            )}
            <Typography variant="body2">{t("settings.aiAssistants.employeeExample", "Try asking: What shifts do I have this week?")}</Typography>
            <Accordion disableGutters elevation={0} TransitionProps={{ unmountOnExit: true }} sx={{ border: 1, borderColor: "divider" }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography>{t("settings.aiAssistants.advancedSettings", "Advanced settings")}</Typography>
              </AccordionSummary>
              <AccordionDetails>
                {connectionDetails}
                {connections.length > 0 && <Typography sx={mutedTextSx}>{t("settings.aiAssistants.employeeConnectorName")}</Typography>}
              </AccordionDetails>
            </Accordion>
          </>
        )}
      </Stack>
    );
  }

  const eligible = status.eligible === true && Boolean(status.permissions);
  const subscriptionRequired = status.eligibility_reason === "subscription_required";
  const canManageConnections = eligible || status.can_manage_connections === true;
  const configurationError = status.configuration_error;
  const profiles = status.manager_presets ? accessPresets(status.manager_presets) : status.access_profiles || [];
  const desiredProfile = profiles.find((profile) => profile.key === desiredProfileKey) || profiles[0];
  const scopeDetails = new Map((status.scopes_offered || []).map((item) => [item.scope, item.description]));
  const grantedScopes = new Set(accessConnection?.scopes || []);
  const desiredScopes = desiredProfile?.scopes || [];
  const usableDesiredScopes = desiredScopes.filter((scope) => grantedScopes.has(scope));
  const missingDesiredScopes = desiredScopes.filter((scope) => !grantedScopes.has(scope));
  const activeConnections = (status.connections || []).filter((connection) => connection.state !== "disconnected");
  const previousConnections = (status.connections || []).filter((connection) => connection.state === "disconnected");
  const managed = activeConnections.find(connection => connection.id === managedId);
  const connected = activeConnections.filter(connection => eligible && ["verified", "authorized"].includes(connection.state));
  const autoCount = connected.filter(connection => connection.automatic?.enabled ||
    connection.automatic?.actions?.some(action => action.mode === "always")).length;
  const pending = Number.isSafeInteger(approvalCount) && approvalCount >= 0 ? approvalCount : null;
  const sections = [
    ["Connected Assistants", SmartToyOutlined, connected.length, "Connections"],
    ["Approvals", FactCheckOutlined, pending, "Pending approvals"],
    ["Activity History", HistoryOutlined, activity?.length, "Recent events"],
    ["Settings", SettingsOutlined],
  ];
  const summaries = [sections[0], sections[1], ["Connected Assistants", BoltOutlined, autoCount, "Automatic execution"], sections[2]];
  const disconnectAllowed = connection => connection.owned_by_self || status.permissions?.is_owner;
  const assistantName = connection => connection.reported_client_name || t("settings.aiAssistants.unknownClient", "Unknown");
  const connectionDate = connection => {
    const created = dateText(connection.created_at);
    const ambiguous = activeConnections.some(other => other.id !== connection.id &&
      assistantName(other) === assistantName(connection) && dateText(other.created_at) === created);
    const reference = ambiguous ? "Ref. " + connection.id.slice(-6) : "";
    return [created && "Connected " + created, reference].filter(Boolean).join(" · ");
  };
  const statusChip = connection => (
    <Chip size="small" variant="outlined"
      sx={{ mt: .5, maxWidth: "100%", height: "auto",
        color: !eligible || connection.state === "expired" ? "#92400e" : connection.verified ? "#166534" : "#1e40af",
        bgcolor: !eligible || connection.state === "expired" ? "#fffbeb" : connection.verified ? "#f0fdf4" : "#eff6ff",
        "& .MuiChip-label": { whiteSpace: "normal", py: .25 } }}
      label={connection.state === "expired" ? "Expired" : !eligible ? "Paused"
        : connection.verified ? "Verified" : "Authorized, not yet verified"} />
  );
  const executionLabel = connection => {
    if (!eligible || connection.state === "expired") return "Paused";
    const policy = connection.automatic;
    if (!policy) return "—";
    if (policy.enabled) return "Automatic";
    const allowed = policy.actions?.filter(action => action.mode === "always").length;
    return allowed ? allowed + " always allowed" : "Review first";
  };
  const renderNavigation = ([name, Icon, count, title], summary = false) => {
    const approvals = name === "Approvals";
    const selected = !summary && panel === name;
    const link = approvals ? { component: "a", href: "/manager/ai-assistant-approvals" } : { onClick: () => setPanel(name) };
    return (
      <Button key={summary ? title : name} {...link} aria-current={selected ? "page" : undefined}
        sx={{
          minWidth: 0, minHeight: 44, gap: 1, color: selected ? "primary.main" : "text.primary",
          textTransform: "none", justifyContent: "flex-start", textAlign: "left",
          ...(summary ? { ...sectionSx, p: { xs: 1.25, sm: 2 }, alignItems: "center", gap: 1.5 }
            : { px: 1.5, bgcolor: selected ? "action.selected" : "transparent" }),
        }}>
        <Box sx={{ display: "flex", color: approvals && pending > 0 ? "warning.main" : "primary.main",
          ...(summary && { bgcolor: "action.hover", borderRadius: 1, p: 1, display: { xs: "none", md: "flex" } }) }}>
          <Icon fontSize="small" />
        </Box>
        {summary ? <Box>
          <Typography sx={{ ...mutedTextSx, fontSize: ".8rem", lineHeight: 1.3 }}>{title}</Typography>
          <Typography sx={{ fontSize: "1.5rem", fontWeight: 700, lineHeight: 1.3, mt: .5 }}>{count ?? "—"}</Typography>
        </Box> : <Typography variant="body2" fontWeight={selected ? 700 : 500}>{name}</Typography>}
        {!summary && approvals && pending > 0 && <Chip size="small" label={pending > 99 ? "99+" : pending}
          sx={{ color: "#9a3412", bgcolor: "#ffedd5", fontWeight: 800 }} />}
      </Button>
    );
  };

  return (
    <Stack spacing={2} sx={{ maxWidth: 1200, mx: "auto", pb: 2, minWidth: 0, overflowWrap: "anywhere" }}>
      <AssistantHelpDrawer
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
      />
      <Dialog open={Boolean(accessConnection)} onClose={() => setAccessConnection(null)} maxWidth="md" fullWidth>
        <DialogTitle>{status.manager_presets && accessConnection?.id ? "Update Access" : accessConnection?.id ? t("settings.aiAssistants.manageAccess", "Manage access") : "Connect an assistant"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {status.manager_presets && accessConnection ? <UpdateAccess
              connection={accessConnection} focus={focus} choices={status.manager_presets}
              onChange={setDesiredProfileKey} value={desiredProfileKey} scopeDetails={scopeDetails} />
              : <>
            <Typography variant="body2" color="text.secondary">
              {t(
                "settings.aiAssistants.manageAccessExplanation",
                "Choose the access to request. Schedulaa never changes an existing connection here: reconnect from your assistant, then approve the new request."
              )}
            </Typography>
            <Stack spacing={1.25}>
              {profiles.map((profile) => (
                <Box
                  key={profile.key}
                  sx={{ border: 1, borderColor: desiredProfileKey === profile.key ? "primary.main" : "divider", borderRadius: 2, p: 1.25, bgcolor: desiredProfileKey === profile.key ? "action.selected" : "background.paper" }}
                >
                  <FormControlLabel
                    control={<Radio checked={desiredProfileKey === profile.key} onChange={() => setDesiredProfileKey(profile.key)} />}
                    label={<Typography variant="body2" sx={{ fontWeight: 700 }}>{profile.name}</Typography>}
                  />
                  <Typography variant="body2" color="text.secondary" sx={{ ml: 4 }}>{profile.summary}</Typography>
                </Box>
              ))}
            </Stack>
            <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.5 }}>
              <Typography variant="subtitle2">{t("settings.aiAssistants.desiredPermissions", "Desired permissions")}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {desiredProfile?.name || t("settings.aiAssistants.noPermissions", "None")}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {desiredScopes.length} permission{desiredScopes.length === 1 ? "" : "s"} requested. Sensitive actions still require a separate in-app approval.
              </Typography>
              <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mt: 1 }}>
                {scopePreview(desiredScopes, scopeDetails).map((label) => <Chip key={label} size="small" label={label} />)}
                {desiredScopes.length > 4 && <Chip size="small" variant="outlined" label={`+${desiredScopes.length - 4} more`} />}
              </Stack>
            </Box>
            <Box>
              <Typography variant="subtitle2">{t("settings.aiAssistants.usableNow", "Usable now")}</Typography>
              <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mt: 0.75 }}>
                {usableDesiredScopes.length ? scopePreview(usableDesiredScopes, scopeDetails).map((label) => (
                  <Chip key={label} size="small" color="success" label={label} />
                )) : <Typography variant="body2" color="text.secondary">{t("settings.aiAssistants.noneUsable", "None of the selected permissions is on this connection yet.")}</Typography>}
                {usableDesiredScopes.length > 4 && <Chip size="small" color="success" variant="outlined" label={`+${usableDesiredScopes.length - 4} more`} />}
              </Stack>
              {missingDesiredScopes.length > 0 && <>
                <Typography variant="subtitle2" sx={{ mt: 1.25 }}>{t("settings.aiAssistants.stillMissing", "Still missing")}</Typography>
                <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mt: 0.75 }}>
                  {scopePreview(missingDesiredScopes, scopeDetails).map((label) => (
                    <Chip key={label} size="small" color="warning" label={label} />
                  ))}
                  {missingDesiredScopes.length > 4 && <Chip size="small" color="warning" variant="outlined" label={`+${missingDesiredScopes.length - 4} more`} />}
                </Stack>
              </>}
            </Box>
            <Alert severity={missingDesiredScopes.length ? "warning" : "success"}>
              {missingDesiredScopes.length
                ? t("settings.aiAssistants.accessMissing", "This connection does not yet have all desired permissions. Reauthorize it in your assistant, then refresh this page.")
                : t("settings.aiAssistants.accessReady", "This connection already has the selected permissions.")}
            </Alert>
            <Typography variant="body2" color="text.secondary">
              {t(
                "settings.aiAssistants.usableActionCount",
                `${(accessConnection?.usable_tools || []).length} assistant action${(accessConnection?.usable_tools || []).length === 1 ? " is" : "s are"} currently usable with this connection.`
              )}
            </Typography>
            <Box sx={{ borderRadius: 2, p: 1.5, bgcolor: "action.hover", border: 1, borderColor: "divider" }}>
              <Typography sx={{ ...sectionTitleSx, fontSize: ".92rem" }}>Finish in your assistant</Typography>
              <Typography sx={{ ...mutedTextSx, mt: .5 }}>Muse: open the existing Schedulaa Connect card again. Grok: use the same connector’s reconnect action. Each opens the Schedulaa consent page for this new request.</Typography>
              {status.mcp_url && <Button size="small" variant="outlined" sx={{ mt: 1 }} onClick={() => copyConnectorUrl(status.mcp_url)}>Copy connector URL</Button>}
            </Box>
            <Accordion disableGutters elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, "&:before": { display: "none" } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="body2">Exact technical scope request</Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ pt: 0 }}>
                <Stack spacing={1}>
                  <Box component="code" sx={{ display: "block", p: 1, borderRadius: 1, bgcolor: "action.hover", fontSize: "0.76rem", wordBreak: "break-word" }}>{desiredScopes.join(" ")}</Box>
                  <Button size="small" variant="outlined" onClick={() => copyText(desiredScopes.join(" "), "Requested scope string copied.")} sx={{ alignSelf: "flex-start" }}>Copy scope request</Button>
                </Stack>
              </AccordionDetails>
            </Accordion>
              </>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={load}>{t("common.refresh", "Refresh")}</Button>
          <Button onClick={() => setAccessConnection(null)}>
            {t("common.close", "Close")}
          </Button>
        </DialogActions>
      </Dialog>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} justifyContent="space-between">
        <Box>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
            {t("settings.aiAssistants.title", "AI Assistant")}
          </Typography>
          <Typography sx={{ ...mutedTextSx, mt: .5 }}>Manage your connected assistants, permissions and automated actions.</Typography>
        </Box>
        {canConnect && <Button variant="contained" startIcon={<AddIcon />} sx={{ minHeight: 44, flexShrink: 0 }}
          onClick={() => setSetupOpen(true)}>Connect Assistant</Button>}
      </Stack>
      {message && !setupOpen && !managed && <Alert severity={message.severity}>{message.text}</Alert>}
      {canConnect && <Dialog open={setupOpen} onClose={() => setSetupOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Connect Assistant</DialogTitle>
        <DialogContent>
          {message && <Alert severity={message.severity} sx={{ mb: 2 }}>{message.text}</Alert>}
          {setup}
        </DialogContent>
        <DialogActions>
          <Button onClick={load}>Refresh connections</Button>
          <Button onClick={() => setSetupOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>}
      {subscriptionRequired && (
        <Box sx={sectionSx}>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>{t("settings.aiAssistants.unlock", "Unlock AI Assistant")}</Typography>
          <Typography sx={{ ...mutedTextSx, mt: 1 }}>{t("settings.aiAssistants.unlockDescription", "Connect your AI assistant and manage your website, products, services and team using everyday language.")}</Typography>
          <Typography sx={{ ...mutedTextSx, mt: 1 }}>{t("settings.aiAssistants.includedPlans", "Included with Starter and higher plans.")}</Typography>
          <Typography sx={{ ...mutedTextSx, mt: 1 }}>{t("settings.aiAssistants.lockedExamples", "For example: add a service to your website, or prepare a shift for your team.")}</Typography>
          <Button component="a" href="/manager/settings?tab=billing" variant="contained" sx={{ mt: 2 }}>{t("settings.aiAssistants.upgrade", "Upgrade to Starter")}</Button>
          {activeConnections.length > 0 && <Typography sx={{ ...mutedTextSx, mt: 1.5 }}>{t("settings.aiAssistants.pausedConnections", "Existing connections are paused until access is restored. You can still disconnect them below.")}</Typography>}
        </Box>
      )}
      {!eligible && !subscriptionRequired && (
        <Alert severity="warning">
          {t(
            "settings.aiAssistants.ineligible",
            "This account cannot use AI Assistant right now. Check your account access or contact support."
          )}
        </Alert>
      )}
      {configurationError && (
        <Alert severity="warning">
          {t(
            "settings.aiAssistants.configurationError",
            "AI assistant connections are not configured on this Schedulaa deployment yet. No connection can be created."
          )}
        </Alert>
      )}
      {Number.isSafeInteger(approvalCount) && approvalCount > 0 && (
        <Alert severity="warning" role="status" action={
          <Button component="a" href="/manager/ai-assistant-approvals" color="inherit" size="small">
            Review requests
          </Button>
        } sx={{ flexWrap: "wrap", "& .MuiAlert-action": { alignItems: "center" } }}>
          {approvalCount === 1 ? "1 request needs your approval" : approvalCount + " requests need your approval"}
        </Alert>
      )}
      {canManageConnections && <>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" }, gap: 1.5 }}>
          {summaries.map(item => renderNavigation(item, true))}
        </Box>
        <Box component="nav" aria-label="AI Assistant" sx={{ display: "flex", flexWrap: "wrap", gap: .5,
          "& > .MuiButton-root": { flex: { xs: "1 1 45%", md: "0 1 auto" } } }}>
          {sections.map(item => renderNavigation(item))}
        </Box>
        {panel === "Connected Assistants" && <Stack spacing={1.5}>
          <Box sx={{ ...sectionSx, p: 0, containerType: "inline-size" }}>
            {activeConnections.length === 0 && <Stack spacing={1} alignItems="center" sx={{ p: 4, textAlign: "center" }}>
              <SmartToyOutlined color="primary" sx={{ fontSize: 36 }} />
              <Typography component="h2" sx={sectionTitleSx}>No assistants connected</Typography>
              {canConnect && <Typography sx={mutedTextSx}>Use Connect Assistant to get a connection link and choose access in your assistant.</Typography>}
            </Stack>}
            {activeConnections.map(connection => {
              const name = assistantName(connection);
              const duplicate = activeConnections.some(other => other.id !== connection.id && assistantName(other) === name);
              const areas = connection.access?.areas;
              const auto = connection.automatic;
              const disabled = auto?.actions?.filter(action => action.mode === "disabled").length;
              return (
                <Box key={connection.id} sx={{
                  display: "grid", alignItems: "center", px: 2, py: 1.75, gap: 1.5,
                  gridTemplateColumns: "minmax(0, 1fr) auto",
                  "& + &": { borderTop: 1, borderColor: "divider" },
                  "@container (min-width: 540px)": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
                  "@container (min-width: 850px)": { gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto" },
                }}>
                  <Stack direction="row" alignItems="flex-start" spacing={1.25} sx={{ gridColumn: "1 / -1", "@container (min-width: 540px)": { gridColumn: "1 / 3" },
                    "@container (min-width: 850px)": { gridColumn: "auto" } }}>
                    <Avatar sx={{ bgcolor: "action.selected", color: "primary.main", width: 38, height: 38 }}>
                      {connection.reported_client_name ? name[0].toUpperCase() : <SmartToyOutlined />}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography fontWeight={650}>{name}</Typography>
                      <Typography sx={mutedTextSx}>{connection.account_display_name || status.account?.display_name}</Typography>
                      {duplicate && <Typography variant="caption" color="text.secondary" display="block">
                        {connectionDate(connection)}
                      </Typography>}
                      {statusChip(connection)}
                    </Box>
                  </Stack>
                  <Box>
                    <Typography variant="caption" color="text.secondary">Business access</Typography>
                    <Typography variant="body2">{areas ? areas.filter(area => area.connected).length + " of " + areas.length + " areas"
                      : connection.scopes ? connection.scopes.length + " permissions" : "—"}</Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">Execution</Typography>
                    <Typography variant="body2">{executionLabel(connection)}</Typography>
                    {disabled > 0 && <Typography variant="caption" color="text.secondary">{disabled} disabled</Typography>}
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">Last activity</Typography>
                    <Typography variant="body2">{connection.last_successful_assistant_request_at ? dateText(connection.last_successful_assistant_request_at) : "Never"}</Typography>
                  </Box>
                  <Stack direction="row" alignItems="center" justifyContent="flex-end" sx={{
                    "@container (min-width: 540px) and (width < 850px)": { gridArea: "1 / 3" },
                  }}>
                    <Button variant="outlined" sx={{ minHeight: 40 }} onClick={() => setManagedId(connection.id)}
                      aria-label={"Manage " + name + (duplicate ? " " + connectionDate(connection) : "")}>Manage</Button>
                    {disconnectAllowed(connection) && <IconButton
                      aria-label={"More actions for " + name + (duplicate ? " " + connectionDate(connection) : "")}
                      aria-haspopup="menu" aria-expanded={disconnectMenu?.id === connection.id}
                      disabled={Boolean(busyId)} onClick={event => setDisconnectMenu({ id: connection.id, anchor: event.currentTarget })}>
                      <MoreHorizIcon />
                    </IconButton>}
                  </Stack>
                </Box>
              );
            })}
          </Box>
          {previousConnections.length > 0 && <Accordion disableGutters elevation={0} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "action.hover", "&:before": { display: "none" } }}><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ ...mutedTextSx, fontWeight: 700 }}>Previous connections ({previousConnections.length})</Typography></AccordionSummary><AccordionDetails sx={{ pt: 0 }}><Stack spacing={.75}>{previousConnections.map((connection) => <Box key={connection.id} sx={{ px: 1.25, py: 1, borderRadius: 1.5, bgcolor: "background.paper" }}><Typography sx={{ fontSize: ".85rem", fontWeight: 650 }}>{[connection.account_display_name, connection.business_name].filter(Boolean).join(" · ")}</Typography><Typography sx={{ ...mutedTextSx, fontSize: ".76rem" }}>Disconnected. It cannot access this business.</Typography></Box>)}</Stack></AccordionDetails></Accordion>}
        </Stack>}
        {panel === "Settings" && <Stack spacing={2} sx={sectionSx}>
          <Typography component="h2" sx={sectionTitleSx}>Settings</Typography>
          {approvalEmail}
          {canConnect && <>
            <Typography variant="body2">{status.business?.name} · {status.account?.display_name}</Typography>
            {status.subscription_status && <Typography variant="body2">Subscription · {status.subscription_status}</Typography>}
            <Accordion disableGutters elevation={0} TransitionProps={{ unmountOnExit: true }} sx={{ border: 1, borderColor: "divider" }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>Advanced settings</AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2}>
                  {connectionDetails}
                <Typography sx={mutedTextSx}>{status.business?.timezone}</Typography>
                <Typography sx={sectionTitleSx}>{t("settings.aiAssistants.permissionOptions", "Access and permission options")}</Typography>
                {profiles.map(profile => (
                  <Box key={profile.key}>
                    <Typography variant="body2" fontWeight={600}>{profile.name}</Typography>
                    <Typography sx={mutedTextSx}>{profile.summary}</Typography>
                    {profile.requires_reauthorization && (
                      <Typography sx={mutedTextSx}>{t("settings.aiAssistants.reauthorization", "New authorization required")}</Typography>
                    )}
                  </Box>
                ))}
                <Button variant="outlined" sx={{ alignSelf: "flex-start" }} onClick={() => openAccess()}>
                  {t("settings.aiAssistants.requestAccess", "Request different access")}
                </Button>
                </Stack>
              </AccordionDetails>
            </Accordion>
          </>}
        </Stack>}
        {panel === "Activity History" && <Stack sx={sectionSx}>
          <Typography component="h2" sx={sectionTitleSx}>Activity history</Typography>
          {activity === null ? <Typography sx={mutedTextSx}>Activity history is unavailable.</Typography> : <>
          <Divider sx={{ mb: 1 }} />
          {activity.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              {t("settings.aiAssistants.noActivity", "No assistant activity yet.")}
            </Typography>
          )}
          <Stack component="ul" spacing={0.5} sx={{ pl: 2 }}>
            {activity.map((item) => (
              <Typography component="li" variant="body2" key={item.id}>
                {dateText(item.created_at)} · {item.actor_display_name || t("settings.aiAssistants.accountActor", "Account")}
                {item.connector && " · " + item.connector}
                {" · "}{item.action === "automatic_execution" ? (item.outcome === "success" ? "Automatically executed" : "Automatic execution failed")
                  : label(item.action) + " · " + label(item.outcome)}
                {item.tool_name && " · " + titleFor(item)}
                {item.operation_id && <Button component="a" href={"/manager/ai-assistant-approvals?operation=" + encodeURIComponent(item.operation_id)}>
                  View changes
                </Button>}
              </Typography>
            ))}
          </Stack>
          </>}
        </Stack>}
      </>}
      <Drawer anchor="right" open={Boolean(managed)} onClose={() => setManagedId(null)}
        PaperProps={{ role: "dialog", "aria-label": "Manage assistant", sx: { width: "min(100%, 520px)", overflowWrap: "anywhere" } }}>
        {managed && (() => {
          const connection = managed;
          return (
          <Stack key={connection.id} spacing={2} sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack direction="row" alignItems="flex-start" justifyContent="space-between">
              <Box>
                <Typography variant="h6" component="h2" fontWeight={700}>{assistantName(connection)}</Typography>
                {statusChip(connection)}
                <Typography sx={mutedTextSx}>{[connection.account_display_name, connection.business_name].filter(Boolean).join(" · ")}</Typography>
                {connection.created_at && <Typography sx={mutedTextSx}>{connectionDate(connection)}</Typography>}
                <Typography sx={mutedTextSx}>Last activity · {dateText(connection.last_successful_assistant_request_at) || "Never"}</Typography>
              </Box>
              <IconButton aria-label="Close" onClick={() => setManagedId(null)}><CloseIcon /></IconButton>
            </Stack>
            {message && <Alert severity={message.severity}>{message.text}</Alert>}
            <Divider />
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography component="h3" sx={sectionTitleSx}>Business access</Typography>
              {connection.owned_by_self && canConnect && (
                <Button size="small" onClick={() => openAccess(connection)} disabled={Boolean(busyId)}>Update Access</Button>
              )}
            </Stack>
            <Box>
                  {connection.access && <ConnectionAccess connection={connection}
                    onUpdate={canConnect ? item => openAccess(connection, item) : null} />}
                  {!connection.access && connection.connected_capabilities?.length > 0 && <Box component="details" sx={{ typography: "body2", my: 1 }}>
                    <summary>Connected business tools</summary>
                    {connection.connected_capabilities.map(group => <Typography variant="body2" key={group.name}>
                      {group.name} · {[group.read && "View", group.direct && "Direct changes", group.review && "Request approval"].filter(Boolean).join(" · ")}
                    </Typography>)}
                    {!connection.scopes?.includes("bookings.manage") && <Typography variant="body2">
                      {connection.scopes?.includes("bookings.read") ? "Appointment changes need additional permission."
                        : "Appointment lookup needs permission. Reconnect with access to view appointments."}
                    </Typography>}
                    <Typography variant="body2">Changes to granted access require a new connection.</Typography>
                  </Box>}

                  {!connection.access && !connection.connected_capabilities?.length && <Typography sx={mutedTextSx}>
                    {connection.scopes?.length ? connection.scopes.length + " granted permissions" : "No permission details available"}
                  </Typography>}
            </Box>
            <Divider />
            <Typography component="h3" sx={sectionTitleSx}>Execution preferences</Typography>
            <Typography variant="body2">{executionLabel(connection)}</Typography>
            {connection.automatic?.enabled && <Box component="details" sx={{ typography: "body2" }}>
              <summary>Automatically allowed actions</summary>
              {connection.automatic.options?.map(group => {
              const active = group.actions.filter(action => connection.automatic.tools?.includes(action.tool));
              return active.length > 0 && <Typography key={group.key} variant="body2">
                <strong>{group.label}</strong> · {active.map(action => action.description).join(" ")}
              </Typography>;
              })}
            </Box>}
            {connection.automatic?.actions?.length > 0 && <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
              {["ask", "always", "disabled"].map(mode => (
                <Chip key={mode} size="small" variant="outlined" label={
                  connection.automatic.actions.filter(action => action.mode === mode).length + " " +
                  { ask: "Ask every time", always: "Always allow", disabled: "Disabled" }[mode]
                } />
              ))}
            </Stack>}
                {connection.owned_by_self && canConnect && connection.automatic?.actions?.length > 0 &&
                  <ActionPermissions connection={connection} busy={Boolean(busyId)}
                    onSave={change => setPolicy(connection, null, change)} />}
                <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" alignItems="center"
                  sx={{ "& .MuiButton-root": { minHeight: 38, maxWidth: "100%", whiteSpace: "normal" } }}>
                  {connection.automatic?.enabled && connection.automatic.can_disable &&
                    <Button variant="outlined" size="small" disabled={Boolean(busyId)}
                      onClick={() => setPolicy(connection, null)}>Disable automatic execution</Button>}
                  {connection.owned_by_self && canConnect && availableGroups(connection.automatic).length > 0 &&
                    <Button variant="outlined" size="small" disabled={Boolean(busyId)}
                      onClick={() => editPolicy(connection)}>
                      {connection.automatic.enabled ? "Change automatic execution" : "Set up automatic execution"}
                    </Button>}

                  {disconnectAllowed(connection) && <Button color="warning" variant="outlined" size="small" disabled={Boolean(busyId)}
                    onClick={() => disconnect(connection.id)}>Disconnect</Button>}
                </Stack>
            {canConnect && <Accordion disableGutters elevation={0} TransitionProps={{ unmountOnExit: true }} sx={{ border: 1, borderColor: "divider" }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>Advanced settings</AccordionSummary>
              <AccordionDetails>
                  <Box key={connection.id} sx={{ overflowWrap: "anywhere" }}>
                    <Typography variant="caption" color="text.secondary" display="block">Connection reference · {connection.id}</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t("settings.aiAssistants.reportedName", "Name reported by the connector (not verified)")}: {connection.reported_client_name || t("settings.aiAssistants.unknownClient", "Unknown")}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t("settings.aiAssistants.lastRequest", "Last successful assistant request")}:{" "}
                    {connection.last_successful_assistant_request_at || t("settings.aiAssistants.never", "Never")}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t("settings.aiAssistants.effectivePermissions", "Granted OAuth scopes")}: {connection.scopes?.length ? connection.scopes.join(", ") : t("settings.aiAssistants.noPermissions", "None")}
                  </Typography>
                  {connection.local_protocol_checked_at && <Typography variant="caption" color="text.secondary" display="block">{t("settings.aiAssistants.localChecked", "Local protocol check recorded. This is not provider verification.")}</Typography>}
                  {eligible && connection.owned_by_self && <Button size="small" variant="text" sx={{ mt: .75 }} onClick={() => protocolTest(connection.id)} disabled={busyId === connection.id}>Run connection diagnostic</Button>}
                  </Box>
              </AccordionDetails>
            </Accordion>}
          </Stack>
          );
        })()}
      </Drawer>
      <Menu anchorEl={disconnectMenu?.anchor} open={Boolean(disconnectMenu)}
        onClose={() => setDisconnectMenu(null)}>
        <MenuItem disabled={Boolean(busyId)} sx={{ color: "warning.main" }} onClick={() => {
          const id = disconnectMenu.id;
          setDisconnectMenu(null);
          disconnect(id);
        }}>
          {t("settings.aiAssistants.disconnect", "Disconnect")}
        </MenuItem>
      </Menu>
      {policyConnection && <Dialog open fullWidth maxWidth="sm" onClose={() => !busyId && setPolicyConnection(null)}>
        <DialogTitle>{policyConnection.reported_client_name || "Connected assistant"} · Execution settings</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 1.5 }}>
            Current setting · {policyConnection.automatic.enabled ? "Automatic execution enabled" : "Review before applying"}
            <Typography variant="body2">Your current setting stays active until you save.</Typography>
          </Alert>
          <AutomaticExecution editing groups={policyConnection.automatic.options} value={automatic}
            onChange={setAutomatic} disabled={Boolean(busyId)} />
        </DialogContent>
        <DialogActions>
          <Button disabled={Boolean(busyId)} onClick={() => setPolicyConnection(null)}>Cancel</Button>
          <Button variant="contained" disabled={Boolean(busyId) ||
            (automatic ? !automaticReady(automatic, policyConnection.automatic.options) : !policyConnection.automatic.enabled)}
            onClick={() => setPolicy(policyConnection, automatic)}>
            {automatic ? "Save automatic execution" : "Save review mode"}
          </Button>
        </DialogActions>
      </Dialog>}
    </Stack>
  );
}
