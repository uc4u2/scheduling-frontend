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
  Tooltip as MuiTooltip,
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
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { wb } from "../../../utils/api";
import {
  DATE_RANGES,
  WEBSITE_ANALYTICS_HELP,
  analyticsChangeLabel,
  analyticsDraftPayload,
  formatDuration,
  formatMinor,
  formatRate,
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
  timezone: null,
  range: "30",
  completeness_note: null,
};

// Website Analytics is rendered inside the Website & Pages dialog. Drawers
// normally use the lower `drawer` z-index, which would put them behind that
// dialog. Keep secondary Analytics panels above their owning dialog.
const NESTED_ANALYTICS_DRAWER_PROPS = {
  sx: { zIndex: (theme) => theme.zIndex.modal + 1 },
};

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "#fff",
  border: "1px solid rgba(15, 23, 42, 0.18)",
  borderRadius: 8,
  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.14)",
  color: "#172554",
};

function formatChartDate(value) {
  if (typeof value !== "string") return value;
  const parsed = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function WebsiteAnalyticsView({ initialReport = null, initialError = "", initialDenied = false }) {
  const [report, setReport] = useState(initialReport);
  const [loading, setLoading] = useState(initialReport == null && !initialError && !initialDenied);
  const [error, setError] = useState(initialError);
  const [denied, setDenied] = useState(initialDenied);
  const [tab, setTab] = useState(0);
  const [range, setRange] = useState(initialReport?.range || "30");
  const [basis, setBasis] = useState("confirmation");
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
      api.get(`/api/manager/website-analytics?range=${range}${basis === "confirmation" ? "" : `&basis=${basis}`}`)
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
  }, [basis, initialDenied, initialError, initialReport, range]);

  const [revenueReport, setRevenueReport] = useState(null);
  useEffect(() => {
    if (tab !== 5) {
      setRevenueReport(null);
      return undefined;
    }
    if (!report?.revenue_allowed || report?.revenue) return undefined;
    let stopped = false;
    const basisQuery = basis === "confirmation" ? "" : `&basis=${basis}`;
    api.get(`/api/manager/website-analytics?range=${range}&view=revenue${basisQuery}`)
      .then((response) => {
        if (!stopped) setRevenueReport(response.data);
      })
      .catch(() => {
        if (!stopped) setRevenueReport(null);
      });
    return () => {
      stopped = true;
    };
  }, [basis, range, report, tab]);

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
          <Chip color={overview.live_visitors ? "success" : "default"} variant={overview.live_visitors ? "filled" : "outlined"} label={`${overview.live_visitors || 0} live`} data-live-count sx={overview.live_visitors ? { fontWeight: 700 } : undefined} />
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
        <Alert severity="info" sx={{ mt: 2 }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between">
            <Typography variant="body2">
              {status === "Not configured" || status === "Turned off"
                ? "Website analytics is off. Open Settings to save a draft. Live counts stay off until it is published and visitors allow analytics."
                : status === "Pending activation"
                  ? "You can configure and preview your settings now. Live analytics is not yet active."
                  : "A draft is saved. Publish the website when you want visitors to be asked."}
            </Typography>
            <Button color="inherit" size="small" onClick={() => setSettingsOpen(true)} sx={{ alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}>Settings</Button>
          </Stack>
        </Alert>
      ) : null}

      {!loading && !denied && !error ? (
        <Box sx={{ mt: 2 }}>
          <Tabs
            value={tab}
            onChange={(_event, value) => setTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            action={tabsAction}
            indicatorColor="primary"
            textColor="primary"
            TabIndicatorProps={{ sx: { height: 2 } }}
            aria-label="Website analytics sections"
            sx={{ maxWidth: "100%" }}
          >
            <Tab label="Overview" />
            <Tab label="Live Visitors" />
            <Tab label="Traffic Sources" />
            <Tab label="Pages" />
            <Tab label="Conversions" />
            <Tab label="Revenue" />
          </Tabs>
          {tab === 0 ? <Overview data={data} /> : null}
          {tab === 1 ? <LiveVisitors visitors={data.live_visitors || []} onOpen={setSelected} /> : null}
          {tab === 2 ? <Sources rows={data.traffic_sources || []} /> : null}
          {tab === 3 ? <Pages rows={data.pages || []} /> : null}
          {tab === 4 ? <Conversions data={data} basis={basis} onBasis={setBasis} /> : null}
          {tab === 5 ? <Revenue data={revenueReport?.revenue ? revenueReport : data} /> : null}
        </Box>
      ) : null}

      <Drawer anchor="right" open={settingsOpen} onClose={() => setSettingsOpen(false)} ModalProps={NESTED_ANALYTICS_DRAWER_PROPS}>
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

      <Drawer anchor="right" open={Boolean(selected)} onClose={() => setSelected(null)} ModalProps={NESTED_ANALYTICS_DRAWER_PROPS}>
        <Box sx={{ p: 2, width: { xs: "100vw", sm: 360 } }} data-live-visitor-drawer>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h6">{selected?.label}</Typography>
            <Chip size="small" color="success" label="Live" />
          </Stack>
          <Typography variant="body2" color="text.secondary">{selected ? `${selected.source} / ${selected.channel} · ${selected.device}` : ""}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>Entry page: {selected?.entry_page || "—"}</Typography>
          <Typography variant="body2">Browser: {selected?.browser || "Unknown"} · {selected?.operating_system || "Unknown"}</Typography>
          <Typography variant="body2">{selected?.page_views ?? 0} page views · {formatDuration(selected?.active_seconds)} estimated active time</Typography>
          <Typography variant="body2">On the site for {formatDuration(selected?.duration_seconds)}</Typography>
          <Typography variant="subtitle2" sx={{ mt: 2 }}>Journey</Typography>
          {(selected?.journey || []).map((step, index) => (
            <Typography key={`${step.category}-${index}`} variant="body2" sx={{ mt: 1 }}>
              {step.page || step.category}{step.current ? " · Current page" : ""} · {formatRelative(step.relative_seconds)} · {formatDuration(step.active_seconds)} active
            </Typography>
          ))}
        </Box>
      </Drawer>

      <Drawer anchor="right" open={help} onClose={() => setHelp(false)} ModalProps={NESTED_ANALYTICS_DRAWER_PROPS}>
        <Box sx={{ p: 2, width: { xs: "100vw", sm: 420 } }} data-website-analytics-help>
          <Typography variant="h6">Website analytics help</Typography>
          {WEBSITE_ANALYTICS_HELP.map((item) => (
            item.heading ? (
              <Typography key={item.heading} variant="subtitle1" sx={{ mt: 3 }}>{item.heading}</Typography>
            ) : (
              <Box key={item.title} sx={{ mt: 1.5 }}>
                <Typography variant="subtitle2">{item.title}</Typography>
                {item.body ? <Typography variant="body2">{item.body}</Typography> : null}
                {item.lines ? (
                  <Box component="ul" sx={{ my: 0.5, pl: 2.5 }}>
                    {item.lines.map((line) => (
                      <Typography key={line} component="li" variant="body2">{line}</Typography>
                    ))}
                  </Box>
                ) : null}
              </Box>
            )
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
      {data.timezone ? <Typography variant="body2" color="text.secondary">Times use {data.timezone}.</Typography> : null}
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Kpi label="Live visitors" value={overview.live_visitors || 0} icon={overview.live_visitors ? <VisibilityIcon fontSize="small" /> : null} hint="Right now" />
        <Kpi label="Sessions" value={overview.sessions || 0} change={overview.sessions_change} icon={overview.sessions ? <TimelineIcon fontSize="small" /> : null} />
        <Kpi label="Page views" value={overview.page_views || 0} change={overview.page_views_change} icon={overview.page_views ? <ArticleIcon fontSize="small" /> : null} />
        <Kpi label="Average session duration" value={formatDuration(overview.average_duration_seconds)} change={overview.average_duration_change} icon={overview.average_duration_seconds ? <ScheduleIcon fontSize="small" /> : null} />
      </Grid>
      {empty ? (
        <Paper variant="outlined" sx={{ p: 2, mt: 2 }} data-analytics-empty>
          <Typography variant="subtitle1">No allowed visits in this period yet.</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Traffic trends will appear after visitors allow analytics.</Typography>
        </Paper>
      ) : (
        <Paper variant="outlined" sx={{ p: 2, mt: 2 }} data-analytics-trends>
          <Typography variant="subtitle1">Traffic trends</Typography>
          <Box sx={{ height: 260, mt: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trends || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} tickFormatter={formatChartDate} minTickGap={24} padding={{ left: 0, right: 0 }} />
                <YAxis allowDecimals={false} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ stroke: "transparent", fill: "transparent" }} labelFormatter={formatChartDate} />
                <Legend />
                <Line type="monotone" dataKey="sessions" name="Sessions" stroke="#1f6f8b" dot={(data.trends || []).length < 2} isAnimationActive={false} />
                <Line type="monotone" dataKey="page_views" name="Page views" stroke="#c47b2b" dot={(data.trends || []).length < 2} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      )}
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
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "transparent" }} />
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

function InfoTip({ label, text }) {
  return (
    <MuiTooltip title={text} enterTouchDelay={0} leaveTouchDelay={5000}>
      <Box component="button" type="button" aria-label={`About ${label}`} sx={{ border: 0, bgcolor: "transparent", p: 0, lineHeight: 0, color: "text.secondary", cursor: "help" }}>
        <InfoOutlinedIcon sx={{ fontSize: 16 }} />
      </Box>
    </MuiTooltip>
  );
}

function Kpi({ label, value, change, icon, hint, tip, span = 3 }) {
  const changeLabel = analyticsChangeLabel(change);
  const footnote = changeLabel ? `Compared with the previous period: ${changeLabel}` : (hint || "");
  return (
    <Grid item xs={12} sm={6} md={span} sx={{ display: "flex" }}>
      <Card variant="outlined" data-analytics-kpi={label} sx={{ width: "100%", height: "100%" }}>
        <CardContent sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minHeight: 24 }}>
            <Box sx={{ width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", color: "text.secondary", flexShrink: 0 }}>{icon}</Box>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
            {tip ? <InfoTip label={label} text={tip} /> : null}
          </Stack>
          <Typography variant="h4" sx={{ mt: 1, lineHeight: 1.2, whiteSpace: "nowrap" }}>{value}</Typography>
          <Typography variant="body2" color="text.secondary" data-analytics-change={changeLabel ? "true" : undefined} sx={{ mt: "auto", pt: 1, minHeight: 40 }}>
            {footnote || "\u00a0"}
          </Typography>
        </CardContent>
      </Card>
    </Grid>
  );
}

function Conversions({ data, basis, onBasis }) {
  const conversions = data.conversions || {};
  const rows = conversions.by_source || [];
  const [sort, setSort] = useState({ key: "sessions", direction: "desc" });
  const sorted = useSorted(rows, sort);
  return (
    <Box sx={{ mt: 2 }} data-analytics-conversions>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} justifyContent="space-between">
        <Typography variant="body2" color="text.secondary">{conversions.note}</Typography>
        <Select size="small" value={basis} onChange={(event) => onBasis(event.target.value)} inputProps={{ "aria-label": "Booking date" }}>
          <MenuItem value="confirmation">Confirmation date</MenuItem>
          <MenuItem value="acquisition">Visit date</MenuItem>
          <MenuItem value="service">Service date</MenuItem>
        </Select>
      </Stack>
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Kpi label="Website conversion rate" value={formatRate(conversions.website_conversion_rate)} hint="Visit date" />
        <Kpi label="Booking starts" value={conversions.booking_starts || 0} />
        <Kpi label="Confirmed bookings" value={conversions.confirmed_bookings || 0} hint={conversions.basis_label || "Confirmation date"} />
        <Kpi label="Abandonment" value={formatRate(conversions.abandonment_rate)} hint="Closed booking starts" />
      </Grid>
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }} data-analytics-funnel>
        <Typography variant="subtitle1">Booking funnel</Typography>
        <Typography variant="body2" color="text.secondary">See how visitors move from browsing to booking.</Typography>
        <Stack spacing={1.5} sx={{ mt: 2 }}>
          {(conversions.funnel || []).length ? (conversions.funnel || []).map((step) => (
            <Box key={step.stage}>
              <Stack direction="row" justifyContent="space-between" spacing={1}>
                <Typography variant="body2">{step.stage}</Typography>
                <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>{step.count} · {formatRate(step.share)}</Typography>
              </Stack>
              <Box sx={{ mt: 0.5, height: 10, borderRadius: 5, bgcolor: "action.hover", overflow: "hidden" }}>
                <Box sx={{ width: `${Math.max(0, Math.min(100, Number(step.share) || 0))}%`, height: "100%", bgcolor: "#1f6f8b" }} />
              </Box>
            </Box>
          )) : <Typography variant="body2">No booking steps were recorded in this period.</Typography>}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>Each bar is a step that happened. It is not a required order.</Typography>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
        <Typography variant="subtitle1">Confirmed bookings</Typography>
        <Box sx={{ height: 220, mt: 1 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={conversions.trend || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} tickFormatter={formatChartDate} minTickGap={24} padding={{ left: 0, right: 0 }} />
              <YAxis allowDecimals={false} />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "transparent" }} />
              <Line type="monotone" dataKey="confirmed_bookings" name="Confirmed bookings" stroke="#1f6f8b" dot={(conversions.trend || []).length < 2} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Paper>
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Grid item xs={12}>
          <Paper variant="outlined" sx={{ p: 2 }} data-conversion-sources>
            <Typography variant="subtitle1">By source and channel</Typography>
            {sorted.length ? <SortableTable rows={sorted} sort={sort} onSort={setSort} columns={CONVERSION_COLUMNS} /> : <Typography variant="body2" sx={{ mt: 1 }}>No converted visits in this period yet.</Typography>}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2 }} data-conversion-devices>
            <Typography variant="subtitle1">By device</Typography>
            {(conversions.by_device || []).length ? (
              <Box sx={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={conversions.by_device}>
                    <XAxis dataKey="device" />
                    <YAxis allowDecimals={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "transparent" }} />
                    <Bar dataKey="confirmed_bookings" name="Confirmed bookings" fill="#1f6f8b" isAnimationActive={false} minPointSize={4} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            ) : <Typography variant="body2" sx={{ mt: 1 }}>No device data for confirmed bookings in this period yet.</Typography>}
          </Paper>
        </Grid>
      </Grid>
      <Typography variant="body2" sx={{ mt: 2 }}>External booking clicks: {conversions.external_clicks || 0}. A click is not a booking and it is not a payment.</Typography>
    </Box>
  );
}

