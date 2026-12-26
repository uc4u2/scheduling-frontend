import React, { useCallback, useEffect, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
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
  Radio,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CloseIcon from "@mui/icons-material/Close";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { useTranslation } from "react-i18next";
import { tenantAssistant } from "../../utils/api";

const stateColor = (state) => {
  if (state === "verified") return "success";
  if (state === "authorized") return "info";
  if (state === "expired" || state === "disconnected") return "warning";
  return "default";
};

const sectionSx = {
  border: "1px solid",
  borderColor: "rgba(40, 83, 174, 0.16)",
  borderRadius: 3,
  bgcolor: "background.paper",
  boxShadow: "0 8px 24px rgba(24, 45, 90, 0.06)",
  p: { xs: 2, sm: 2.5 },
};

const uiFont = '"Inter", "Roboto", "Helvetica", Arial, sans-serif';
const sectionTitleSx = { fontFamily: uiFont, fontWeight: 750, letterSpacing: "-0.01em", fontSize: "1rem" };
const mutedTextSx = { fontFamily: uiFont, fontSize: "0.875rem", lineHeight: 1.55, color: "text.secondary" };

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
      <Stack sx={{ height: "100%", color: "#172554", fontFamily: uiFont }}>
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
              <Typography sx={{ fontFamily: uiFont, fontWeight: 800, color: "#172554" }}>{step.title}</Typography>
              <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>{step.body}</Typography>
            </Box>
          ))}
          <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.75 }}>
            <Typography sx={{ fontFamily: uiFont, fontWeight: 800 }}>{t("settings.aiAssistants.providerGuides", "Assistant setup guides")}</Typography>
            <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>{t("settings.aiAssistants.providerGuideDescription", "In an assistant that supports custom connections, add the copied link and follow its sign-in prompts. Availability depends on your assistant account and workspace settings.")}</Typography>
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} sx={{ mt: 1 }}>
              <Button component="a" href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noopener noreferrer" size="small">ChatGPT guide</Button>
              <Button component="a" href="https://docs.grok.com/grok/connectors" target="_blank" rel="noopener noreferrer" size="small">Grok guide</Button>
            </Stack>
          </Box>
          <Box sx={{ borderRadius: 2, p: 1.75, bgcolor: "#f8fbff", border: "1px solid #d7e5fb" }}>
            <Typography sx={{ fontFamily: uiFont, fontWeight: 800, color: "#172554" }}>Things you can ask for</Typography>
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
            <Typography sx={{ fontFamily: uiFont, fontWeight: 800, color: "#172554" }}>Need the connection address?</Typography>
            <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>
              Copy the connection link on this page, then add it in your assistant. You choose permissions when you authorize the connection.
            </Typography>
          </Box>
        </Stack>
      </Stack>
    </Drawer>
  );
}

