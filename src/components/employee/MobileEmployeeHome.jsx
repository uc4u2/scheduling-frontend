import React, { useMemo } from "react";
import { useSignature } from "../signature/Signature";
import { Today } from "../signature/Today";
import { Alert, Skeleton } from "@mui/material";
import {
  Avatar,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import EventAvailableOutlinedIcon from "@mui/icons-material/EventAvailableOutlined";
import AssignmentTurnedInOutlinedIcon from "@mui/icons-material/AssignmentTurnedInOutlined";
import BeachAccessOutlinedIcon from "@mui/icons-material/BeachAccessOutlined";
import SwapHorizOutlinedIcon from "@mui/icons-material/SwapHorizOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";

const resolveGreeting = (date = new Date()) => {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

const ShortcutCard = ({ label, icon, onClick, count }) => {
  const theme = useTheme();

  return (
    <Paper
      variant="outlined"
      component="button"
      type="button"
      onClick={onClick}
      sx={{
        width: "100%",
        textAlign: "left",
        p: { xs: 1, sm: 1.5 },
        borderRadius: 2.5,
        cursor: "pointer",
        borderColor: alpha(theme.palette.primary.main, 0.14),
        backgroundColor: alpha(theme.palette.background.paper, 0.96),
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        <Box
          sx={{
            width: { xs: 28, sm: 34 },
            height: { xs: 28, sm: 34 },
            "@media (max-width: 360px)": { display: "none" },
            borderRadius: 1.75,
            display: "grid",
            placeItems: "center",
            color: "primary.main",
            backgroundColor: alpha(theme.palette.primary.main, 0.1),
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: { xs: 13, sm: 14 }, fontWeight: 700, color: "text.primary", lineHeight: 1.2, overflowWrap: "anywhere" }}>
            {label}
          </Typography>
          {count > 0 && <Typography variant="caption" color="primary" fontWeight={700}>{count} pending</Typography>}
        </Box>
      </Stack>
    </Paper>
  );
};

const MobileEmployeeHome = ({
  loading, jobsLoading, jobsError, bookingProvider,
  displayName,
  profileImageUrl = "",
  managerViewingEmployee = false,
  onBackToManager,
  shortcuts = [],
  todaysJobs = [],
  onOpenJob,
  onDispatchJob,
  onAddPhoto,
}) => {
  const theme = useTheme();
  const greeting = resolveGreeting();
  const { active } = useSignature();

  const greetingName = useMemo(() => {
    const text = String(displayName || "").trim();
    return text || "Employee";
  }, [displayName]);

  const jobs = (
    <Box>
        <Typography sx={{ mb: 1, fontSize: 12, fontWeight: 800, color: "text.secondary", letterSpacing: 0.3 }}>
          Today&apos;s jobs
        </Typography>
        <Stack spacing={1.25}>
          {active && jobsLoading ? <Skeleton height={80} variant="rounded" />
            : active && jobsError ? <Alert severity="warning">Could not load today’s jobs.</Alert>
            : todaysJobs.length ? todaysJobs.map((job) => (
            <Paper key={job.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
              <Stack spacing={1}>
                <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="flex-start">
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 800 }}>{job.work_order_number}</Typography>
                    <Typography sx={{ fontSize: 14, color: "text.secondary" }}>{job.title}</Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={String(job.dispatch_status || "not_started").replaceAll("_", " ")}
                    color={job.dispatch_status === "on_my_way" ? "primary" : job.dispatch_status === "arrived" ? "success" : "default"}
                    variant="outlined"
                  />
                </Stack>
                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{job.location || "No location set"}</Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{job.assignment_preview || "No assignment details"}</Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button size="small" variant="outlined" onClick={() => onOpenJob?.(job)}>Open</Button>
                  <Button size="small" variant="outlined" onClick={() => onAddPhoto?.(job)}>Add photo</Button>
                  {job.dispatch_status === "on_my_way" ? (
                    <Button size="small" variant="contained" color="success" onClick={() => onDispatchJob?.(job, "arrived")}>Arrived</Button>
                  ) : (
                    <Button size="small" variant="contained" sx={{ color: "#0f172a", fontWeight: 800 }} onClick={() => onDispatchJob?.(job, "on_my_way")}>On my way</Button>
                  )}
                </Stack>
              </Stack>
            </Paper>
          )) : (
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                No jobs are scheduled for today yet.
              </Typography>
            </Paper>
          )}
        </Stack>
      </Box>
  );

  return (
    <Stack spacing={2}>
      {!active && <Paper
        sx={{
          p: 2,
          borderRadius: 3,
          color: "common.white",
          background: `linear-gradient(135deg, ${alpha(theme.palette.primary.dark, 0.92)} 0%, ${alpha(
            theme.palette.primary.main,
            0.82
          )} 58%, ${alpha(theme.palette.info.light, 0.75)} 100%)`,
          boxShadow: `0 20px 40px ${alpha(theme.palette.primary.main, 0.18)}`,
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar
            src={profileImageUrl || undefined}
            alt={greetingName}
            sx={{
              width: 58,
              height: 58,
              border: `2px solid ${alpha(theme.palette.common.white, 0.68)}`,
              backgroundColor: alpha(theme.palette.common.white, 0.2),
              color: theme.palette.common.white,
              fontWeight: 800,
              boxShadow: `0 10px 24px ${alpha(theme.palette.common.black, 0.16)}`,
            }}
          >
            {greetingName?.[0] || "E"}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 700, opacity: 0.82 }}>{greeting}</Typography>
            <Typography sx={{ mt: 0.35, fontSize: 26, fontWeight: 800, lineHeight: 1.05 }}>
              {greetingName}
            </Typography>
            <Typography sx={{ mt: 0.75, fontSize: 13, fontWeight: 600, opacity: 0.84 }}>
              Employee Home
            </Typography>
          </Box>
        </Stack>
      </Paper>}

      {managerViewingEmployee && (
        <Paper
          elevation={0}
          sx={{
            p: 1.25,
            borderRadius: 2,
            border: (theme) => `1px solid ${theme.palette.primary.main}33`,
            background: (theme) =>
              `linear-gradient(135deg, ${theme.palette.primary.main}12 0%, ${theme.palette.background.paper} 100%)`,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" fontWeight={700} sx={{ lineHeight: 1.25 }}>
                Viewing Employee Workspace
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Manager Mode
              </Typography>
            </Box>
            <Button
              variant="outlined"
              size="small"
              startIcon={<ArrowBackIcon />}
              onClick={onBackToManager}
              sx={{ flexShrink: 0, minWidth: "fit-content", whiteSpace: "nowrap" }}
            >
              Back to Manager
            </Button>
          </Stack>
        </Paper>
      )}

      {!active && <Box>
        <Typography sx={{ mb: 1, fontSize: 12, fontWeight: 800, color: "text.secondary", letterSpacing: 0.3 }}>
          Quick actions
        </Typography>
        <Grid container spacing={1.25}>
          {shortcuts.map((item) => (
            <Grid item xs={6} key={item.label}>
              <ShortcutCard {...item} />
            </Grid>
          ))}
        </Grid>
      </Box>}

      {active ? <Today workspace="employee" title="Employee workspace" account={greetingName}
        actions={shortcuts.map((item, i) => ({ ...item, primary: bookingProvider ? i === 1 : i === 0 }))}
        loading={loading} pending={shortcuts} showVisits={bookingProvider}
        onTime={shortcuts[0]?.onClick} openCalendar={shortcuts[1]?.onClick}>
        {(jobsLoading || jobsError || todaysJobs.length > 0) && jobs}
        {!bookingProvider && !jobsLoading && !jobsError && !todaysJobs.length && <Typography color="text.secondary" fontSize={14}>
          No jobs in your recent work orders. Open My Work Orders for the full list.
        </Typography>}
      </Today> : jobs}
    </Stack>
  );
};

export const employeeShortcutIconMap = {
  "my-time": <AccessTimeOutlinedIcon fontSize="small" />,
  calendar: <CalendarMonthOutlinedIcon fontSize="small" />,
  assistant: <AutoAwesomeOutlinedIcon fontSize="small" />,
  approvals: <AssignmentTurnedInOutlinedIcon fontSize="small" />,
  availability: <EventAvailableOutlinedIcon fontSize="small" />,
  "my-shift": <AssignmentTurnedInOutlinedIcon fontSize="small" />,
  "time-off": <BeachAccessOutlinedIcon fontSize="small" />,
  "shift-swap": <SwapHorizOutlinedIcon fontSize="small" />,
  training: <SchoolOutlinedIcon fontSize="small" />,
  communications: <ForumOutlinedIcon fontSize="small" />,
  "work-orders": <AssignmentOutlinedIcon fontSize="small" />,
  "field-reports": <ArticleOutlinedIcon fontSize="small" />,
};

export default MobileEmployeeHome;