function revenueTableRows(data) {
  const counts = data.conversions?.by_source || [];
  const money = data.revenue?.by_source || [];
  if (!money.length) return counts;
  return money.map((row) => {
    const match = counts.find((item) => item.source === row.source && item.channel === row.channel) || {};
    return { ...match, ...row };
  });
}

function Revenue({ data }) {
  const revenue = data.revenue;
  const [sort, setSort] = useState({ key: "net_minor", direction: "desc" });
  const rows = useSorted(revenueTableRows(data), sort);
  if (!data.revenue_allowed || !revenue) {
    return <Alert severity="info" sx={{ mt: 2 }} data-analytics-revenue-locked>Revenue amounts are available to the primary owner. Visit and conversion counts stay on the other tabs.</Alert>;
  }
  const currencies = revenue.currencies || [];
  const primary = currencies[0] || {};
  return (
    <Box sx={{ mt: 2 }} data-analytics-revenue>
      <Typography variant="subtitle1">{revenue.label}</Typography>
      <Typography variant="body2" color="text.secondary">{revenue.note}</Typography>
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Kpi label={revenue.value_label || "Base booking value"} value={formatMinor(primary.booking_value_minor, primary.currency)} hint="Confirmation date" tip="Service base price saved at confirmation. A later price edit does not change it. Discounts, coupons, add-ons, groups, extra services, deposits, and packages are not included." />
        <Kpi label="Collected payments" value={formatMinor(primary.collected_minor, primary.currency)} hint="Payment date" tip="Captured deposits and balances on the date they were captured." />
        <Kpi label="Completed refunds" value={formatMinor(primary.refunds_minor, primary.currency)} hint="Refund date" tip="Completed refunds on the refund date. A cancellation without a refund does not change this." />
        <Kpi label="Net payments" value={formatMinor(primary.net_minor, primary.currency)} hint="Payments minus refunds" tip="Collected payments minus refunds. This can be negative when refunds in the period are larger." />
      </Grid>
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Kpi span={6} label={revenue.average_label || "Average base booking value"} value={formatMinor(primary.average_booking_value_minor, primary.currency)} hint="Confirmation date" tip="Average of the saved base prices. Same exclusions as base booking value." />
        <Kpi span={6} label="Net per measured visit" value={formatMinor(primary.net_per_session_minor, primary.currency)} hint="Payment dates and visit dates can differ" tip="Net uses payment and refund dates. Visits use the visit date. When those periods differ, this is not profit for that group of visits." />
      </Grid>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Net per measured visit uses payment and refund dates over visits in this period. Those dates can differ. A missing side shows a dash.</Typography>
      <Grid container spacing={2} sx={{ mt: 0.5 }}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, height: "100%" }} data-payment-trend>
            <Typography variant="subtitle1">Payments and refunds</Typography>
            <Typography variant="body2" color="text.secondary">Payment date and refund date</Typography>
            <Box sx={{ height: 220, mt: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={paymentSeries(revenue.trend, primary.currency)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} tickFormatter={formatChartDate} minTickGap={24} />
                  <YAxis allowDecimals={false} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "transparent" }} />
                  <Line type="monotone" dataKey="collected" name="Collected" stroke="#1f6f8b" dot={paymentSeries(revenue.trend, primary.currency).length < 2} isAnimationActive={false} />
                  <Line type="monotone" dataKey="refunds" name="Refunds" stroke="#c47b2b" dot={paymentSeries(revenue.trend, primary.currency).length < 2} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, height: "100%" }} data-net-by-source>
            <Typography variant="subtitle1">Net by source</Typography>
            <Typography variant="body2" color="text.secondary">Shown where attributed payments exist</Typography>
            {rows.some((row) => row.collected_minor || row.refunds_minor) ? (
              <Box sx={{ height: 220, mt: 1 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows.map((row) => ({ ...row, net_major: Number(row.net_minor || 0) / 100 }))}>
                    <XAxis dataKey="source" tick={{ fontSize: 12 }} />
                    <YAxis />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "transparent" }} formatter={(value, _name, item) => [formatMinor(item?.payload?.net_minor, item?.payload?.currency), "Net"]} />
                    <Bar dataKey="net_major" name="Net" fill="#1f6f8b" isAnimationActive={false} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            ) : <Typography variant="body2" sx={{ mt: 1 }}>No attributed payments by source in this period yet.</Typography>}
          </Paper>
        </Grid>
      </Grid>
      {currencies.length > 1 ? (
        <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
          {currencies.map((item) => <Chip key={item.currency} label={`${item.currency} net ${formatMinor(item.net_minor, item.currency)}`} />)}
        </Stack>
      ) : null}
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
        <Typography variant="subtitle1">By source and channel</Typography>
        {rows.length ? <SortableTable rows={rows} sort={sort} onSort={setSort} columns={REVENUE_COLUMNS} /> : <Typography variant="body2" sx={{ mt: 1 }}>No attributed booking value in this period yet.</Typography>}
      </Paper>
    </Box>
  );
}

