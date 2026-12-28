import React from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import MonitorHeartOutlined from "@mui/icons-material/MonitorHeartOutlined";
import ReportProblemOutlined from "@mui/icons-material/ReportProblemOutlined";
import PaymentsOutlined from "@mui/icons-material/PaymentsOutlined";
import BusinessOutlined from "@mui/icons-material/BusinessOutlined";
import { Panel, Summary, Trend, grid } from "./PlatformHealthCharts";
import { value, when } from "./PlatformHealthDetails";

export function Overview({ snapshot, active, incidentAvailable, status, email, changeTab, range }) {
  const experience = snapshot?.experience || {};
  const costs = snapshot?.costs;
  const tone = { Critical: "#b82736", Degraded: "#a8530e", Healthy: "#117352", "Core services healthy": "#385a7a" }[status] || "#54687c";
  const incidents = [...active, ...(snapshot?.incidents || []).filter(x => x.resolved)].slice(0, 3);
  const services = [
    ["Worker", snapshot?.jobs?.worker?.status], ["Beat", snapshot?.jobs?.beat?.status],
    ["Database", snapshot?.database], ["Redis", snapshot?.redis],
  ];
  const metrics = [
    ["Delayed confirmations", value(experience.delayed_confirmations)],
    ["Email processing", email], ["Calendar failures · 24h", value(experience.calendar_failures)],
    ["API p95 · sampled", experience.http?.api?.p95_ms == null ? "Unknown" : experience.http.api.p95_ms + " ms"],
  ];
  const detail = costs?.source === "restricted" ? "Owner access required" :
    costs?.forecast == null ? "Billing inputs required" : "Estimated month-end bill";
  return <Stack spacing={2}>
    <Summary items={[
      ["Platform Status", status, status === "Core services healthy" ? "Infrastructure monitoring incomplete" :
        status === "Unknown" ? "Incomplete monitoring" : status === "Unavailable" ? "Check connection and collector" : "Latest operational checks", MonitorHeartOutlined, tone],
      ["Active Incidents", incidentAvailable ? active.length : "Unknown",
        active.length ? active[0].service : incidentAvailable ? "Shared incident history" : "Current count unavailable", ReportProblemOutlined, active.length ? tone : "#43596d"],
      ["Monthly Hosting Expense", costs?.forecast == null ? "Unknown" : "USD " + costs.forecast.toFixed(2), detail, PaymentsOutlined],
      ["Affected Businesses", value(experience.affected_tenants), "Email, confirmation and calendar checks", BusinessOutlined, "#385a7a"],
    ]} />
    {active.length > 0 && <Box sx={{ px: 2, py: 1.5, borderLeft: "4px solid " + tone, bgcolor: "#fff", borderRadius: 1 }}>
      <Typography fontWeight={650} color={tone}>{active[0].service} · {active[0].detail}</Typography>
      <Typography variant="body2">{active[0].action}</Typography>
    </Box>}
    <Box sx={grid}>
      <Panel title="Infrastructure performance" note="Operational Worker memory · percentage of allocation">
        <Trend range={range} label="Worker memory utilization" points={snapshot?.series} lines={[["memory_pct", "Memory", "%"]]} />
      </Panel>
      <Panel title="Communication processing" note="Outbox depth and rolling 24-hour mean provider acceptance">
        <Trend range={range} label="Pending messages and provider acceptance" points={snapshot?.series}
          lines={[["pending", "Pending", "messages"], ["processing", "Processing", "messages"], ["acceptance", "Acceptance", "s"]]} />
      </Panel>
      {[["Service health", services, 1], ["Customer experience", metrics, 4]].map(([title, list, tab]) =>
        <Panel key={title} title={title}>
          {list.map(([name, current]) => <Stack key={name} direction="row" justifyContent="space-between" gap={1}
            sx={{ py: 1, borderBottom: "1px solid #edf0f3" }}>
            <Typography fontSize={14}>{name}</Typography>
            <Typography fontSize={14} fontWeight={600} sx={{ textTransform: tab === 1 ? "capitalize" : "none" }}>{current || "Unknown"}</Typography>
          </Stack>)}
          <Button onClick={() => changeTab(tab)} sx={{ mt: 1, textTransform: "none", color: "#aa3e0e" }}>View {tab === 1 ? "infrastructure" : "customer experience"}</Button>
        </Panel>)}
    </Box>
    <Panel title="Recent incidents">
      {incidents.length ? incidents.map(x => <Stack key={x.id || x.code + x.first} sx={{ py: 1, borderBottom: "1px solid #edf0f3" }}>
        <Typography fontWeight={600}>{x.service} · {x.resolved ? "Resolved" : x.severity}</Typography>
        <Typography variant="body2">{x.detail} · {when(x.last)}</Typography>
      </Stack>) : <Typography sx={{ mt: 1 }} variant="body2">{incidentAvailable ? "No incidents in the retained history." : "Incident status unavailable."}</Typography>}
      <Button sx={{ mt: 1, textTransform: "none", color: "#aa3e0e" }} onClick={() => changeTab(6)}>View incidents</Button>
    </Panel>
  </Stack>;
}
