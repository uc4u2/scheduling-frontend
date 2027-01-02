import React, { useEffect, useState } from "react";
import { Box, Button, IconButton, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { useTranslation } from "react-i18next";
import { tenantAssistant } from "../../utils/api";
import AssistantConnectionGuide, { CopyText } from "./AssistantConnectionGuide";
import designGuide from "./websiteDesignGuide.json";

const available = status => status?.enabled && status.eligible && status.profile === "manager" &&
  status.can_manage_connections && status.mcp_url && !status.configuration_error;

export function useAssistantDiscovery(companyId, managerId, enabled) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    setStatus(null);
    if (!companyId || !enabled) return;
    const request = new AbortController();
    tenantAssistant.status({ signal: request.signal }).then(result => {
      if (!request.signal.aborted) setStatus(result);
    }).catch(() => {
      // An unavailable assistant must never block manual work.
    });
    return () => request.abort();
  }, [companyId, managerId, enabled]);
  return enabled && available(status) && String(status.business?.id) === String(companyId) &&
    (!managerId || String(status.account?.id) === String(managerId)) ? status : null;
}

export const canDesign = status => Boolean(available(status) && status.website_discovery?.ready &&
  status.website_discovery.private_pages);

const owned = status => (status?.connections || []).filter(item => item.owned_by_self);
const active = status => owned(status).filter(item => ["authorized", "verified"].includes(item.state));

function useCopy() {
  const { t } = useTranslation();
  return (key, fallback, options) => t("settings.aiAssistants.discovery." + key, fallback, options);
}

export function DiscoveryCard({ status, onOpen, home = false }) {
  const text = useCopy();
  const key = "schedulaa:assistant-intro:" + status?.business?.id + ":" + status?.account?.id;
  const [closed, setClosed] = useState("");
  if (!available(status) || (home && !canDesign(status))) return null;
  if (home) {
    try {
      if (closed === key || window.localStorage.getItem(key)) return null;
    } catch {
      if (closed === key) return null;
    }
  }
  const connected = active(status).length > 0;
  const dismiss = () => {
    setClosed(key);
    try { window.localStorage.setItem(key, "1"); } catch { /* Session dismissal still works. */ }
  };
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} spacing={1.5}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={1}>
            <AutoAwesomeOutlined color="primary" fontSize="small" />
            <Typography fontWeight={700} sx={{ flex: 1 }}>
              {home ? text("home", "Customize your website with AI") : text("launcher", "Let AI help you run your business")}
            </Typography>
            {home ? <IconButton aria-label={text("dismiss", "Dismiss AI suggestion")} onClick={dismiss} size="small">
              <CloseIcon fontSize="small" />
            </IconButton> : <Typography variant="caption" color="text.secondary">{text("optional", "Optional")}</Typography>}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {home ? text("draft", "Describe a new page in your own words. Review the private draft and publish when you’re ready.")
              : text("work", "Ask about bookings, staff schedules or services. You choose what your assistant can access.")}
          </Typography>
        </Box>
        <Button variant="outlined" onClick={onOpen} sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}>
          {connected ? text("prompts", "See what I can ask") : text("connect", "Connect an AI assistant")}
        </Button>
      </Stack>
    </Paper>
  );
}

const websiteTools = ["website_design_capabilities", "website_pages_list", "website_preview"];

