import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert, Box, Button, MenuItem, Paper, Select, Skeleton, Stack,
  Tab, Tabs, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from "@mui/material";
import { Navigate, useOutletContext } from "react-router-dom";
import { Costs, Experience, Infrastructure, Incidents, Metrics, value, when } from "./PlatformHealthDetails";
import { Overview } from "./PlatformHealthOverview";
import { Trend, Panel } from "./PlatformHealthCharts";
import platformAdminApi from "../../api/platformAdminApi";

const sections = [
  "Overview", "Infrastructure", "Background Jobs", "Communications",
  "Customer Experience", "Costs & Efficiency", "Incidents",
];

function Runtime({ snapshot }) {
  const worker = snapshot.infrastructure?.services?.find(s => s.name === "scheduling-application-worker");
  return (
    <Stack spacing={2}>
      <Metrics items={Object.entries(snapshot.jobs).map(([name, info]) => [
        name === "beat" ? "Celery Beat" : "Operational Worker",
        info.age_seconds == null ? "Unknown" : `${info.status} · ${info.age_seconds}s ago`,
      ])} />
      <Metrics items={[
        ["Worker memory headroom", worker?.headroom == null ? "Unknown" : `${(worker.headroom / 1048576).toFixed(1)} MiB`],
        ["Worker restarts", value(worker?.restarts)], ["Memory-limit exits", value(worker?.oom)],
        ["Pending managed recipients", value(snapshot.experience?.managed_pending)],
      ]} />
      <Panel title="Isolated historical backlog" note="Historical entries remain separate from managed delivery.">
        <Typography sx={{ mt: 1, fontWeight: 650 }}>{value(snapshot.queues.find(q => q.name === "tenant-marketing")?.depth)} entries
          {snapshot.marketing.historical_growth ? " · Unexpected growth" : ""}</Typography>
      </Panel>
      <Paper variant="outlined" sx={{ overflowX: "auto", bgcolor: "#fff", backgroundImage: "none" }}>
        <Table size="small" aria-label="Broker queue depths" sx={{
          "@media (max-width: 720px)": {
            "&, & tbody": { display: "block" },
            "& thead": { display: "none" },
            "& tbody tr": { display: "grid", gridTemplateColumns: "1fr 1fr", px: 1, py: 1, borderBottom: "1px solid #dce3e9" },
            "& tbody td": { display: "block", px: 1, py: 0.5, border: 0, overflowWrap: "anywhere", textAlign: "left" },
            "& tbody td:first-of-type": { gridColumn: "1 / -1", fontWeight: 650 },
            "& tbody td[data-label]::before": { content: "attr(data-label)", display: "block", color: "#496276", fontSize: 12 },
          },
        }}>
          <TableHead><TableRow>
            <TableCell>Queue</TableCell><TableCell>Consumer</TableCell><TableCell>Oldest email</TableCell><TableCell align="right">Depth</TableCell>
            <TableCell align="right">Change since last sample</TableCell>
          </TableRow></TableHead>
          <TableBody>{snapshot.queues.filter(q => q.name !== "tenant-marketing").map((q) => (
            <TableRow key={q.name}>
              <TableCell>{q.name}{q.name === "tenant-marketing" ? " · Historical" : ""}</TableCell>
              <TableCell data-label="Consumer">{q.consumer?.replaceAll("_", " ") || "Unknown"}</TableCell>
              <TableCell data-label="Oldest email">{q.oldest_seconds == null ? "Unknown" : `${q.oldest_seconds}s`}</TableCell>
              <TableCell align="right" data-label="Depth">{value(q.depth)}</TableCell>
              <TableCell align="right" data-label="Change">{value(q.change)}</TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
      </Paper>
      <Typography variant="body2">
        {snapshot.marketing.worker === "active" ? "Marketing Worker heartbeat present. Verify delivery readiness." :
          snapshot.marketing.worker === "intentionally_inactive" ? "Marketing Worker intentionally inactive. Managed delivery requires activation." :
          "Marketing Worker availability unknown."}
        {" "}Managed intake protection is unverified.
        {" "}Historical backlog is isolated. Depth includes priority bands. Oldest email uses pending application records, not broker payloads.
      </Typography>
    </Stack>
  );
}

function Dashboard({ admin, emailHealth, setHealthIndicator }) {
  const [tab, setTab] = useState(0);
  const [windowKey, setWindowKey] = useState("1h");
  const [providerWindow, setProviderWindow] = useState("1h");
  const selectedWindow = tab === 1 ? providerWindow : windowKey;
  const [seconds, setSeconds] = useState(60);
  const [snapshot, setSnapshot] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);
  const refresh = useCallback(async () => {
    if (document.hidden || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const { data } = await platformAdminApi.get("/operations/platform-health", {
        params: { window: selectedWindow }, timeout: 8000, signal: controller.signal,
      });
      if (!data?.jobs || !Array.isArray(data.queues) || !data.marketing) throw new Error("Missing snapshot");
      setSnapshot(data);
      setFailed(false);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }, [selectedWindow]);

  useEffect(() => {
    refresh();
    const timer = seconds ? window.setInterval(refresh, seconds * 1000) : null;
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh, seconds]);

  const issues = [];
  if (snapshot?.marketing.historical_growth) issues.push("Historical marketing queue grew. Check publisher activity.");
  if (snapshot?.marketing.isolated_pending) issues.push("Managed campaign work is waiting. Verify intake and consumer availability.");
  if (snapshot?.jobs.worker?.status === "stale" && !snapshot.incidents) issues.push("Worker heartbeat is stale. Check the active instance.");
  if (snapshot?.jobs.beat?.status === "stale" && !snapshot.incidents) issues.push("Beat heartbeat is stale. Check scheduler ownership.");
  if (snapshot?.monitoring === "stale") issues.push("Collection is stale. Check the web collector and database.");
  const email = emailHealth?.enabled === false ? "Disabled" : emailHealth?.operational_status || "Unknown";
  const incidents = snapshot?.incidents || [];
  const active = incidents.filter(x => !x.resolved).sort((a, b) =>
    Number(b.severity === "critical") - Number(a.severity === "critical"));
  const warning = issues.length > 0 || active.length > 0 || !!emailHealth?.operational_alert;
  const coreUnknown = failed || !snapshot || email !== "healthy" || snapshot.monitoring !== "available" ||
    snapshot.database !== "available" || snapshot.redis !== "available" || snapshot.unavailable?.length > 0 ||
    !snapshot.queues.length || snapshot.queues.some(q => q.depth == null) ||
    ["worker", "beat"].some(role => snapshot.jobs[role]?.status !== "healthy");
  const provider = snapshot?.infrastructure;
  const infrastructureIncomplete = provider?.status !== "available" || !provider.services?.length ||
    provider.services.some(s => !s.status || ["unknown", "suspended"].includes(s.status));
  const incidentAvailable = !failed && snapshot?.monitoring === "available" && Array.isArray(snapshot.incidents);
  const unavailable = failed || snapshot?.monitoring === "unavailable" || snapshot?.database === "unavailable"
    || snapshot?.redis === "unavailable";
  const critical = active.some(x => x.severity === "critical") || emailHealth?.operational_alert?.severity === "critical";
  const status = critical ? "Critical" : warning ? "Degraded" : unavailable ? "Unavailable" : coreUnknown ? "Unknown" :
    infrastructureIncomplete ? "Core services healthy" : "Healthy";
  useEffect(() => {
    setHealthIndicator?.(warning ? status : null);
    return () => setHealthIndicator?.(null);
  }, [setHealthIndicator, status, warning]);

  return (
    <Stack spacing={2} sx={{ color: "#183447", minWidth: 0, maxWidth: "100%",
      "& .MuiTab-root": { fontSize: 14, fontWeight: 600, minHeight: 44, px: 1.5 } }}>
      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" gap={2}>
        <Box>
          <Typography variant="h5" component="h1" fontWeight={700}>Platform Health</Typography>
          <Typography variant="body2" color="text.secondary">
            {snapshot ? `Last sample ${when(snapshot.observed_at)}` : "Waiting for a sample"}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <Select size="small" value={seconds} inputProps={{ "aria-label": "Automatic refresh" }}
            onChange={event => setSeconds(event.target.value)}>
            <MenuItem value={60}>Every minute</MenuItem>
            <MenuItem value={300}>Every 5 minutes</MenuItem>
            <MenuItem value={0}>Manual only</MenuItem>
          </Select>
          <Button variant="outlined" disabled={busy} onClick={refresh}>Refresh</Button>
        </Stack>
      </Stack>
      <Tabs value={tab} onChange={(_, next) => setTab(next)} variant="scrollable" scrollButtons="auto"
        aria-label="Platform Health sections"
        sx={{ "& .MuiTabs-indicator": { bgcolor: "#ed6b2c" }, "& .MuiTab-root.Mui-selected": { color: "#b84310" } }}>
        {sections.map(title => <Tab key={title} label={title} sx={{ textTransform: "none" }} />)}
      </Tabs>
      {busy && !snapshot && <Skeleton height={120} />}
      {snapshot?.monitoring && !["available", "stale"].includes(snapshot.monitoring) &&
        <Alert severity="info">Monitoring {snapshot.monitoring}. Check the web collector and storage.</Alert>}
      {failed && <Alert severity="warning">{snapshot ? "Refresh failed. Showing the last sample." : "Operational data unavailable."}</Alert>}
      {[0, 3, 4].includes(tab) && <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
        <Typography variant="body2">History</Typography>
        {["1h", "24h", "7d", "30d"].map(key => <Button key={key} size="small" aria-pressed={key === windowKey}
          sx={{ color: key === windowKey ? "#a23c0c" : "#4a5f72", bgcolor: key === windowKey ? "#ffede4" : "transparent" }}
          onClick={() => setWindowKey(key)}>{key}</Button>)}
      </Stack>}
      {tab === 0 && <Overview snapshot={snapshot} active={active} incidentAvailable={incidentAvailable} status={status} email={email} changeTab={setTab} range={windowKey} />}
      {tab === 0 && issues.map(text => <Alert key={text} severity="warning">{text}</Alert>)}
      {tab === 0 && snapshot?.marketing.worker === "intentionally_inactive" &&
        <Typography variant="body2">Marketing Worker intentionally inactive. Managed delivery requires activation.</Typography>}
      {tab === 6 && <Incidents data={[...active, ...incidents.filter(x => x.resolved)]} />}
      {tab === 6 && !active.length && <Typography>{incidentAvailable ? "No active incidents in the sampled checks." : "Incident status unavailable."}</Typography>}
      {tab === 2 && (snapshot ? <Runtime snapshot={snapshot} /> : busy && <Skeleton height={160} />)}
      {tab === 3 && <Panel title="Outbox and provider acceptance" note="Pending and processing messages · provider acceptance in seconds">
        <Trend range={windowKey} label="Outbox history" points={snapshot?.series}
          lines={[["pending", "Pending", "messages"], ["processing", "Processing", "messages"], ["acceptance", "Acceptance", "s"]]} />
      </Panel>}
      {tab === 3 && <Metrics items={[
        ["Pending outbox", value(emailHealth?.pending_outbox_count)],
        ["Processing", value(emailHealth?.processing_count)],
        ["Failed in 24 hours", value(emailHealth?.failed_last_24h)],
        ["Oldest queued message", emailHealth?.oldest_pending_message_age_seconds == null
          ? "Unknown" : `${emailHealth.oldest_pending_message_age_seconds}s`],
        ["Latest provider acceptance", emailHealth?.latest_provider_accept_at
          ? when(emailHealth.latest_provider_accept_at) : "Unknown"],
        ["Confirmed deliveries · 24h", value(snapshot?.experience?.confirmed_delivery)],
        ["Mean acceptance · 24h", snapshot?.experience?.acceptance_seconds == null ? "Unknown" : `${snapshot.experience.acceptance_seconds}s`],
        ["Overdue messages", value(snapshot?.experience?.overdue_email)],
        ["Booking confirmation emails · 24h", value(snapshot?.experience?.confirmation_emails)],
      ]} />}
      {tab === 1 && <Infrastructure data={snapshot?.infrastructure} window={providerWindow} changeWindow={setProviderWindow}
        costs={snapshot?.costs} incidents={active} />}
      {tab === 4 && <Experience data={snapshot?.experience} infrastructure={snapshot?.infrastructure}
        series={snapshot?.series} range={windowKey} />}
      {tab === 5 && <Costs editable={admin?.role === "platform_owner" && snapshot?.monitoring === "available" && !failed} data={snapshot?.costs} services={snapshot?.infrastructure?.services || []} at={snapshot?.observed_at} />}
      {!!snapshot?.unavailable?.length && <Alert severity="warning">Unavailable checks · {snapshot.unavailable.join(", ")}</Alert>}
    </Stack>
  );
}

export default function PlatformHealthPage() {
  const { admin, emailHealth, setHealthIndicator } = useOutletContext() || {};
  if (!admin) return <Skeleton height={160} />;
  if (admin.is_active === false || !["platform_owner", "platform_admin"].includes(admin.role)) {
    return <Navigate to="/admin/search" replace />;
  }
  return <Dashboard admin={admin} emailHealth={emailHealth} setHealthIndicator={setHealthIndicator} />;
}
