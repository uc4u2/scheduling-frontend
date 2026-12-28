import React, { useState } from "react";
import FinanceSettings from "./PlatformHealthFinanceSettings";
import {
  Alert, Box, Button, Chip, Drawer, IconButton, MenuItem, Paper, Select, Stack,
  Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import StorageOutlined from "@mui/icons-material/StorageOutlined";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import DnsOutlined from "@mui/icons-material/DnsOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import PaymentsOutlined from "@mui/icons-material/PaymentsOutlined";
import BusinessOutlined from "@mui/icons-material/BusinessOutlined";
import TrendingUpOutlined from "@mui/icons-material/TrendingUpOutlined";
import AccountBalanceWalletOutlined from "@mui/icons-material/AccountBalanceWalletOutlined";
import { Panel, Summary, Trend, colors, grid, panel } from "./PlatformHealthCharts";
import { Link } from "react-router-dom";
import { formatDateTimeInTz } from "../../utils/datetime";
import { getUserTimezone } from "../../utils/timezone";

export const value = n => n == null ? "Unknown" : n.toLocaleString();
export const when = at => at ? `${formatDateTimeInTz(at, getUserTimezone())} ${getUserTimezone()}` : "Unknown";
const unit = (x, name) => x == null ? "Unknown" : `${value(x)} ${name}`;
const mib = n => n == null ? "Unknown" : `${(n / 1048576).toFixed(1)} MiB`;
const percent = (value, limit) => value == null || !limit ? "Unknown" : `${(100 * value / limit).toFixed(1)}%`;

export function Metrics({ items }) {
  return (
    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))" }}>
      {items.map(([label, text]) => (
        <Paper key={label} variant="outlined" sx={{ px: 2, py: 1.5, borderRadius: 2, bgcolor: "#fff", backgroundImage: "none", borderColor: "#dce3e9" }}>
          <Typography variant="body2" sx={{ color: "#496276" }}>{label}</Typography>
          <Typography variant="subtitle1" sx={{ mt: 0.5, fontWeight: 650, color: "#183447", overflowWrap: "anywhere" }}>{text}</Typography>
        </Paper>
      ))}
    </Box>
  );
}

function Detail({ service, close, range }) {
  const [metric, setMetric] = useState("memory");
  const points = service.series.map(p => ({ at: p.at, memory: p.memory == null ? null : p.memory / 1048576, cpu: p.cpu }));

  return (
    <Drawer anchor="right" open onClose={close} sx={{ zIndex: theme => theme.zIndex.modal + 1 }}
      PaperProps={{ sx: { width: "min(560px, 100vw)", bgcolor: "#fff", backgroundImage: "none" } }}>
      <Stack sx={{ p: { xs: 2, md: 3 }, color: "#183447" }} spacing={2}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="h6">{service.label}</Typography>
          <IconButton aria-label="Close service details" onClick={close}><CloseIcon /></IconButton>
        </Stack>
        <Typography variant="body2">{service.name} · {service.region || "Region unknown"} · {service.plan || "Plan unknown"}</Typography>
        <Select value={metric} onChange={e => setMetric(e.target.value)} size="small" inputProps={{ "aria-label": "Chart metric" }}>
          <MenuItem value="memory">Memory · MiB</MenuItem><MenuItem value="cpu">CPU · cores</MenuItem>
        </Select>
        <Trend points={points} range={range} label={service.label + " performance"}
          lines={[metric === "memory" ? ["memory", "Memory", "MiB"] : ["cpu", "CPU", "cores"]]} />
        <Metrics items={[
          ["Instance state", service.status], ["Last deployment", service.deployment || "Unknown"],
          ["Live revision", service.revision || "Unknown"], ["Deployed", when(service.deployed_at)],
          ["Memory", mib(service.memory)], ["Allocation", mib(service.memory_limit)],
          ["Peak in window", mib(service.peak_memory)], ["Headroom", mib(service.headroom)],
          ["CPU", percent(service.cpu, service.cpu_limit)], ["Storage used", mib(service.disk)],
          ["Storage limit", mib(service.disk_limit)], ["Database connections", value(service.connections)],
          ["Restarts", value(service.restarts)], ["Memory-limit exits", value(service.oom)],
        ]} />
        {service.events.map(event => <Alert key={event.at + event.kind} severity="warning">{event.kind.replaceAll("_", " ")} · {when(event.at)}</Alert>)}
      </Stack>
    </Drawer>
  );
}

