import React, { useState } from "react";
import { Alert, Box, Button, ButtonBase, Paper, Skeleton, Stack, Typography } from "@mui/material";
import ChevronRight from "@mui/icons-material/ChevronRight";
import AccessTime from "@mui/icons-material/AccessTime";
import CalendarMonth from "@mui/icons-material/CalendarMonth";
import EventAvailable from "@mui/icons-material/EventAvailable";
import ViewWeekOutlined from "@mui/icons-material/ViewWeekOutlined";
import { useTranslation } from "react-i18next";
import { bookingLocalDateTime } from "../../utils/bookingSlots";
import { useTodaySnapshot } from "./freshness";
import { useSignature } from "./Signature";
import { WorkspaceActions, WorkspaceHeading } from "./Workspace";

export function summarizeToday(data, scope, workspace) {
  if (!data || data.workspace !== workspace || `${data.company_id}:${data.employee_id}` !== scope ||
      !data.timezone || !Array.isArray(data.appointments) || (workspace === "employee" && !Array.isArray(data.shifts))) {
    return null;
  }
  const now = bookingLocalDateTime(data.as_of, data.timezone);
  if (!now.isValid || now.toISODate() !== data.date) return null;
  if (data.appointments.some(item => !item || !Number.isSafeInteger(item.id) || !item.start || !item.end ||
    !["booked", "completed"].includes(item.status))) return null;
  const visits = data.appointments.map(item => ({
    ...item, start: bookingLocalDateTime(item.start, data.timezone), end: bookingLocalDateTime(item.end, data.timezone),
  }));
  if (visits.some(v => !v.start.isValid || !v.end.isValid || v.end <= v.start ||
    (workspace === "employee" && v.provider_id !== data.employee_id))) return null;
  visits.sort((a, b) => a.start - b.start || a.id - b.id);
  const current = visits.filter(v => v.status === "booked" && v.start <= now && v.end > now);
  const upcoming = visits.filter(v => v.status === "booked" && v.start > now);
  return { ...data, now, visits, current, upcoming };
}

const panel = { p: { xs: 1.5, md: 2.25 }, minWidth: 0, overflowWrap: "anywhere" };
const title = { fontWeight: 750, fontSize: 18, letterSpacing: "-0.02em" };
const detail = { fontSize: 14, color: "text.secondary", overflowWrap: "anywhere" };

function CalendarLinks({ onBooking, onShifts }) {
  const { t } = useTranslation();
  const links = [
    { title: t("signature.bookingCalendar", "Booking Calendar"),
      description: t("signature.bookingCalendarDescription", "Manage client appointments and bookable employee availability."),
      icon: EventAvailable, action: onBooking, accent: "#175BBA", light: "#9DCAFF" },
    { title: t("signature.shiftCalendar", "Employee Shift Calendar"),
      description: t("signature.shiftCalendarDescription", "Manage employee schedules, working hours and shift assignments."),
      icon: ViewWeekOutlined, action: onShifts, accent: "#5140A3", light: "#CEC5FF" },
  ].filter(item => item.action);
  if (!links.length) return null;
  return (
    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))" }}>
      {links.map(({ title, description, icon: Icon, action, accent, light }) => (
        <ButtonBase key={title} onClick={() => action()} sx={theme => ({
          ...panel, textAlign: "start", justifyContent: "flex-start", alignItems: "center", gap: 1.5,
          bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1.5,
          borderInlineStart: "4px solid", borderInlineStartColor: theme.palette.mode === "dark" ? light : accent,
          "&:hover": { bgcolor: "action.hover" },
          "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
        })}>
          <Icon aria-hidden="true" sx={{ color: theme => theme.palette.mode === "dark" ? light : accent }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography fontWeight={700} color="text.primary">{title}</Typography>
            <Typography sx={detail}>{description}</Typography>
          </Box>
          <ChevronRight aria-hidden="true" sx={{ color: "text.secondary" }} />
        </ButtonBase>
      ))}
    </Box>
  );
}

