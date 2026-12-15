import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Drawer,
  Grid,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from "@mui/material";
import TimelineIcon from "@mui/icons-material/Timeline";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ArticleIcon from "@mui/icons-material/Article";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { wb } from "../../../utils/api";
import {
  DATE_RANGES,
  WEBSITE_ANALYTICS_HELP,
  analyticsChangeLabel,
  analyticsDraftPayload,
  formatDuration,
  formatRelative,
} from "./websiteAnalyticsCopy";

const EMPTY_REPORT = {
  status: "Not configured",
  notice: "These statistics include visits from people who allow analytics.",
  overview: {
    page_views: 0,
    sessions: 0,
    page_views_change: null,
    sessions_change: null,
    live_visitors: 0,
    average_duration_seconds: null,
    average_duration_change: null,
  },
  trends: [],
  live_visitors: [],
  traffic_sources: [],
  devices: [],
  pages: [],
  draft_enabled: false,
  published_enabled: false,
  draft_status: "Off",
  published_status: "Off",
  timezone: "America/Toronto",
  range: "30",
  completeness_note: null,
};

export default function WebsiteAnalyticsView({ initialReport = null, initialError = "", initialDenied = false }) {
  const [report, setReport] = useState(initialReport);
  const [loading, setLoading] = useState(initialReport == null && !initialError && !initialDenied);
  const [error, setError] = useState(initialError);
  const [denied, setDenied] = useState(initialDenied);
  const [tab, setTab] = useState(0);
  const [range, setRange] = useState(initialReport?.range || "30");
  const [enabled, setEnabled] = useState(Boolean(initialReport?.draft_enabled));
  const [saving, setSaving] = useState(false);
  const [help, setHelp] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const tabsAction = useRef(null);

  useEffect(() => {
    if (initialReport || initialError || initialDenied) return undefined;
    let stopped = false;
    let timer = 0;
    const load = () => {
      if (stopped || document.visibilityState === "hidden") return;
      api.get(`/api/manager/website-analytics?range=${range}`)
        .then((response) => {
          if (stopped) return;
          setReport(response.data);
          setEnabled(Boolean(response.data?.draft_enabled));
          setLoading(false);
          setError("");
        })
        .catch((err) => {
          if (stopped) return;
          setLoading(false);
          if (err?.response?.status === 403) setDenied(true);
          else setError("Website analytics could not be loaded.");
        });
    };
    const start = () => {
      window.clearInterval(timer);
      if (document.visibilityState === "hidden") return;
      load();
      timer = window.setInterval(load, 60000);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        window.clearInterval(timer);
        timer = 0;
        return;
      }
      start();
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [initialDenied, initialError, initialReport, range]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => tabsAction.current?.updateIndicator?.());
    return () => window.cancelAnimationFrame(frame);
  }, [tab]);

  async function saveDraft() {
    setSaving(true);
    try {
      await wb.saveSettings(null, analyticsDraftPayload(enabled), { publish: false, draftOnly: true });
      setReport((current) => ({
        ...(current || EMPTY_REPORT),
        status: enabled ? "Draft saved" : "Turned off",
        draft_enabled: enabled,
        draft_status: enabled ? "On" : "Off",
      }));
    } catch {
      setError("The draft could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const data = report || EMPTY_REPORT;
  const status = data.status || "Not configured";
  const overview = data.overview || EMPTY_REPORT.overview;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }} data-website-analytics>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ md: "center" }}>
        <Box>
          <Typography variant="h5">Website Analytics</Typography>
          <Typography variant="body2" color="text.secondary">{data.notice}</Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Chip color={overview.live_visitors ? "success" : "default"} label={`${overview.live_visitors || 0} live`} data-live-count />
          <Select
            size="small"
            value={range}
            data-analytics-range
            inputProps={{ "aria-label": "Date range" }}
            onChange={(event) => setRange(event.target.value)}
          >
            {DATE_RANGES.map((item) => <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>)}
          </Select>
          <Button variant="outlined" onClick={() => setSettingsOpen(true)}>Settings</Button>
          <Button onClick={() => setHelp(true)}>Help</Button>
        </Stack>
      </Stack>

      {loading ? <Skeleton variant="rounded" height={240} sx={{ mt: 3 }} /> : null}
      {denied ? <Alert severity="warning" sx={{ mt: 3 }}>You do not have access to website analytics for this business.</Alert> : null}
      {error ? <Alert severity="error" sx={{ mt: 3 }}>{error}</Alert> : null}
      {data.completeness_note ? <Alert severity="info" sx={{ mt: 2 }}>{data.completeness_note}</Alert> : null}
      {!loading && !denied && !error && status !== "Active" ? (
        <Alert severity="info" sx={{ mt: 2 }} action={<Button color="inherit" size="small" onClick={() => setSettingsOpen(true)}>Settings</Button>}>
          {status === "Not configured" || status === "Turned off"
            ? "Website analytics is off. Open Settings to save a draft. Live counts stay off until it is published and visitors allow analytics."
            : status === "Pending activation"
              ? "You can configure and preview your settings now. Live analytics is not yet active."
              : "A draft is saved. Publish the website when you want visitors to be asked."}
        </Alert>
      ) : null}

      {!loading && !denied && !error ? (
        <Box sx={{ mt: 2 }}>
          <Tabs
            value={tab}
            onChange={(_event, value) => setTab(value)}
            variant="scrollable"
            scrollButtons={false}
            action={tabsAction}
            indicatorColor="primary"
            textColor="primary"
            TabIndicatorProps={{ sx: { height: 2 } }}
          >
            <Tab label="Overview" />
            <Tab label="Live Visitors" />
            <Tab label="Traffic Sources" />
            <Tab label="Pages" />
          </Tabs>
          {tab === 0 ? <Overview data={data} /> : null}
          {tab === 1 ? <LiveVisitors visitors={data.live_visitors || []} onOpen={setSelected} /> : null}
          {tab === 2 ? <Sources rows={data.traffic_sources || []} /> : null}
          {tab === 3 ? <Pages rows={data.pages || []} /> : null}
        </Box>
      ) : null}

      <Drawer anchor="right" open={settingsOpen} onClose={() => setSettingsOpen(false)}>
        <Box sx={{ p: 2, width: { xs: "100vw", sm: 380 } }} data-website-analytics-settings>
          <Typography variant="h6">Settings</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Status: {status}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>Draft: {data.draft_status || (data.draft_enabled ? "On" : "Off")}</Typography>
          <Typography variant="body2">Published: {data.published_status || (data.published_enabled ? "On" : "Off")}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Saving a draft does not publish the website.</Typography>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 2 }}>
            <Switch
              color="primary"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              inputProps={{ "aria-label": "Enable website analytics" }}
            />
            <Box>
              <Typography>Enable website analytics</Typography>
              <Typography variant="body2" color="text.secondary">Visitors are asked before any visit is counted.</Typography>
            </Box>
          </Stack>
          <Button variant="contained" sx={{ mt: 2 }} disabled={saving} onClick={saveDraft}>Save draft</Button>
        </Box>
      </Drawer>

      <Drawer anchor="right" open={Boolean(selected)} onClose={() => setSelected(null)}>
        <Box sx={{ p: 2, width: { xs: "100vw", sm: 360 } }} data-live-visitor-drawer>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h6">{selected?.label}</Typography>
            <Chip size="small" color="success" label="Live" />
          </Stack>
          <Typography variant="body2" color="text.secondary">{selected ? `${selected.source} / ${selected.channel} · ${selected.device}` : ""}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>On the site for {formatDuration(selected?.duration_seconds)}</Typography>
          <Typography variant="subtitle2" sx={{ mt: 2 }}>Journey</Typography>
          {(selected?.journey || []).map((step, index) => (
            <Typography key={`${step.category}-${index}`} variant="body2" sx={{ mt: 1 }}>
              {step.category} · {formatRelative(step.relative_seconds)}
            </Typography>
          ))}
        </Box>
      </Drawer>

      <Drawer anchor="right" open={help} onClose={() => setHelp(false)}>
        <Box sx={{ p: 2, width: { xs: "100vw", sm: 420 } }} data-website-analytics-help>
          <Typography variant="h6">Website analytics help</Typography>
          {WEBSITE_ANALYTICS_HELP.map((item) => (
            <Box key={item.title} sx={{ mt: 2 }}>
              <Typography variant="subtitle2">{item.title}</Typography>
              <Typography variant="body2">{item.body}</Typography>
            </Box>
          ))}
          <Button sx={{ mt: 2 }} onClick={() => setHelp(false)}>Close</Button>
        </Box>
      </Drawer>
    </Box>
  );
}

