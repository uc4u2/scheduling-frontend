import React, { useState } from "react";
import {
  Alert, Box, Button, Chip, Drawer, IconButton, MenuItem, Paper, Select, Stack,
  Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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

function Detail({ service, close }) {
  const [metric, setMetric] = useState("memory");
  const points = service.series.map(p => ({ at: p.at, memory: p.memory == null ? null : p.memory / 1048576, cpu: p.cpu }));
  const chart = points.filter(p => p[metric] != null).length >= 2;
  return (
    <Drawer anchor="right" open onClose={close} PaperProps={{ sx: { width: "min(560px, 100vw)", bgcolor: "#fff", backgroundImage: "none" } }}>
      <Stack sx={{ p: 3, color: "#183447" }} spacing={2}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="h6">{service.label}</Typography>
          <IconButton aria-label="Close service details" onClick={close}><CloseIcon /></IconButton>
        </Stack>
        <Typography variant="body2">{service.name} · {service.region || "Region unknown"} · {service.plan || "Plan unknown"}</Typography>
        <Metrics items={[
          ["Instance state", service.status], ["Last deployment", service.deployment || "Unknown"],
          ["Live revision", service.revision || "Unknown"], ["Deployed", when(service.deployed_at)],
          ["Memory", mib(service.memory)], ["Allocation", mib(service.memory_limit)],
          ["Peak in window", mib(service.peak_memory)], ["Headroom", mib(service.headroom)],
          ["CPU", percent(service.cpu, service.cpu_limit)], ["Storage used", mib(service.disk)],
          ["Storage limit", mib(service.disk_limit)], ["Database connections", value(service.connections)],
          ["Restarts", value(service.restarts)], ["Memory-limit exits", value(service.oom)],
        ]} />
        <Select value={metric} onChange={e => setMetric(e.target.value)} size="small" inputProps={{ "aria-label": "Chart metric" }}>
          <MenuItem value="memory">Memory · MiB</MenuItem><MenuItem value="cpu">CPU · cores</MenuItem>
        </Select>
        {chart ? (
          <Box sx={{ height: 225, minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ right: 12 }}>
                <CartesianGrid stroke="#e8edf1" vertical={false} />
                <XAxis dataKey="at" minTickGap={50} tickFormatter={at => formatDateTimeInTz(at, getUserTimezone(), { hour:"2-digit", minute:"2-digit" })} />
                <YAxis width={48} />
                <Tooltip labelFormatter={when} formatter={v => [Number(v).toFixed(2), metric === "memory" ? "MiB" : "CPU cores"]} />
                <Line dataKey={metric} stroke="#e96523" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        ) : <Typography variant="body2">Insufficient samples for this chart.</Typography>}
        {service.events.map(event => <Alert key={event.at + event.kind} severity="warning">{event.kind.replaceAll("_", " ")} · {when(event.at)}</Alert>)}
      </Stack>
    </Drawer>
  );
}

export function Infrastructure({ data, window, changeWindow }) {
  const [selected, setSelected] = useState(null);
  const services = data?.services || [];
  const current = services.find(s => s.name === selected);
  return (
    <Stack spacing={2}>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        {Object.entries({ "1h":"1 hour", "24h":"24 hours", "7d":"7 days", "30d":"30 days" }).map(([key, label]) => (
          <Button key={key} size="small" variant={key === window ? "contained" : "outlined"}
            disabled={!data || data.status === "unconfigured"} onClick={() => changeWindow(key)}>{label}</Button>
        ))}
      </Stack>
      <Typography variant="body2">Render · {data?.status || "Unknown"} · {when(data?.observed_at)}</Typography>
      {data?.status !== "available" && <Alert severity="info">
        {data?.status === "unconfigured" ? "Configure the read-only monitoring identity to retrieve provider data."
          : data?.status === "loading" ? "Collecting provider samples. Refresh to check progress."
          : "Some measurements are unavailable or stale. Check the source and permissions."}
      </Alert>}
      {!!data?.missing?.length && <Typography variant="body2">Unavailable · {data.missing.join(", ")}</Typography>}
      <Paper variant="outlined" sx={{ overflowX: "auto", bgcolor: "#fff", backgroundImage: "none" }}>
        <Table size="small" aria-label="Infrastructure services">
          <TableHead><TableRow>
            {["Service", "State", "Region", "Plan", "Memory", "CPU", "Deployment"].map(x => <TableCell key={x}>{x}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>{services.map(service => (
            <TableRow key={service.name}>
              <TableCell><Button size="small" onClick={() => setSelected(service.name)} sx={{ textTransform: "none", textAlign: "left", color: "#ad430f" }}>{service.label}</Button></TableCell>
              <TableCell>{service.status}</TableCell><TableCell>{service.region || "Unknown"}</TableCell>
              <TableCell>{service.plan || "Unknown"}</TableCell>
              <TableCell>{percent(service.memory, service.memory_limit)}</TableCell>
              <TableCell>{percent(service.cpu, service.cpu_limit)}</TableCell>
              <TableCell>{service.deployment || "Unknown"}</TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
      </Paper>
      {current && <Detail service={current} close={() => setSelected(null)} />}
    </Stack>
  );
}

export function Experience({ data, infrastructure }) {
  const api = data?.http?.api;
  const renderer = infrastructure?.services?.find(s => s.name === "scheduling-tenant-web-next");
  return (
    <Stack spacing={2}>
      <Metrics items={[
        ["Delayed confirmations", value(data?.delayed_confirmations)],
        ["Oldest pending confirmation", unit(data?.oldest_confirmation_seconds, "s")],
        ["Reminders queued · 24h", value(data?.reminders_queued)],
        ["Reminder windows missed · 24h", value(data?.reminders_expired)],
        ["Calendar sync failures · 24h", value(data?.calendar_failures)],
        ["Payment webhook HTTP 5xx", value(data?.payment_errors)],
        ["Booking HTTP 5xx", value(data?.http?.booking?.errors)],
        ["API p95", unit(api?.p95_ms, "ms")],
        ["Requests sampled", value(api?.requests)],
        ["Affected tenants in checks", value(data?.affected_tenants)],
        ["Tenant renderer", renderer?.status || "Unknown"],
        ["Renderer requests · selected window", value(renderer?.http_requests)],
        ["Public website sample", data?.site?.status || "Unknown"],
      ]} />
      <Typography variant="body2">HTTP measurements cover up to 500 requests on this process in the last 15 minutes. The optional public sample covers one configured site. Renderer status alone cannot establish tenant website availability.</Typography>
      {data?.operations_capped && <Alert severity="warning">Sample limit reached. Some totals are unknown.</Alert>}
      {!!data?.investigate?.length && <Stack direction="row" gap={1} flexWrap="wrap">
        {data.investigate.map(id => <Button key={id} component={Link} to={`/admin/tenants/${id}`}>Client 360 · {id}</Button>)}
      </Stack>}
    </Stack>
  );
}

export function Costs({ data, services }) {
  const [currency, select] = useState("USD");
  const multiplier = currency === "USD" ? 1 : data?.cad_per_usd;
  const money = n => n == null || !multiplier ? "Unknown" : `${currency} ${(n * multiplier).toFixed(2)}`;
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2">{data?.month || "Current month"} · {data?.source === "manual_estimate" ? "Configured estimates" : "No billing inputs configured"}</Typography>
        <Select size="small" inputProps={{ "aria-label": "Display currency" }} value={currency} onChange={e => select(e.target.value)}>
          <MenuItem value="USD">USD</MenuItem><MenuItem value="CAD" disabled={!data?.cad_per_usd}>CAD</MenuItem>
        </Select>
      </Stack>
      <Metrics items={[
        ["Monthly fixed costs", money(data?.fixed)], ["Variable · month to date", money(data?.variable)],
        ["Estimated month-end bill", money(data?.forecast)], ["Prior month", money(data?.prior)],
        ["Paying tenants", value(data?.paying_tenants)], ["Recurring revenue", money(data?.mrr)],
        ["Hosting per paying tenant", money(data?.per_tenant)],
        ["Hosting surplus / deficit", money(data?.surplus)], ["Hosting break-even MRR", money(data?.break_even_mrr)],
        ["Break-even tenants at current average", value(data?.break_even_tenants)],
      ]} />
      <Typography variant="body2">Recurring subscription revenue excludes one-time purchases. Hosting surplus covers infrastructure only. Tenant count source · {data?.tenant_source || "unknown"}</Typography>
      <Paper variant="outlined" sx={{ bgcolor: "#fff", backgroundImage: "none" }}>
        <Table size="small" aria-label="Fixed cost by service"><TableHead><TableRow>
          <TableCell>Service</TableCell><TableCell align="right">Monthly fixed estimate</TableCell>
        </TableRow></TableHead><TableBody>
          {services.map(s => <TableRow key={s.name}><TableCell>{s.label}</TableCell>
            <TableCell align="right">{money(data?.services?.[s.name])}</TableCell>
          </TableRow>)}
        </TableBody></Table>
      </Paper>
      <Typography variant="body2">Review idle service usage, duplicate builds and public asset bandwidth against measured demand before changing capacity.</Typography>
    </Stack>
  );
}

export function Incidents({ data }) {
  return (
    <Stack spacing={2}>
      <Typography variant="body2">Local web process · Resolved history resets when this process restarts.</Typography>
      {data.map(x => (
        <Paper variant="outlined" key={x.code + x.first} sx={{ p: 2, bgcolor: "#fff", backgroundImage: "none" }}>
          <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
            <Chip size="small" label={x.resolved ? "Resolved" : x.severity} color={x.resolved ? "default" : x.severity === "critical" ? "error" : "warning"} />
            <Typography fontWeight={600}>{x.service}</Typography>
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