function AppointmentList({ today, open, time, employee, attention, showCalendarLink = true }) {
  const [expanded, setExpanded] = useState(false);
  const { visits, current, upcoming } = today;
  const displayed = expanded ? visits : visits.slice(0, 8);
  const describe = item => [item.service, !employee && item.provider].filter(Boolean).join(" · ");
  const heading = item => item.client || item.service || "Appointment";
  const main = current[0] || upcoming[0];
  const status = item => current.includes(item) ? "In progress" : item.status === "completed" ? "Completed"
    : upcoming.includes(item) ? "Upcoming" : "Ended";
  return (
    <Box sx={{ display: "grid", gap: 1.5, alignItems: "start",
      gridTemplateColumns: { xs: "minmax(0,1fr)", md: attention ? "minmax(0,2fr) minmax(260px,1fr)" : "minmax(0,1fr)" } }}>
      {(main || attention) && <Stack spacing={1.5} sx={{ minWidth: 0, gridColumn: { md: attention ? 2 : 1 },
        gridRow: { md: attention ? 1 : "auto" } }}>
      {main && <ButtonBase onClick={() => open(main)} sx={{
        bgcolor: "#142b46", color: "white", borderRadius: 1.25, p: 2, textAlign: "start",
        justifyContent: "space-between", gap: 1, minWidth: 0, overflowWrap: "anywhere",
        "&:hover": { bgcolor: "#1e3c5e" },
      }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ color: "#ffb37c", fontSize: 14, fontWeight: 700 }}>
            {current.length ? "In progress" : "Next appointment"} · {time(main.start)}
          </Typography>
          <Typography sx={{ fontSize: 19, fontWeight: 750 }}>{heading(main)}</Typography>
          <Typography sx={{ fontSize: 14, color: "#dae5f2" }}>{describe(main)}</Typography>
        </Box>
        <Box sx={{ border: "1px solid #7e94ac", px: 1.5, py: 1, borderRadius: 1, fontWeight: 650 }}>View</Box>
      </ButtonBase>}
      {current.length > 0 && upcoming.length > 0 && <Button onClick={() => open(upcoming[0])}
        sx={{ textAlign: "start", justifyContent: "flex-start", minHeight: 44, overflowWrap: "anywhere" }}>
        Next · {time(upcoming[0].start)} · {heading(upcoming[0])}
      </Button>}
      {attention}
      </Stack>}
      <Paper variant="outlined" sx={{ ...panel, gridColumn: 1, gridRow: { md: attention ? 1 : "auto" } }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
          <Typography component="h2" sx={title}>Appointments</Typography>
          {showCalendarLink && <Button onClick={() => open()} startIcon={<CalendarMonth />} sx={{ minHeight: 44 }}>
            {employee ? "Calendar" : "Booking Calendar"}
          </Button>}
        </Stack>
        {!visits.length && <Typography sx={detail}>No appointments scheduled today.</Typography>}
        {displayed.map(item => <ButtonBase key={item.id} onClick={() => open(item)} sx={{
          display: "grid", gridTemplateColumns: "minmax(68px,auto) minmax(0,1fr) auto", width: "100%",
          gap: 1.5, minHeight: 62, py: 1.25, textAlign: "start", borderTop: "1px solid", borderColor: "divider",
          "&:hover": { bgcolor: "action.hover" },
        }}>
          <Typography fontWeight={700} fontSize={14}>{time(item.start)}</Typography>
          <Box sx={{ minWidth: 0 }}>
            <Typography fontWeight={650} fontSize={15}>{heading(item)}</Typography>
            <Typography sx={detail}>{describe(item)}</Typography>
            <Typography sx={{ ...detail, fontSize: 13, display: { xs: "block", sm: "none" } }}>{status(item)}</Typography>
          </Box>
          <Stack direction="row" alignItems="center" gap={0.5}>
            <Typography sx={{ ...detail, display: { xs: "none", sm: "block" }, fontSize: 13 }}>{status(item)}</Typography>
            <ChevronRight fontSize="small" />
          </Stack>
        </ButtonBase>)}
        {visits.length > 8 && <Button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? "Show fewer" : `Show all ${visits.length} appointments`}
        </Button>}
      </Paper>
    </Box>
  );
}

function ShiftSummary({ today, time, onTime }) {
  const shifts = today.shifts;
  return (
    <Paper variant="outlined" sx={panel}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap">
        <Typography component="h2" sx={title}>Today’s shifts</Typography>
        <Button onClick={onTime} startIcon={<AccessTime />} sx={{ minHeight: 44 }}>My Time</Button>
      </Stack>
      {!shifts.length && <Typography sx={detail}>No shifts assigned today.</Typography>}
      {shifts.map(shift => {
        const clocked = shift.clock_source === "clock" && shift.status === "in_progress";
        const status = clocked ? "Clocked in" : shift.clock_source === "clock" && shift.status === "completed"
          ? "Clocked out" : shift.status?.replaceAll("_", " ") || "Status unavailable";
        return <Stack key={shift.id} direction="row" gap={1} flexWrap="wrap" alignItems="center">
          <Typography fontWeight={700}>{status}</Typography>
          <Typography sx={detail}>{[shift.start, shift.end].filter(Boolean)
            .map(value => time(bookingLocalDateTime(value, today.timezone))).join(" – ")}</Typography>
        </Stack>;
      })}
    </Paper>
  );
}