function Overview({ data }) {
  const overview = data.overview || {};
  const empty = !overview.page_views && !overview.sessions && !overview.live_visitors;
  return (
    <Box sx={{ mt: 2 }} data-analytics-overview>
      <Typography variant="body2" color="text.secondary">Times use {data.timezone}.</Typography>
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Kpi label="Live visitors" value={overview.live_visitors || 0} icon={overview.live_visitors ? <VisibilityIcon fontSize="small" /> : null} hint="Right now" />
        <Kpi label="Sessions" value={overview.sessions || 0} change={overview.sessions_change} icon={overview.sessions ? <TimelineIcon fontSize="small" /> : null} />
        <Kpi label="Page views" value={overview.page_views || 0} change={overview.page_views_change} icon={overview.page_views ? <ArticleIcon fontSize="small" /> : null} />
        <Kpi label="Average session duration" value={formatDuration(overview.average_duration_seconds)} change={overview.average_duration_change} icon={overview.average_duration_seconds ? <ScheduleIcon fontSize="small" /> : null} />
      </Grid>
      {empty ? <Typography sx={{ mt: 2 }}>No allowed visits in this period yet.</Typography> : null}
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }} data-analytics-trends>
        <Typography variant="subtitle1">Traffic trends</Typography>
        <Box sx={{ height: 260, mt: 1 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.trends || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} padding={{ left: 0, right: 0 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="sessions" name="Sessions" stroke="#1f6f8b" dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="page_views" name="Page views" stroke="#c47b2b" dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Paper>
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Grid item xs={12} md={6}><Sources rows={data.traffic_sources || []} compact /></Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2 }} data-analytics-devices>
            <Typography variant="subtitle1">Devices</Typography>
            {(data.devices || []).length ? (
              <Box sx={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.devices}>
                    <XAxis dataKey="device" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="sessions" name="Sessions" fill="#1f6f8b" isAnimationActive={false} minPointSize={4} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            ) : <Typography variant="body2" sx={{ mt: 1 }}>No device data in this period yet.</Typography>}
          </Paper>
        </Grid>
        <Grid item xs={12}><Pages rows={data.pages || []} /></Grid>
      </Grid>
    </Box>
  );
}