const CONVERSION_COLUMNS = [
  { key: "source", label: "Source" },
  { key: "channel", label: "Channel" },
  { key: "sessions", label: "Sessions" },
  { key: "confirmed_bookings", label: "Confirmed bookings" },
  { key: "converted_sessions", label: "Converted sessions" },
  { key: "conversion_rate", label: "Conversion rate", render: (row) => formatRate(row.conversion_rate) },
];

const REVENUE_COLUMNS = [
  { key: "source", label: "Source" },
  { key: "channel", label: "Channel" },
  { key: "sessions", label: "Sessions" },
  { key: "confirmed_bookings", label: "Confirmed bookings" },
  { key: "converted_sessions", label: "Converted sessions" },
  { key: "conversion_rate", label: "Conversion rate", render: (row) => formatRate(row.conversion_rate) },
  { key: "currency", label: "Currency" },
  { key: "booking_value_minor", label: "Base booking value", render: (row) => formatMinor(row.booking_value_minor, row.currency) },
  { key: "collected_minor", label: "Collected", render: (row) => formatMinor(row.collected_minor, row.currency) },
  { key: "refunds_minor", label: "Refunds", render: (row) => formatMinor(row.refunds_minor, row.currency) },
  { key: "net_minor", label: "Net", render: (row) => formatMinor(row.net_minor, row.currency) },
];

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
            <TableRow
              key={visitor.label}
              hover
              onClick={() => onOpen(visitor)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpen(visitor);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={`View ${visitor.label} journey`}
              sx={{ cursor: "pointer" }}
            >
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
          <Paper
            key={visitor.label}
            variant="outlined"
            onClick={() => onOpen(visitor)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onOpen(visitor);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`View ${visitor.label} journey`}
            sx={{ p: 1.5, cursor: "pointer" }}
          >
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
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "transparent" }} />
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
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "transparent" }} />
              <Bar dataKey="page_views" name="Page views" fill="#1f6f8b" isAnimationActive={false} minPointSize={8} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      ) : <Typography variant="body2" sx={{ mt: 1 }}>No safe published-page data in this period yet.</Typography>}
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
  { key: "page", label: "Page", render: (row) => row.page || row.category },
  { key: "page_views", label: "Page views" },
  { key: "sessions", label: "Sessions" },
  { key: "percent", label: "% of views", render: (row) => (row.percent == null ? "—" : `${row.percent}%`) },
  { key: "average_active_seconds", label: "Average active time", render: (row) => formatDuration(row.average_active_seconds) },
  { key: "entry_count", label: "Entries" },
  { key: "exit_count", label: "Exits" },
];

function paymentSeries(trend, currency) {
  return (trend || []).map((row) => ({
    date: row.date,
    collected: Number(row[`${currency}_collected`] || 0) / 100,
    refunds: Number(row[`${currency}_refund`] || 0) / 100,
  }));
}

function SortableTable({ rows, columns, sort, onSort }) {
  return (
    <>
    <Table size="small" sx={{ mt: 1, display: { xs: "none", md: "table" } }}>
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
          <TableRow key={row.label || row.category || `${row.source || ""}-${row.channel || ""}-${row.currency || ""}`}>
            {columns.map((column) => (
              <TableCell key={column.key}>{column.render ? column.render(row) : row[column.key]}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
    <Stack spacing={1} data-analytics-cards sx={{ mt: 1, display: { xs: "flex", md: "none" } }}>
      {rows.map((row) => (
        <Paper key={row.label || row.category || `${row.source || ""}-${row.channel || ""}-${row.currency || ""}`} variant="outlined" sx={{ p: 1.5 }}>
          {columns.map((column) => (
            <Typography key={column.key} variant="body2">{column.label}: {column.render ? column.render(row) : row[column.key]}</Typography>
          ))}
        </Paper>
      ))}
    </Stack>
    </>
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
