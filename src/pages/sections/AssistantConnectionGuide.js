import React, { useRef, useState } from "react";
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography,
} from "@mui/material";
import ChevronRight from "@mui/icons-material/ChevronRight";
import ContentCopy from "@mui/icons-material/ContentCopy";
import OpenInNew from "@mui/icons-material/OpenInNew";
import { useTranslation } from "react-i18next";
import { dateText } from "./ApprovalPresentation";

// Provider paths reviewed on 2026-12-30. Muse's conversational setup is owner-observed.
const reviewed = "2026-12-30";
const providers = {
  chatgpt: {
    minutes: 5, open: "https://chatgpt.com/",
    docs: "https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt",
    setup: "https://developers.openai.com/api/docs/guides/custom-mcp-server",
  },
  grok: { minutes: 3, open: "https://grok.com/connectors", docs: "https://docs.grok.com/grok/connectors" },
  muse: {
    minutes: 3, open: "https://muse.ai/",
    docs: "https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/",
  },
  desktop: {
    minutes: 5, open: "https://cursor.com/download",
    docs: "https://cursor.com/guides/coding-agent-mcp",
  },
  cloud: {
    minutes: 5, open: "https://cursor.com/dashboard",
    docs: "https://cursor.com/changelog/team-marketplace-updates",
  },
  other: { minutes: 5, docs: "https://modelcontextprotocol.io/" },
};

const body = { fontSize: "0.875rem", lineHeight: 1.55 };
const summary = { cursor: "pointer", fontWeight: 600, py: 1.5 };
const external = { component: "a", target: "_blank", rel: "noopener noreferrer", endIcon: <OpenInNew /> };

function useGuideText() {
  const { t } = useTranslation();
  return (key, options) => t("settings.aiAssistants.guide." + key, options);
}

export function CopyText({ value, label, children, primary, description }) {
  const text = useGuideText();
  const [result, setResult] = useState(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setResult("copied");
    } catch {
      setResult("manual");
    }
  };
  return (
    <Box>
      {children}
      <Button onClick={copy} aria-label={description ? `${label} · ${description}` : undefined}
        variant={primary ? "contained" : "outlined"} startIcon={<ContentCopy />}
        sx={{ minHeight: 44, mt: children ? 1 : 0 }}>
        {label}
      </Button>
      {result && <Typography role="status" variant="body2" sx={{ mt: 1 }}>{text(result)}</Typography>}
      {result === "manual" && <Box component="pre" sx={{ ...body, whiteSpace: "pre-wrap", userSelect: "all" }}>{value}</Box>}
    </Box>
  );
}

function ConnectionStatus({ connections }) {
  const text = useGuideText();
  const { i18n } = useTranslation();
  return (
    <Box component="details">
      <Box component="summary" sx={summary}>{text("status")}</Box>
      <Typography sx={body}>{text("statusHelp")}</Typography>
      {!connections.length && <Typography sx={{ ...body, mt: 1 }}>{text("empty")}</Typography>}
      {connections.map(connection => {
        const areas = connection.access?.areas || [];
        const policy = connection.automatic;
        const automatic = (policy?.actions || []).filter(action => action.mode === "always");
        const missing = (connection.access?.capabilities || []).filter(item =>
          ["consent_required", "renewal_required"].includes(item.status)
        );
        return (
          <Box key={connection.id} sx={{ borderTop: 1, borderColor: "divider", mt: 1, pt: 1 }}>
            <Typography fontWeight={600}>
              {connection.reported_client_name || text("unknownProvider")} · {text(connection.state === "expired" ? "expired" : "active")}
            </Typography>
            <Typography sx={body}>{[connection.account_display_name, connection.business_name].filter(Boolean).join(" · ")}</Typography>
            {[
              ["authorized", connection.created_at],
              ["initialized", connection.last_mcp_initialized_at],
              ["discovery", connection.last_mcp_tools_list_at],
              ["success", connection.last_successful_assistant_request_at],
            ].map(([key, time]) => (
              <Typography key={key} sx={body}>{text(key)} · {time ? dateText(time, i18n?.language) : text("unknown")}</Typography>
            ))}
            {Array.isArray(connection.usable_tools) && <Typography sx={body}>
              {text("tools", { count: connection.usable_tools.length })}
            </Typography>}
            {areas.some(area => area.connected) && <Typography sx={body}>
              {text("areas")} · {areas.filter(area => area.connected).map(area => area.name).join(", ")}
            </Typography>}
            {areas.some(area => !area.connected) && <Typography sx={body}>
              {text("missing")} · {areas.filter(area => !area.connected).map(area => area.name).join(", ")}
            </Typography>}
            {missing.length > 0 && <Box component="details">
              <Box component="summary" sx={{ ...summary, ...body }}>{text("renewal", { count: missing.length })}</Box>
              <Typography sx={body}>{missing.map(item => item.name).join(", ")}</Typography>
            </Box>}
            {policy && <Typography sx={body}>
              {text("automatic")} · {automatic.length ? automatic.map(action => action.description || action.label).join(" ") : text("none")}
            </Typography>}
          </Box>
        );
      })}
    </Box>
  );
}