export function Infrastructure({ data, window, changeWindow, costs, incidents }) {
  const [selected, setSelected] = useState(null);
  const services = data?.services || [];
  const current = services.find(s => s.name === selected);
  return (
    <Stack spacing={2}>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        {Object.entries({ "1h":"1 hour", "24h":"24 hours", "7d":"7 days", "30d":"30 days" }).map(([key, label]) => (
          <Button key={key} size="small" variant={key === window ? "contained" : "outlined"}
            disabled={!data || data.status === "unconfigured" || (data.windows && !data.windows.includes(key))} onClick={() => changeWindow(key)}>{label}</Button>
        ))}
      </Stack>
      <Typography variant="body2">Render · {data?.status || "Unknown"} · {when(data?.observed_at)}</Typography>
      {data?.windows && !data.windows.includes("30d") && <Typography variant="body2">30-day provider history requires a supported plan. Local history is available on Overview.</Typography>}
      {data?.status !== "available" && <Alert severity="info">
        {data?.status === "unconfigured" ? "Configure the read-only monitoring identity to retrieve provider data."
          : data?.status === "loading" ? "Collecting provider samples. Refresh to check progress."
          : "Some measurements are unavailable or stale. Check the source and permissions."}
      </Alert>}
      {!!data?.missing?.length && <Typography variant="body2">Unavailable · {data.missing.join(", ")}</Typography>}
      <Paper variant="outlined" sx={{ ...panel, p: 0, overflowX: "auto" }}>
        <Table size="small" aria-label="Infrastructure services" sx={{
          "& td, & th": { py: 1.4, px: 1.2, fontSize: 14, color: "#263f54" },
          "& th": { fontWeight: 650, bgcolor: "#f1f5f8" },
          "@media (max-width: 1120px)": {
            "&, & tbody": { display: "block" }, "& thead": { display: "none" },
            "& tbody tr": { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", borderBottom: "1px solid #dde5eb", p: 1 },
            "& td": { display: "block", border: 0, overflowWrap: "anywhere", py: 0.75 },
            "& td:first-of-type": { gridColumn: "1 / -1" },
            "& td[data-label]::before": { content: "attr(data-label)", display: "block", fontSize: 12, color: "#4d6478" },
          },
        }}>
          <TableHead><TableRow>
            {["Service", "Status", "Region", "Plan", "Memory", "CPU", "Restarts", "Last deployment", "Monthly", "Sample"].map(x => <TableCell key={x}>{x}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>{services.map(service => {
            const Icon = ["schedulaa-prod", "schedulaa-redis"].includes(service.name) ? StorageOutlined :
              /worker|beat|scanner/.test(service.name) ? SettingsOutlined : /web|frontend|marketing/.test(service.name) ? LanguageOutlined : DnsOutlined;
            const limit = service.memory_limit;
            const ratio = limit && service.memory != null ? 100 * service.memory / limit : null;
            const state = data.status === "stale" ? "Stale" : data.status === "unavailable" ? "Monitoring unavailable" :
              service.status === "suspended" ? "Suspended" : incidents.some(x => x.service === service.name) ? "Degraded" :
              service.status === "enabled" ? "Enabled" : service.status || "Unknown";
            const cost = costs?.services?.[service.name];
            const sample = service.memory_at || service.cpu_at;
            return <TableRow key={service.name} hover>
              <TableCell><Button size="small" startIcon={<Icon />} onClick={() => setSelected(service.name)}
                sx={{ textTransform: "none", textAlign: "left", color: "#a33e0e", fontWeight: 650, fontSize: 14 }}>{service.label}</Button></TableCell>
              <TableCell data-label="Status" sx={{ textTransform: "capitalize" }}>{state}</TableCell>
              <TableCell data-label="Region">{service.region || "Unknown"}</TableCell>
              <TableCell data-label="Plan">{service.plan || "Unknown"}</TableCell>
              <TableCell data-label="Memory">
                {percent(service.memory, limit)}
                {ratio != null && <Box role="meter" aria-label={service.label + " memory"} aria-valuemin={0}
                  aria-valuemax={100} aria-valuenow={Math.min(100, ratio)} sx={{ height: 5, width: 74, mt: 0.5, bgcolor: "#e5ebf0", borderRadius: 3 }}>
                  <Box sx={{ height: "100%", bgcolor: ratio >= 85 ? "#b82736" : "#237b73", borderRadius: 3, width: Math.min(100, ratio) + "%" }} />
                </Box>}
              </TableCell>
              <TableCell data-label="CPU">{percent(service.cpu, service.cpu_limit)}</TableCell>
              <TableCell data-label="Restarts">{value(service.restarts)}</TableCell>
              <TableCell data-label="Last deployment">{when(service.deployed_at)}</TableCell>
              <TableCell data-label="Monthly">{cost == null ? "Unknown" : "USD " + cost.toFixed(2)}</TableCell>
              <TableCell data-label="Sample">{sample ? when(sample) : "Unknown"}</TableCell>
            </TableRow>;
          })}</TableBody>
        </Table>
      </Paper>
      {current && <Detail service={current} range={window} close={() => setSelected(null)} />}
    </Stack>
  );
}

export function Experience({ data, infrastructure, series, range }) {
  const api = data?.http?.api;
  const renderer = infrastructure?.services?.find(s => s.name === "scheduling-tenant-web-next");
  return (
    <Stack spacing={2}>
      <Metrics items={[
        ["Confirmations submitted · 24h", value(data?.submitted_confirmations)],
        ["Confirmations needing review", value(data?.confirmation_attention)],
        ["Delayed confirmations", value(data?.delayed_confirmations)],
        ["Email failures · 24h", value(data?.failed_email)],
        ["Oldest pending confirmation", unit(data?.oldest_confirmation_seconds, "s")],
        ["Reminders queued · 24h", value(data?.reminders_queued)],
        ["Reminder windows missed · 24h", value(data?.reminders_expired)],
        ["Calendar sync failures · 24h", value(data?.calendar_failures)],
        ["Payment webhook HTTP 5xx", value(data?.payment_errors)],
        ["Payment webhook requests", value(data?.http?.payment_webhook?.requests)],
        ["Booking HTTP 2xx", value(data?.http?.booking_outcomes?.success)],
        ["Booking HTTP 4xx", value(data?.http?.booking_outcomes?.client_errors)],
        ["Booking HTTP 5xx", value(data?.http?.booking?.errors)],
        ["API p95", unit(api?.p95_ms, "ms")],
        ["Requests sampled", value(api?.requests)],
        ["Affected tenants in checks", value(data?.affected_tenants)],
        ["Tenant renderer", renderer?.status || "Unknown"],
        ["Renderer requests · selected window", value(renderer?.http_requests)],
        ["Public website sample", data?.site?.status || "Unknown"],
      ]} />
      <Panel title="Endpoint latency" note="HTTP responses · up to 500 per reporting process in 15 minutes">
        <Trend points={series} range={range} label="Local API p95 latency" lines={[["api_ms", "API p95", "ms"]]} />
        <Typography variant="body2" sx={{ mt: 1 }}>{data?.http?.processes ? data.http.processes + " reporting processes · " + (data.http.complete_window ? "15-minute sample" : "Insufficient history for zero counts") : "Shared sample unavailable"} · HTTP 2xx indicates a successful response. HTTP 4xx includes validation and access errors. HTTP 5xx indicates a server failure. Confirmed booking outcomes require transaction evidence.</Typography>
      </Panel>
      <Panel title="Published website checks" note="Approved domain sample · TLS and HTTP checks only">
        {data?.site?.sites?.length ? data.site.sites.map(site => <Stack key={site.company} gap={0.5} sx={{ mt: 1 }}>
          <Typography fontWeight={600}>Business {site.company} · {when(data.site.observed_at)}</Typography>
          <Typography variant="body2">Homepage {site.home.status} · TLS {site.home.tls} · Content {site.home.content || "Unknown"}</Typography>
          <Typography variant="body2">Booking {site.booking?.status || "Unknown"} · {site.cdn ? "CDN media" : "Media"} {site.media?.status || "Unknown"}</Typography>
          <Button component={Link} to={`/admin/tenants/${site.company}`} sx={{ alignSelf: "start" }}>Client 360</Button>
        </Stack>) : <Typography variant="body2">No approved website sample is available.</Typography>}
      </Panel>
      {data?.operations_capped && <Alert severity="warning">Sample limit reached. Some totals are unknown.</Alert>}
      {!!data?.investigate?.length && <Stack direction="row" gap={1} flexWrap="wrap">
        {data.investigate.map(id => <Button key={id} component={Link} to={`/admin/tenants/${id}`}>Client 360 · {id}</Button>)}
      </Stack>}
    </Stack>
  );
}

export function Costs({ data, services, at, editable }) {
  const [currency, select] = useState("USD");
  const multiplier = currency === "USD" ? 1 : data?.cad_per_usd;
  const money = n => n == null || !multiplier ? "Unknown" : `${currency} ${(n * multiplier).toFixed(2)}`;
  if (data?.source === "restricted") return <Alert severity="info">Hosting and subscription figures require platform owner access.</Alert>;
  const allocation = services.map(s => ({ name: s.label, value: data?.services?.[s.name] == null ? null : data.services[s.name] * multiplier }));
  const complete = allocation.length && data?.fixed > 0 && multiplier && allocation.every(x => Number.isFinite(x.value));
  const months = (data?.history || []).map(row => ({ at: row.month,
    mrr: row.mrr == null || !multiplier ? null : row.mrr * multiplier,
    actual: row.actual == null || !multiplier ? null : row.actual * multiplier,
    forecast: row.forecast == null || !multiplier ? null : row.forecast * multiplier }));
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2">{data?.month || "Current month"} · {data?.source === "manual_estimate" ? "Configured estimates" : "No billing inputs configured"}</Typography>
        <Select size="small" inputProps={{ "aria-label": "Display currency" }} value={currency} onChange={e => select(e.target.value)}>
          <MenuItem value="USD">USD</MenuItem><MenuItem value="CAD" disabled={!data?.cad_per_usd && data?.mrr_cad == null}>CAD</MenuItem>
        </Select>
      </Stack>
      <Summary items={[
        ["Monthly recurring revenue", currency === "CAD" && data?.mrr_cad != null ? "CAD " + data.mrr_cad.toFixed(2) : money(data?.mrr),
          data?.revenue_status === "available" ? "Paid recurring subscriptions" : data?.revenue_status?.replaceAll("_", " ") || "Revenue unavailable", TrendingUpOutlined],
        ["Monthly infrastructure expense", money(data?.forecast), "Estimated month-end bill", PaymentsOutlined],
        [data?.surplus == null ? "Hosting balance" : data.surplus < 0 ? "Hosting deficit" : "Hosting surplus", money(data?.surplus), "Recurring revenue less hosting", AccountBalanceWalletOutlined],
        ["Paying businesses", value(data?.paying_tenants), data?.tenant_source?.replaceAll("_", " ") || "Unknown source", BusinessOutlined],
      ]} />
      <Typography variant="body2">{when(at)} · {data?.cad_per_usd ? "1 USD = " + data.cad_per_usd + " CAD" : "Exchange rate unavailable"} · {data?.fx_date && "Bank of Canada " + data.fx_date + " · " + data.fx_status + " · "}Subscription check {when(data?.revenue_at)}. One-time purchases and payment volume excluded.</Typography>
      <Box sx={grid}>
        <Panel title="Fixed service allocation" note={currency + " per month"}>
          {complete ? <Box sx={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={allocation} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="82%" isAnimationActive={false}>
                {allocation.map((row,i) => <Cell key={row.name} fill={colors[i % colors.length]} />)}
              </Pie><Tooltip formatter={n => currency + " " + n.toFixed(2)} /></PieChart>
            </ResponsiveContainer>
          </Box> : <Typography sx={{ py: 3 }}>Complete service estimates are required.</Typography>}
        </Panel>
        <Panel title="Revenue and hosting" note="Monthly snapshots · current month is a projection">
          <Trend points={months} month label="Recurring revenue and hosting costs" lines={[["mrr", "Recurring revenue", currency], ["forecast", "Estimated hosting", currency], ["actual", "Owner-entered invoice", currency]]} />
        </Panel>
      </Box>
      <Panel title="Hosting economics">
        <Metrics items={[
          ["Fixed costs", money(data?.fixed)], [data?.variable_source === "monthly_budget" ? "Variable monthly budget" : "Variable · month to date", money(data?.variable)],
          [data?.prior_source === "owner_invoice" ? "Prior month · actual invoice" : "Prior month · estimate", money(data?.prior)], ["Change from prior month", money(data?.forecast == null || data?.prior == null ? null : data.forecast - data.prior)],
          ["Cost per paying business", money(data?.per_tenant)], ["Break-even MRR", money(data?.break_even_mrr)],
          ["Businesses at current average", value(data?.break_even_tenants)],
          ["Additional businesses required", value(data?.additional_tenants)],
        ]} />
      </Panel>
      <Paper variant="outlined" sx={{ bgcolor: "#fff", backgroundImage: "none" }}>
        <Table size="small" aria-label="Fixed cost by service"><TableHead><TableRow>
          <TableCell>Service</TableCell><TableCell align="right">Monthly fixed estimate</TableCell>
        </TableRow></TableHead><TableBody>
          {services.map(s => <TableRow key={s.name}><TableCell>{s.label}</TableCell>
            <TableCell align="right">{money(data?.services?.[s.name])}</TableCell>
          </TableRow>)}
        </TableBody></Table>
      </Paper>
      {editable && data && <FinanceSettings data={data} />}
      <Typography variant="body2">Verified savings are unavailable. Review duplicate builds and public asset bandwidth. Confirm Chatbot and AI SDR usage before any capacity decision.</Typography>
    </Stack>
  );
}

export function Incidents({ data }) {
  return (
    <Stack spacing={2}>
      <Typography variant="body2">Shared incident history · Active incidents first, followed by up to 100 resolved incidents.</Typography>
      {data.map(x => (
        <Paper variant="outlined" key={x.code + x.first} sx={{ p: 2, bgcolor: "#fff", backgroundImage: "none" }}>
          <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
            <Chip size="small" label={x.resolved ? "Resolved" : x.severity} color={x.resolved ? "default" : x.severity === "critical" ? "error" : "warning"} />
            <Typography fontWeight={600}>{x.service}</Typography>
            <Typography variant="body2">Notification {x.notification?.replaceAll("_", " ") || "Unknown"}</Typography>
          </Stack>
          <Typography>{x.detail}</Typography>
          <Typography variant="body2">First {when(x.first)} · Last {when(x.last)} · {x.duration_seconds}s</Typography>
          {x.resolved && <Typography variant="body2">Resolved {when(x.resolved)}</Typography>}
          <Typography variant="body2">{x.impact}</Typography>
          <Typography variant="body2">{x.action}</Typography>
        </Paper>
      ))}
    </Stack>
  );
}