export function StarterPrompts({ status, websiteOnly = false, onAccess }) {
  const text = useCopy();
  const [selected, setSelected] = useState("");
  const connections = active(status);
  const connection = connections.find(item => item.id === selected) || connections[0];
  if (!available(status) || !connection) return null;
  const tools = new Set(connection.usable_tools || []);
  const has = (...names) => names.every(name => tools.has(name));
  const website = canDesign(status) && has(...websiteTools);
  const create = website && has("website_create_draft");
  const edit = website && has("website_page_get", "website_edit_draft");
  const cards = [];
  const addPrompt = key => {
    const { title, body } = designGuide.prompts[key];
    cards.push([key, title, body, !["mobile", "booking"].includes(key)]);
  };
  if (create) addPrompt("design");
  if (edit) addPrompt("improve");
  if (create && status.website_discovery.landing) addPrompt("landing");
  if (website && status.website_discovery.design_controls?.length && has("website_global_get", "website_save_global_draft")) addPrompt("branding");
  if (website && has("website_page_get", "services_list")) addPrompt("booking");
  if (website && has("website_blog_list", "website_save_blog_draft")) addPrompt("article");
  if (website) addPrompt("mobile");
  if (!websiteOnly) {
    if (has("bookings_list")) cards.push(["bookings", "Review my bookings", "Show tomorrow’s appointments in business local time. Include any gaps and tell me if the results are incomplete. Do not change anything."]);
    if (has("team_schedule")) cards.push(["team", "Review my team schedule", "Who is working this week? Summarize scheduled hours and any gaps. Do not change any shifts."]);
    if (has("services_list")) cards.push(["services", "Review my services", "List my current services, durations and prices. Flag any missing information. Do not change anything."]);
  }
  const limited = canDesign(status) && !create && !edit;
  const name = item => item.reported_client_name || text("assistant", "Assistant");
  return (
    <Stack spacing={1.5} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <Typography fontWeight={700}>{text("question", "What would you like to do today?")}</Typography>
      {connections.length > 1 ? <TextField select size="small" label={text("assistant", "Assistant")}
        value={connection.id} onChange={event => setSelected(event.target.value)}>
        {connections.map((item, index) => <MenuItem key={item.id} value={item.id} sx={{ whiteSpace: "normal" }}>
          {index + 1}. {name(item)} · {item.created_at?.slice(0, 10)}
        </MenuItem>)}
      </TextField> : <Typography variant="body2">{name(connection)} · {text("connected", "Connected")}</Typography>}
      {limited && <Typography variant="body2" color="text.secondary">
        {text("limited", "This assistant has limited website access. Review its permissions to request draft editing.")}
        {onAccess ? <Button size="small" onClick={() => onAccess(connection)}>{text("access", "Update Access")}</Button>
          : <Typography variant="body2">{text("settings", "Open AI Assistant in your dashboard to update access.")}</Typography>}
      </Typography>}
      {!cards.length && !limited && <Typography variant="body2">{text("none", "Review this assistant’s access to see what it can do.")}</Typography>}
      {cards.length > 0 && <>
        <Typography variant="body2" color="text.secondary">
          {websiteOnly
            ? text("websitePaste", "Choose a task below and copy its prompt. Open {{assistant}} and paste the prompt into a chat.", { assistant: name(connection) })
            : text("paste", "Copy a prompt and paste it into your connected assistant.")}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2,minmax(0,1fr))", lg: websiteOnly ? "repeat(2,minmax(0,1fr))" : "repeat(3,minmax(0,1fr))" }, gap: 1 }}>
          {cards.map(([key, title, prompt, privateEdit]) => <Paper key={key} variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
            <Typography fontWeight={600} variant="body2" sx={{ mb: 1 }}>{text(key, title)}</Typography>
            <CopyText value={text(key + "Prompt", prompt) + (privateEdit ? " " + text("safe", designGuide.safety) : "")}
              label={text("copy", "Copy prompt")} description={text(key, title)} />
          </Paper>)}
        </Box>
        {websiteOnly && <Typography variant="body2" color="text.secondary">
          {text("websiteReview", "Some draft edits use permission you already gave. If approval is requested, review it in AI Assistant → Approvals. Open the private preview link in your chat. Publish separately when ready.")}
        </Typography>}
      </>}
    </Stack>
  );
}

export function WebsiteDesignGuide({ status, dialogSx }) {
  const text = useCopy();
  if (!canDesign(status)) return null;
  return (
    <Stack spacing={1.5} sx={{ mb: 2, minWidth: 0, overflowWrap: "anywhere" }}>
      <Typography variant="h6">{text("guideTitle", "AI Website Design Guide")}</Typography>
      <Typography variant="body2">
        {text("guideIntro", "Save your edits first. Ask your assistant to check your website, theme and permissions. Choose a prompt to copy, then paste it into your chat.")}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {text("browserLimits", "Browser checks and screenshots depend on your assistant. You can always review the design in your private preview.")}
      </Typography>
      {!status.website_discovery.design_controls?.length && (
        <Typography variant="body2" color="text.secondary">
          {text("designLimits", "Use the Builder for site-wide design settings on this theme.")}
        </Typography>
      )}
      <Box sx={{ alignSelf: "flex-start" }}><WebsiteAIEntry status={status} dialogSx={dialogSx} /></Box>
      <Box component="details">
        <Box component="summary" sx={{ cursor: "pointer", fontWeight: 600 }}>
          {text("guideTopics", "How to plan and review your design")}
        </Box>
        {Object.entries(designGuide.topics).map(([key, topic]) => (
          <Box key={key} sx={{ mt: 1.5 }}>
            <Typography variant="subtitle2">{text("topic." + key + ".title", topic.title)}</Typography>
            <Typography variant="body2" color="text.secondary">{text("topic." + key + ".body", topic.body)}</Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  );
}

export function WebsiteAIEntry({ status: initial, dialogSx }) {
  const text = useCopy();
  const [fresh, setFresh] = useState(null);
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const status = fresh?.source === initial ? fresh.status : initial;
  if (!canDesign(status)) return null;
  const refresh = async () => {
    setRefreshing(true);
    try {
      const result = await tenantAssistant.status();
      setFresh({ source: initial, status: result.business?.id === initial.business.id &&
        result.account?.id === initial.account.id ? result : null });
    } catch {
      setFresh({ source: initial, status: null });
    } finally {
      setRefreshing(false);
    }
  };
  return <>
    <Button size="small" variant="outlined" startIcon={<AutoAwesomeOutlined />}
      onClick={() => setOpen(true)}>{text("edit", "Edit with AI")}</Button>
    {open && <AssistantConnectionGuide url={status.mcp_url} connections={owned(status)} dialogSx={dialogSx}
      website={active(status).length ? <StarterPrompts status={status} websiteOnly /> : null}
      refresh={refresh} refreshing={refreshing} onClose={() => setOpen(false)} />}
  </>;
}