function GuideSections({ connections, refresh, refreshing }) {
  const text = useGuideText();
  return (
    <Stack spacing={1} sx={{ "& > details": { borderTop: 1, borderColor: "divider" } }}>
      <Box component="details">
        <Box component="summary" sx={summary}>{text("verify")}</Box>
        <Stack spacing={1}>
          <Typography sx={body}>{text("verifyHelp")}</Typography>
          <CopyText value={text("verification")} label={text("copyVerification")}>
            <Typography sx={body}>{text("verification")}</Typography>
          </CopyText>
          <Button onClick={refresh} disabled={refreshing} sx={{ alignSelf: "flex-start", minHeight: 44 }}>
            {text("refresh")}
          </Button>
        </Stack>
      </Box>
      <ConnectionStatus connections={connections} />
      <Box component="details">
        <Box component="summary" sx={summary}>{text("control")}</Box>
        {["presets", "execution", "example", "providerApproval", "revoke"].map(key => (
          <Typography key={key} sx={{ ...body, mb: 1 }}>{text(key)}</Typography>
        ))}
      </Box>
      <Box component="details">
        <Box component="summary" sx={summary}>{text("first")}</Box>
        <Typography sx={body}>{text("copyHelp")}</Typography>
        {["read", "write"].map(group => (
          <Box key={group}>
            <Typography sx={{ mt: 2, mb: 1, fontWeight: 700 }}>{text(group)}</Typography>
            {text(group + "s", { returnObjects: true }).map(prompt => (
              <CopyText key={prompt} label={text("copy")} value={prompt}>
                <Typography sx={{ ...body, mt: 2 }}>{prompt}</Typography>
              </CopyText>
            ))}
          </Box>
        ))}
      </Box>
      <Box component="details">
        <Box component="summary" sx={summary}>{text("trouble")}</Box>
        {Object.entries(text("issues", { returnObjects: true })).map(([key, [title, answer]]) => (
          <Box component="details" key={key} sx={{ pl: 1 }}>
            <Box component="summary" sx={{ ...summary, ...body }}>{title}</Box>
            <Typography sx={body}>{answer}</Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  );
}

function ProviderSteps({ provider, url }) {
  const text = useGuideText();
  const { t, i18n } = useTranslation();
  const info = providers[provider];
  const name = text(provider + ".name");
  const steps = text(provider + ".steps", { returnObjects: true });
  const consentAfter = provider === "chatgpt" || provider === "cloud" ? 1 : 0;
  const config = JSON.stringify({ mcpServers: { "Schedulaa-Manager": { url } } }, null, 2);
  return (
    <Stack spacing={2}>
      <Typography variant="caption" color="text.secondary">
        {text("estimate", { steps: steps.length + 1, minutes: info.minutes })}
      </Typography>
      <Typography sx={body}>{text(provider + ".requires")}</Typography>
      {provider === "muse" && <Alert severity="info">{text("owner")}</Alert>}
      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
        <CopyText value={url} label={t("settings.aiAssistants.copyLink")} primary />
        {info.open && <Button {...external} href={info.open} sx={{ minHeight: 44 }}>
          {text("open", { provider: name })}
        </Button>}
      </Stack>
      {provider === "muse" && <CopyText value={text("muse.prompt", { url })} label={text("copyPrompt")}>
        <Typography sx={body}>{text("muse.prompt", { url })}</Typography>
      </CopyText>}
      <Stack component="ol" spacing={1.5} sx={{ pl: 2.5, my: 0 }}>
        {steps.map((step, index) => (
          <React.Fragment key={step}>
            <Box component="li" sx={body}>
              {step}
              {provider === "desktop" && !index && <CopyText value={config} label={text("copyConfig")}>
                <Box component="pre" sx={{ whiteSpace: "pre-wrap", userSelect: "all" }}>{config}</Box>
              </CopyText>}
            </Box>
            {index === consentAfter &&
              <Box component="li" sx={body}>{text("consent")}</Box>}
          </React.Fragment>
        ))}
      </Stack>
      <Stack direction="row" flexWrap="wrap" alignItems="center" useFlexGap spacing={1}>
        <Button {...external} href={info.docs}>{text(provider === "muse" ? "about" : "docs")}</Button>
        {info.setup && <Button {...external} href={info.setup}>{text("how")}</Button>}
        <Typography variant="caption" color="text.secondary">{text("reviewed", { date: dateText(reviewed, i18n?.language) })}</Typography>
      </Stack>
    </Stack>
  );
}

export default function AssistantConnectionGuide({ url, connections, refresh, refreshing, onClose, fromSetup, website, dialogSx }) {
  const { t } = useTranslation();
  const guided = website !== undefined;
  const text = useGuideText();
  const [provider, setProvider] = useState(null);
  const title = useRef(null);
  const select = value => {
    setProvider(value);
    title.current.focus();
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="assistant-guide-title" sx={dialogSx}>
      <DialogTitle id="assistant-guide-title" tabIndex={-1} ref={title} sx={{ fontWeight: 700 }}>
        {guided && website ? t("settings.aiAssistants.discovery.start", "Start a conversation")
          : provider ? text("instructions", { provider: text(provider + ".name") }) : text("choose")}
      </DialogTitle>
      <DialogContent key={provider || "all"} dividers sx={{ overflowWrap: "anywhere" }}>
        <Stack spacing={2}>
          {guided && <Typography variant="body2" color="text.secondary">
            {t("settings.aiAssistants.discovery.steps", "1. Choose an assistant · 2. Connect · 3. Start a conversation")}
          </Typography>}
          {guided && website ? website : provider ? <ProviderSteps provider={provider} url={url} /> : (
            <>
              <Typography sx={body}>{guided
                ? t("settings.aiAssistants.discovery.intro", "Choose an assistant you use. Follow its guide and choose what it can access. You can review private drafts before deciding whether to publish.")
                : text("intro")}</Typography>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
                {Object.entries(providers).map(([key, info]) => (
                  <Button key={key} variant="outlined" color="inherit" onClick={() => select(key)}
                    sx={{ borderColor: "divider", textAlign: "start", justifyContent: "space-between", p: 1.5 }}>
                    <Box>
                      <Typography fontWeight={600}>{text(key + ".name")}</Typography>
                      <Typography variant="caption" color="text.secondary">{text("minutes", { minutes: info.minutes })}</Typography>
                    </Box>
                    <ChevronRight color="action" />
                  </Button>
                ))}
              </Box>
            </>
          )}
          {guided ? <>
            {!website && <Typography variant="body2">
              {t("settings.aiAssistants.discovery.finish", "After you connect, refresh here to get a first prompt.")}
            </Typography>}
            <Button onClick={refresh} disabled={refreshing} sx={{ alignSelf: "flex-start" }}>{text("refresh")}</Button>
            {!website && connections.length > 0 && <ConnectionStatus connections={connections} />}
          </> : <GuideSections connections={connections} refresh={refresh} refreshing={refreshing} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        {provider && !website && <Button onClick={() => select(null)}>{text("back")}</Button>}
        <Button onClick={onClose}>{text(fromSetup ? "setup" : "close")}</Button>
      </DialogActions>
    </Dialog>
  );
}