export default function SettingsAiAssistants({ employeeOnly = false }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [accessConnection, setAccessConnection] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [desiredProfileKey, setDesiredProfileKey] = useState("manager");

  const copyText = async (value, successText) => {
    if (!value || !navigator.clipboard?.writeText) {
      setMessage({ severity: "info", text: t("settings.aiAssistants.copyUnavailable", "Copy is not available in this browser. Select the text below.") });
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setMessage({ severity: "success", text: successText });
    } catch (_error) {
      setMessage({ severity: "info", text: t("settings.aiAssistants.copyUnavailable", "Copy is not available in this browser. Select the text below.") });
    }
  };

  const copyConnectorUrl = (url) => copyText(url, t("settings.aiAssistants.connectorCopied", "Connector URL copied. Add or reconnect it from your assistant."));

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
      if (payload.profile !== "employee" && payload.eligible === true && !payload.configuration_error) {
        const history = await tenantAssistant.activity().catch(() => ({ items: [] }));
        setActivity(history.items || []);
      } else {
        setActivity([]);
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

  const disconnect = async (connectionId) => {
    setBusyId(connectionId);
    setMessage(null);
    try {
      await tenantAssistant.disconnect(connectionId);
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

  const openAccess = (connection = {}) => {
    setDesiredProfileKey("manager");
    setAccessConnection(connection);
  };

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

  if (status.profile === "employee") {
    const connections = (status.connections || []).filter(item => item.owned_by_self && item.status === "active");
    const scope = status.scopes_offered?.[0]?.scope;
    const canConnect = status.eligible === true && !status.configuration_error && status.mcp_url && scope;
    return (
      <Stack spacing={2}>
        <Typography variant="h5">{t("permissions.employeeAi")}</Typography>
        {message && <Alert severity={message.severity}>{message.text}</Alert>}
        {canConnect ? (
          <Box sx={sectionSx}>
            <Typography variant="subtitle1">{status.business?.name} · {status.account?.display_name}</Typography>
            <Typography sx={mutedTextSx}>{t("permissions.employeeAiHelp")}</Typography>
            <Typography sx={{ ...mutedTextSx, mt: 2 }}>{t("settings.aiAssistants.employeeSetup")}</Typography>
            <Box component="code" sx={{ display: "block", mt: 1, overflowWrap: "anywhere", userSelect: "all" }}>
              {status.mcp_url}
            </Box>
            <Button onClick={() => copyConnectorUrl(status.mcp_url)}>{t("settings.aiAssistants.copyLink")}</Button>
            <Box component="code" sx={{ display: "block", mt: 1, overflowWrap: "anywhere", userSelect: "all" }}>
              {scope}
            </Box>
            <Button onClick={() => copyText(scope, t("settings.aiAssistants.scopeCopied"))}>
              {t("settings.aiAssistants.copyScope")}
            </Button>
          </Box>
        ) : (
          <Alert severity="info">{t("settings.aiAssistants.employeeUnavailable")}</Alert>
        )}
        {connections.map(connection => (
          <Stack key={connection.id} direction={{ xs: "column", sm: "row" }} spacing={1}
            alignItems={{ sm: "center" }} justifyContent="space-between" sx={sectionSx}>
            <Box sx={{ overflowWrap: "anywhere" }}>
              <Typography variant="body2">{t("settings.aiAssistants.employeeConnectorName")}</Typography>
              <Typography>{connection.reported_client_name || t("settings.aiAssistants.unknownClient", "Unknown")}</Typography>
              <Typography variant="body2">
                {canConnect ? t("settings.aiAssistants.authorized", "Authorized") : t("settings.aiAssistants.paused")}
              </Typography>
            </Box>
            <Button color="warning" variant="outlined" disabled={!!busyId} onClick={() => disconnect(connection.id)}>
              {t("settings.aiAssistants.disconnect", "Disconnect")}
            </Button>
          </Stack>
        ))}
        {canConnect && !connections.length && <Typography>{t("settings.aiAssistants.noConnections")}</Typography>}
      </Stack>
    );
  }

  const eligible = status.eligible === true && status.permissions;
  const subscriptionRequired = status.eligibility_reason === "subscription_required";
  const canManageConnections = eligible || status.can_manage_connections === true;
  const business = status.business;
  const configurationError = status.configuration_error;
  const profiles = status.access_profiles || [];
  const desiredProfile = profiles.find((profile) => profile.key === desiredProfileKey) || profiles[0];
  const scopeDetails = new Map((status.scopes_offered || []).map((item) => [item.scope, item.description]));
  const grantedScopes = new Set(accessConnection?.scopes || []);
  const desiredScopes = desiredProfile?.scopes || [];
  const usableDesiredScopes = desiredScopes.filter((scope) => grantedScopes.has(scope));
  const missingDesiredScopes = desiredScopes.filter((scope) => !grantedScopes.has(scope));
  const activeConnections = (status.connections || []).filter((connection) => connection.state !== "disconnected");
  const previousConnections = (status.connections || []).filter((connection) => connection.state === "disconnected");



  return (
    <Stack
      spacing={2.5}
      sx={{
        fontFamily: uiFont,
        maxWidth: 1180,
        pb: 2,
        color: "#172554",
        "& .MuiTypography-root": { fontFamily: uiFont, color: "#172554" },
        "& .MuiTypography-colorTextSecondary": { color: "#52617a" },
        "& .MuiChip-root": {
          height: 24,
          borderRadius: 1.25,
          bgcolor: "#eef4ff",
          border: "1px solid #cadbff",
          color: "#19345d",
          fontFamily: uiFont,
          fontWeight: 700,
          fontSize: "0.72rem",
          "& .MuiChip-label": { color: "#19345d", px: 1 },
        },
        "& .MuiChip-colorSuccess": { bgcolor: "#e7f6ed", borderColor: "#a9ddbc", "& .MuiChip-label": { color: "#17653a" } },
        "& .MuiChip-colorWarning": { bgcolor: "#fff5df", borderColor: "#f1c86d", "& .MuiChip-label": { color: "#825600" } },
        "& .MuiChip-colorInfo": { bgcolor: "#e9f3ff", borderColor: "#a9ccfb", "& .MuiChip-label": { color: "#164f8e" } },
      }}
    >
      <AssistantHelpDrawer
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
      />
      <Dialog open={Boolean(accessConnection)} onClose={() => setAccessConnection(null)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3, "& .MuiTypography-root": { fontFamily: uiFont, color: "#172554" }, "& .MuiChip-root": { color: "#19345d", bgcolor: "#eef4ff", border: "1px solid #cadbff", fontWeight: 700, "& .MuiChip-label": { color: "#19345d" } }, "& .MuiChip-colorSuccess": { bgcolor: "#e7f6ed", "& .MuiChip-label": { color: "#17653a" } }, "& .MuiChip-colorWarning": { bgcolor: "#fff5df", "& .MuiChip-label": { color: "#825600" } } } }}>
        <DialogTitle>{accessConnection?.id ? t("settings.aiAssistants.manageAccess", "Manage access") : "Connect an assistant"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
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
            <Box sx={{ borderRadius: 2, p: 1.5, bgcolor: "#f8fbff", border: "1px solid #d7e5fb" }}>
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
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={load}>{t("common.refresh", "Refresh")}</Button>
          <Button onClick={() => setAccessConnection(null)}>
            {t("common.close", "Close")}
          </Button>
        </DialogActions>
      </Dialog>
      {message && <Alert severity={message.severity}>{message.text}</Alert>}
      <Box>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>{t("settings.aiAssistants.title", "AI Assistant")}</Typography>
        <Typography sx={{ ...mutedTextSx, mt: 0.5 }}>{t("settings.aiAssistants.headline", "Manage your business simply by asking.")}</Typography>
      </Box>
      {subscriptionRequired && (
        <Box sx={{ ...sectionSx, background: "linear-gradient(135deg, #eef4ff, #fff)" }}>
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
      {eligible && !configurationError && status.mcp_url && (
        <Box sx={{ ...sectionSx, background: "linear-gradient(135deg, #eef4ff, #fff)" }}>
          <Typography sx={{ ...sectionTitleSx, fontSize: "1.2rem" }}>{t("settings.aiAssistants.connectTitle", "Connect your assistant")}</Typography>
          <Typography sx={{ ...mutedTextSx, mt: 0.75 }}>{t("settings.aiAssistants.connectDescription", "Connect an AI assistant you already use to manage your website, products, services, customers and team. You choose the permissions to approve.")}</Typography>
          <Box component="code" sx={{ display: "block", mt: 1.5, p: 1.25, borderRadius: 1, bgcolor: "background.paper", overflowWrap: "anywhere", userSelect: "all" }}>{status.mcp_url}</Box>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
            <Button variant="contained" onClick={() => copyConnectorUrl(status.mcp_url)}>{t("settings.aiAssistants.copyLink", "Copy connection link")}</Button>
            <Button variant="outlined" startIcon={<HelpOutlineIcon />} onClick={() => setHelpOpen(true)}>{t("settings.aiAssistants.setupHelp", "Setup instructions")}</Button>
          </Stack>
          <Typography sx={{ ...mutedTextSx, mt: 1.5 }}>{t("settings.aiAssistants.exampleRequest", "Try asking: ‘Add a new service to my website.’")}</Typography>
        </Box>
      )}
      {eligible && Number(status.pending_approval_count) > 0 && <Button component="a" href="/manager/ai-assistant-approvals" variant="contained" size="small" sx={{ alignSelf: "flex-start" }}>{`Review ${status.pending_approval_count} action${Number(status.pending_approval_count) === 1 ? "" : "s"} waiting for you`}</Button>}
      {eligible && !configurationError && business && (
        <Box sx={{ ...sectionSx, overflow: "hidden", position: "relative", background: "linear-gradient(135deg, rgba(29,78,216,.11), rgba(124,58,237,.06) 58%, rgba(255,255,255,.96))" }}>
          <Box sx={{ position: "absolute", width: 190, height: 190, borderRadius: "50%", right: -72, top: -92, bgcolor: "rgba(37,99,235,.08)" }} />
          <Stack spacing={0.75} sx={{ position: "relative" }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1} alignItems={{ sm: "center" }}>
              <Box>
                <Typography sx={{ ...sectionTitleSx, fontSize: "1.18rem" }}>{t("settings.aiAssistants.businessHeading", "Business to connect")}</Typography>
                <Typography sx={mutedTextSx}>{t("settings.aiAssistants.account", "Signed in as")} {status.account?.display_name}</Typography>
              </Box>
              <Chip size="small" color={activeConnections.length ? "success" : "default"} label={activeConnections.length ? `${activeConnections.length} active connection${activeConnections.length === 1 ? "" : "s"}` : "No active connection"} />
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.25, mt: 1 }}>
              <Box sx={{ borderRadius: 2, p: 1.25, bgcolor: "rgba(255,255,255,.72)" }}><Typography sx={{ ...mutedTextSx, fontSize: "0.72rem", fontWeight: 750, textTransform: "uppercase", letterSpacing: ".06em" }}>Business</Typography><Typography sx={{ fontFamily: uiFont, fontWeight: 750, mt: .25 }}>{business.name}</Typography></Box>
              <Box sx={{ borderRadius: 2, p: 1.25, bgcolor: "rgba(255,255,255,.72)" }}><Typography sx={{ ...mutedTextSx, fontSize: "0.72rem", fontWeight: 750, textTransform: "uppercase", letterSpacing: ".06em" }}>Timezone</Typography><Typography sx={{ fontFamily: uiFont, fontWeight: 650, mt: .25 }}>{business.timezone}</Typography></Box>
            </Box>
          </Stack>
        </Box>
      )}
      {eligible && !configurationError && (
        <Accordion disableGutters elevation={0} sx={sectionSx}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={sectionTitleSx}>{t("settings.aiAssistants.permissionOptions", "Access and permission options")}</Typography></AccordionSummary>
          <AccordionDetails>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={.75} alignItems={{ sm: "center" }}>
            <Box><Typography sx={sectionTitleSx}>{t("settings.aiAssistants.accessHeading", "Access profiles")}</Typography><Typography sx={mutedTextSx}>Choose what a new authorization may request. Existing connections never change here.</Typography></Box>
          </Stack>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: 1.25, mt: 1.5 }}>
            {(status.access_profiles || []).map((profile) => (
              <Box key={profile.key} sx={{ border: "1px solid", borderColor: profile.key === "manager" ? "primary.light" : "divider", borderRadius: 2, p: 1.5, bgcolor: profile.key === "manager" ? "rgba(37,99,235,.045)" : "background.default" }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography sx={{ fontFamily: uiFont, fontWeight: 750, fontSize: ".94rem" }}>{profile.name}</Typography>
                  {profile.requires_reauthorization && (
                    <Chip size="small" color="warning" label={t("settings.aiAssistants.reauthorization", "New authorization required")} />
                  )}
                </Stack>
                <Typography sx={{ ...mutedTextSx, mt: .6 }}>{profile.summary}</Typography>
              </Box>
            ))}
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
            <Button variant="contained" size="small" onClick={() => openAccess()}>{activeConnections.length ? "Request different access" : "Connect an assistant"}</Button>
            <Button variant="text" size="small" startIcon={<HelpOutlineIcon />} onClick={() => setHelpOpen(true)}>How it works</Button>
            <Typography sx={{ ...mutedTextSx, alignSelf: { sm: "center" } }}>Setup starts in your assistant. This page never changes a connection’s permissions silently.</Typography>
          </Stack>
          </AccordionDetails>
        </Accordion>
      )}
      {canManageConnections && (
        <Stack spacing={1.25} sx={sectionSx}>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={.75}><Box><Typography sx={sectionTitleSx}>{t("settings.aiAssistants.connections", "Your connections")}</Typography><Typography sx={mutedTextSx}>Connection health and access are shown here. Technical details stay collapsed.</Typography></Box></Stack>
          {activeConnections.length === 0 && (
            <Alert severity="info">
              {eligible ? t("settings.aiAssistants.waiting", "Waiting for authorization. No assistant is connected yet.") : t("settings.aiAssistants.noConnections", "No assistant is connected.")}
            </Alert>
          )}
          <Stack spacing={1.25}>
          {activeConnections.map((connection) => (
            <Box key={connection.id} sx={{ border: "1px solid", borderColor: "primary.light", borderRadius: 2.25, p: { xs: 1.5, sm: 2 }, bgcolor: "rgba(37,99,235,.025)" }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between">
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Chip size="small" color={!eligible ? "warning" : stateColor(connection.state)} label={!eligible ? t("settings.aiAssistants.paused", "Paused") : connection.state} />
                    {connection.verified && eligible && (
                      <Chip size="small" color="success" label={t("settings.aiAssistants.verified", "Connection verified")} />
                    )}
                    {!connection.verified && connection.state === "authorized" && (
                      <Chip size="small" label={t("settings.aiAssistants.authorizedOnly", "Authorized, not yet verified")} />
                    )}
                  </Stack>
                  <Typography sx={{ fontFamily: uiFont, fontWeight: 750, fontSize: ".95rem", mt: .75 }}>
                    {connection.account_display_name} · {connection.business_name}
                  </Typography>
                  <Typography sx={{ ...mutedTextSx, fontSize: ".78rem", mt: .4 }}>
                    {t("settings.aiAssistants.lastRequest", "Last successful assistant request")}:{" "}
                    {connection.last_successful_assistant_request_at || t("settings.aiAssistants.never", "Never")}
                  </Typography>
                  <Typography sx={{ ...mutedTextSx, fontSize: ".78rem" }}>
                    {!eligible
                      ? t("settings.aiAssistants.connectionPaused", "Access is paused until eligibility is restored.")
                      : connection.state === "disconnected"
                      ? t("settings.aiAssistants.connectionHealthDisconnected", "Connection health: disconnected")
                      : connection.last_successful_assistant_request_at
                        ? t("settings.aiAssistants.connectionHealthActive", "Connection health: a successful assistant request was recorded")
                        : t("settings.aiAssistants.connectionHealthPending", "Connection health: authorized; waiting for the first assistant request")}
                  </Typography>
                </Box>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={.75}>
                  {connection.owned_by_self && connection.state !== "disconnected" && status.mcp_url && (
                    <Button variant="outlined" size="small" onClick={() => openAccess(connection)} disabled={busyId === connection.id}>
                      {t("settings.aiAssistants.manageAccess", "Manage access")}
                    </Button>
                  )}
                  {connection.state !== "disconnected" && (connection.owned_by_self || status.permissions?.is_owner) && (
                    <Button
                      color="warning"
                      variant="contained"
                      size="small"
                      onClick={() => disconnect(connection.id)}
                      disabled={busyId === connection.id}
                    >
                      {t("settings.aiAssistants.disconnect", "Disconnect")}
                    </Button>
                  )}
                </Stack>
              </Stack>
              <Accordion disableGutters elevation={0} sx={{ mt: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1.5, bgcolor: "background.paper", "&:before": { display: "none" } }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="body2">{t("settings.aiAssistants.advanced", "Advanced")}</Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ pt: 0 }}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t("settings.aiAssistants.reportedName", "Name reported by the connector (not verified)")}: {connection.reported_client_name || t("settings.aiAssistants.unknownClient", "Unknown")}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {t("settings.aiAssistants.effectivePermissions", "Granted OAuth scopes")}: {connection.scopes?.length ? connection.scopes.join(", ") : t("settings.aiAssistants.noPermissions", "None")}
                  </Typography>
                  {connection.local_protocol_checked_at && <Typography variant="caption" color="text.secondary" display="block">{t("settings.aiAssistants.localChecked", "Local protocol check recorded. This is not provider verification.")}</Typography>}
                  {eligible && connection.owned_by_self && <Button size="small" variant="text" sx={{ mt: .75 }} onClick={() => protocolTest(connection.id)} disabled={busyId === connection.id}>Run connection diagnostic</Button>}
                </AccordionDetails>
              </Accordion>
            </Box>
          ))}
          </Stack>
          {previousConnections.length > 0 && <Accordion disableGutters elevation={0} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "action.hover", "&:before": { display: "none" } }}><AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ ...mutedTextSx, fontWeight: 700 }}>Previous connections ({previousConnections.length})</Typography></AccordionSummary><AccordionDetails sx={{ pt: 0 }}><Stack spacing={.75}>{previousConnections.map((connection) => <Box key={connection.id} sx={{ px: 1.25, py: 1, borderRadius: 1.5, bgcolor: "background.paper" }}><Typography sx={{ fontFamily: uiFont, fontSize: ".85rem", fontWeight: 650 }}>{connection.account_display_name} · {connection.business_name}</Typography><Typography sx={{ ...mutedTextSx, fontSize: ".76rem" }}>Disconnected. It cannot access this business.</Typography></Box>)}</Stack></AccordionDetails></Accordion>}
        </Stack>
      )}
      {eligible && !configurationError && (
        <Accordion disableGutters elevation={0} sx={{ borderTop: 1, borderColor: "divider" }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="subtitle1">{t("settings.aiAssistants.advancedActivity", "Advanced activity")}</Typography>
          </AccordionSummary>
          <AccordionDetails>
          <Divider sx={{ mb: 1 }} />
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{t("settings.aiAssistants.activity", "Activity")}</Typography>
          {activity.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              {t("settings.aiAssistants.noActivity", "No assistant activity yet.")}
            </Typography>
          )}
          <Stack component="ul" spacing={0.5} sx={{ pl: 2 }}>
            {activity.map((item) => (
              <Typography component="li" variant="body2" key={item.id}>
                {item.created_at} · {item.actor_display_name || t("settings.aiAssistants.accountActor", "Account")} ·{" "}
                {item.action} · {item.outcome}
                {item.tool_name ? ` · ${item.tool_name}` : ""}
              </Typography>
            ))}
          </Stack>
          </AccordionDetails>
        </Accordion>
      )}
    </Stack>
  );
}