export function Today({ workspace, title: subtitle, account, actions, loading, pending, openCalendar, onTime,
  showVisits, tools, controls, children, scheduleOnly = false, managerIdentity, openShifts }) {
  const { i18n } = useTranslation();
  const employee = workspace === "employee";
  const enabled = employee || Boolean(openCalendar && showVisits);
  const { scope: verifiedScope, api } = useSignature();
  const companyId = managerIdentity?.company?.id || managerIdentity?.company_id;
  const scope = verifiedScope || (companyId && managerIdentity?.id ? companyId + ":" + managerIdentity.id : null);
  const { result, retry } = useTodaySnapshot(api, scope, workspace, enabled, summarizeToday);
  const today = result?.value;
  const time = value => value?.isValid ? value.setLocale(i18n.resolvedLanguage || "en").toLocaleString({
    hour: "numeric", minute: "2-digit",
  }) : "Time unavailable";
  const hasVisits = today && openCalendar && (showVisits || today.visits.length > 0);
  const count = hasVisits ? today.visits.length : null;
  const summary = hasVisits && <Paper variant="outlined" sx={{ ...panel, display: "flex", justifyContent: "space-evenly" }}>
    {[[count, "Appointments"], [today.upcoming.length, "Remaining"], [today.current.length, "In progress"]]
      .map(([value, label]) => <Box key={label} sx={{ textAlign: "center", minWidth: 0, flex: 1,
        "&:not(:first-of-type)": { borderInlineStart: "1px solid", borderColor: "divider" } }}>
        <Typography sx={{ fontSize: 23, lineHeight: 1.25, fontWeight: 750 }}>{value}</Typography>
        <Typography sx={{ ...detail, fontSize: 13 }}>{label}</Typography>
      </Box>)}
  </Paper>;
  const [expanded, setExpanded] = useState(false);
  const priorities = pending.filter(item => item.count > 0);
  const visiblePriority = item => actions.findIndex(action => action.label === item.label);
  const notice = <>
    {enabled && (!result || result.loading) && <Skeleton variant="rounded" height={90} aria-label="Loading today’s schedule" />}
    {enabled && result && !result.loading && !today && <Alert severity="warning" action={<Button onClick={retry}>Retry</Button>}>
      {result.unavailable ? "Today’s schedule is unavailable for this workspace." : "Could not load today’s schedule."}
    </Alert>}
  </>;
  if (scheduleOnly) return (
    <Stack spacing={1.5}>
      {notice}
      {summary}
      {hasVisits && <AppointmentList today={today} time={time} open={openCalendar} employee={false} />}
    </Stack>
  );
  const priorityActions = priorities.map(item => <Button key={item.label} variant="outlined" onClick={item.onClick}
    startIcon={item.icon} sx={{ minHeight: 48, bgcolor: "background.paper", overflowWrap: "anywhere",
      ...(visiblePriority(item) >= 0 && { display: { xs: expanded || visiblePriority(item) < 4 ? "none" : "flex", sm: "none" } }),
    }}>
    {item.label} · {item.count} pending
  </Button>);
  const shortcuts = <Paper variant="outlined" sx={panel}>
    <WorkspaceActions actions={actions} loading={loading} expanded={expanded} setExpanded={setExpanded} wide={!employee} />
    {tools}
  </Paper>;
  const attention = priorities.some(item => visiblePriority(item) < 0) ||
    Boolean(hasVisits && (today.current.length || today.upcoming.length));
  return (
    <Stack spacing={2} sx={{ maxWidth: 1540, mx: "auto", width: "100%", minWidth: 0 }}>
      <WorkspaceHeading name="Today" title={[subtitle, account, today?.timezone].filter(Boolean).join(" · ")}
        date={today?.now}>{controls}</WorkspaceHeading>
      {today && <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
        <Typography sx={detail}>Updated {time(today.updatedAt)} · Scheduled times</Typography>
        <Button onClick={retry} size="small" sx={{ minHeight: 44 }}>Refresh</Button>
      </Stack>}
      {notice}
      {!employee ? <>
        <CalendarLinks onBooking={openCalendar} onShifts={openShifts} />
        {summary}
        {hasVisits ? <AppointmentList today={today} time={time} open={openCalendar} employee={false}
          showCalendarLink={false} attention={attention ? priorityActions : null} /> : null}
        {(!hasVisits || !attention) && priorityActions}
        {shortcuts}
      </> : <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "minmax(0,1.1fr) minmax(0,1fr)", md: "minmax(0,1.45fr) minmax(320px,1fr)" },
        alignItems: "start", gap: 2 }}>
        <Stack spacing={1.5} sx={{ minWidth: 0, gridColumn: 1, gridRow: { sm: "1 / span 2" } }}>
          {employee && today && <ShiftSummary today={today} time={time} onTime={onTime} />}
          {summary && <Box sx={{ display: { xs: "block", sm: "none" } }}>{summary}</Box>}
          {hasVisits && <AppointmentList today={today} time={time} open={openCalendar} employee={employee} />}
          {children}
        </Stack>
        <Stack spacing={1.5} sx={{ minWidth: 0 }}>
          {summary && <Box sx={{ display: { xs: "none", sm: "block" } }}>{summary}</Box>}
          {priorityActions}
          {shortcuts}
        </Stack>
      </Box>}
    </Stack>
  );
}