function Kpi({ label, value, change, icon, hint }) {
  const changeLabel = analyticsChangeLabel(change);
  const footnote = changeLabel ? `Compared with the previous period: ${changeLabel}` : (hint || "");
  return (
    <Grid item xs={12} sm={6} md={3} sx={{ display: "flex" }}>
      <Card variant="outlined" data-analytics-kpi={label} sx={{ width: "100%", height: "100%" }}>
        <CardContent sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minHeight: 24 }}>
            <Box sx={{ width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", color: "text.secondary", flexShrink: 0 }}>{icon}</Box>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
          </Stack>
          <Typography variant="h4" sx={{ mt: 1, lineHeight: 1.2 }}>{value}</Typography>
          <Typography variant="body2" color="text.secondary" data-analytics-change={changeLabel ? "true" : undefined} sx={{ mt: "auto", pt: 1, minHeight: 40 }}>
            {footnote || "\u00a0"}
          </Typography>
        </CardContent>
      </Card>
    </Grid>
  );
}

function LiveDot() {
  return <Box data-testid="live-indicator" data-live-indicator aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "success.main", flexShrink: 0 }} />;
}

function LiveVisitors({ visitors, onOpen }) {
  if (!visitors.length) return <Typography sx={{ mt: 2 }}>Nobody who allows analytics is on the site right now.</Typography>;
  return (
    <Box sx={{ mt: 2 }}>
      <Table size="small" data-live-visitors sx={{ display: { xs: "none", md: "table" } }}>
        <TableHead>
          <TableRow>
            <TableCell>Visitor</TableCell>
            <TableCell>Live</TableCell>
            <TableCell>Page</TableCell>
            <TableCell>Source</TableCell>
            <TableCell>Channel</TableCell>
            <TableCell>Device</TableCell>
            <TableCell>Duration</TableCell>
            <TableCell>Last activity</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {visitors.map((visitor) => (
            <TableRow key={visitor.label} hover onClick={() => onOpen(visitor)} sx={{ cursor: "pointer" }}>
              <TableCell>
                <Stack direction="row" spacing={1} alignItems="center">
                  {visitor.live ? <LiveDot /> : <Box sx={{ width: 8 }} />}
                  <span>{visitor.label}</span>
                </Stack>
              </TableCell>
              <TableCell>{visitor.live ? "Live" : ""}</TableCell>
              <TableCell>{visitor.page}</TableCell>
              <TableCell>{visitor.source}</TableCell>
              <TableCell>{visitor.channel}</TableCell>
              <TableCell>{visitor.device}</TableCell>
              <TableCell>{formatDuration(visitor.duration_seconds)}</TableCell>
              <TableCell>{formatRelative(visitor.last_activity_seconds)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Stack spacing={1} data-live-cards sx={{ display: { xs: "flex", md: "none" } }}>
        {visitors.map((visitor) => (
          <Paper key={visitor.label} variant="outlined" sx={{ p: 1.5 }} onClick={() => onOpen(visitor)}>
            <Stack direction="row" spacing={1} alignItems="center">
              {visitor.live ? <LiveDot /> : null}
              <Typography variant="subtitle2">{visitor.label}{visitor.live ? " · Live" : ""}</Typography>
            </Stack>
            <Typography variant="body2">{visitor.page} · {visitor.source} / {visitor.channel}</Typography>
            <Typography variant="body2">{visitor.device} · {formatDuration(visitor.duration_seconds)} · {formatRelative(visitor.last_activity_seconds)}</Typography>
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}

function Sources({ rows, compact = false }) {
  const [sort, setSort] = useState({ key: "sessions", direction: "desc" });
  const sorted = useSorted(rows, sort);
  return (
    <Paper variant="outlined" sx={{ p: 2, mt: compact ? 0 : 2 }} data-traffic-sources>
      <Typography variant="subtitle1">Traffic sources</Typography>
      {rows.length ? (
        <Box sx={{ height: 220, mt: 1 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}>
              <XAxis dataKey="label" interval={0} tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="sessions" name="Sessions" fill="#1f6f8b" isAnimationActive={false} minPointSize={8} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      ) : <Typography variant="body2" sx={{ mt: 1 }}>No traffic sources in this period yet.</Typography>}
      {rows.length ? <SortableTable rows={sorted} sort={sort} onSort={setSort} columns={SOURCE_COLUMNS} /> : null}
    </Paper>
  );
}

function Pages({ rows }) {
  const [sort, setSort] = useState({ key: "page_views", direction: "desc" });
  const sorted = useSorted(rows, sort);
  return (
    <Paper variant="outlined" sx={{ p: 2, mt: 2 }} data-analytics-pages>
      <Typography variant="subtitle1">Pages</Typography>
      {rows.length ? (
        <Box sx={{ height: 220, mt: 1 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}>
              <XAxis dataKey="category" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="page_views" name="Page views" fill="#1f6f8b" isAnimationActive={false} minPointSize={8} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      ) : <Typography variant="body2" sx={{ mt: 1 }}>No page categories in this period yet.</Typography>}
      {rows.length ? <SortableTable rows={sorted} sort={sort} onSort={setSort} columns={PAGE_COLUMNS} /> : null}
    </Paper>
  );
}

const SOURCE_COLUMNS = [
  { key: "source", label: "Source" },
  { key: "channel", label: "Channel" },
  { key: "sessions", label: "Sessions" },
  { key: "percent", label: "Percent", render: (row) => (row.percent == null ? "—" : `${row.percent}%`) },
  { key: "page_views", label: "Page views" },
  { key: "average_duration_seconds", label: "Average duration", render: (row) => formatDuration(row.average_duration_seconds) },
];

const PAGE_COLUMNS = [
  { key: "category", label: "Category" },
  { key: "page_views", label: "Page views" },
  { key: "sessions", label: "Sessions" },
  { key: "average_active_seconds", label: "Average active time", render: (row) => formatDuration(row.average_active_seconds) },
];

function SortableTable({ rows, columns, sort, onSort }) {
  return (
    <Table size="small" sx={{ mt: 1 }}>
      <TableHead>
        <TableRow>
          {columns.map((column) => (
            <TableCell key={column.key}>
              <Button size="small" onClick={() => onSort({
                key: column.key,
                direction: sort.key === column.key && sort.direction === "desc" ? "asc" : "desc",
              })}
              >
                {column.label}
              </Button>
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label || row.category || row.source + row.channel}>
            {columns.map((column) => (
              <TableCell key={column.key}>{column.render ? column.render(row) : row[column.key]}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function useSorted(rows, sort) {
  return useMemo(() => {
    const copy = [...rows];
    copy.sort((left, right) => {
      const a = left[sort.key];
      const b = right[sort.key];
      if (a == null && b == null) return 0;
      if (a == null) return 1;
      if (b == null) return -1;
      if (typeof a === "number" && typeof b === "number") return sort.direction === "asc" ? a - b : b - a;
      return sort.direction === "asc" ? String(a).localeCompare(String(b)) : String(b).localeCompare(String(a));
    });
    return copy;
  }, [rows, sort]);
}
