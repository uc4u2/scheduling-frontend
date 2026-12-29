import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, CircularProgress, Paper, Stack, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import RecruiterTabs from "../../components/recruiter/RecruiterTabs";
import { calendarDateKey } from "../../utils/bookingCheckout";
import { useSignature } from "../../components/signature/Signature";
import ManagementFrame from "../../components/ui/ManagementFrame";
import useRecruiterTabsAccess from "../../components/recruiter/useRecruiterTabsAccess";
import useEmployeePermissions from "../../components/recruiter/useEmployeePermissions";
import MobileEmployeeHome, { employeeShortcutIconMap } from "../../components/employee/MobileEmployeeHome";
import EmployeeWorkOrderDetailDialog from "../finance/employee/EmployeeWorkOrderDetailDialog";
import api from "../../utils/api";
import { payrollSetupApi } from "../../utils/api";
import { listMyWorkOrders, updateMyWorkOrderDispatchStatus } from "../finance/financeApi";

const getStoredDisplayName = () => {
  if (typeof window === "undefined") return "";
  const preferred = [
    localStorage.getItem("full_name"),
    localStorage.getItem("name"),
    localStorage.getItem("first_name"),
    localStorage.getItem("email")?.split("@")[0],
  ].find((value) => String(value || "").trim());
  return String(preferred || "").trim();
};

const normalizeApiUrl = (url) => {
  const value = String(url || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value) || value.startsWith("data:")) return value;
  const apiBase = String(process.env.REACT_APP_API_URL || "").trim().replace(/\/$/, "");
  if (!apiBase) return value;
  return `${apiBase}${value.startsWith("/") ? value : `/${value}`}`;
};

function todayAssignments(rows) {
  const now = new Date();
  return rows.flatMap(row => {
    if (!Array.isArray(row.assignments)) return [];
    const assignments = row.assignments.filter(item =>
      item.work_date === calendarDateKey(now, item.timezone || row.timezone || "local"));
    return assignments.length ? [{ ...row, assignments }] : [];
  }).slice(0, 3);
}

const RecruiterHomePage = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { active, available, checking, retainHome, account } = useSignature();
  const navigate = useNavigate();
  const location = useLocation();
  const { allowHrAccess, isLoading } = useRecruiterTabsAccess(account);
  const permissions = useEmployeePermissions(localStorage.getItem("token"), isMobile || available || retainHome);
  const canCreateAvailability = permissions?.can_create_availability === true;
  const bookingProvider = permissions?.booking_provider === true;
  const employeeAi = permissions?.employee_ai_enabled === true && permissions?.is_manager === false;
  const managerViewingEmployee =
    permissions?.is_manager === true && location.pathname.startsWith("/employee");
  const basePath = location.pathname.startsWith("/recruiter") ? "/recruiter" : "/employee";
  const [displayName, setDisplayName] = useState(getStoredDisplayName());
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [payrollOnboarding, setPayrollOnboarding] = useState(null);
  const [payrollOnboardingLoading, setPayrollOnboardingLoading] = useState(false);
  const [payrollOnboardingError, setPayrollOnboardingError] = useState("");
  const [payrollOnboardingActionLoading, setPayrollOnboardingActionLoading] = useState(false);
  const [todayJobs, setTodayJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState(false);
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailSection, setDetailSection] = useState("");

  useEffect(() => {
    let mounted = true;
    const loadIdentity = async () => {
      try {
        const [meRes, profileRes, recruiterRes] = await Promise.allSettled([
          account ? Promise.resolve({ data: account }) : api.get("/auth/me", { noCompanyHeader: true }),
          api.get("/profile"),
          api.get("/recruiter/profile"),
        ]);
        if (!mounted) return;

        const me = meRes.status === "fulfilled" ? meRes.value?.data || {} : {};
        const profile = profileRes.status === "fulfilled" ? profileRes.value?.data || {} : {};
        const recruiterLite =
          recruiterRes.status === "fulfilled"
            ? recruiterRes.value?.data?.recruiter || recruiterRes.value?.data || {}
            : {};
        let recruiterFull = {};

        if (me?.id) {
          try {
            const recruiterFullRes = await api.get(`/api/recruiters/${me.id}`);
            recruiterFull = recruiterFullRes?.data || {};
          } catch {
            recruiterFull = {};
          }
        }

        const resolvedName =
          [recruiterFull.first_name, recruiterFull.last_name].filter(Boolean).join(" ").trim() ||
          recruiterFull.full_name ||
          recruiterFull.name ||
          [recruiterLite.first_name, recruiterLite.last_name].filter(Boolean).join(" ").trim() ||
          recruiterLite.full_name ||
          recruiterLite.name ||
          [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim() ||
          profile.full_name ||
          profile.name ||
          [me.first_name, me.last_name].filter(Boolean).join(" ").trim() ||
          me.full_name ||
          me.name ||
          getStoredDisplayName() ||
          "Employee";

        const resolvedImage = normalizeApiUrl(
          recruiterFull.profile_image_url ||
          recruiterLite.profile_image_url ||
          profile.profile_image_url ||
          me.profile_image_url ||
          recruiterFull.avatar ||
          recruiterLite.avatar ||
          profile.avatar ||
          me.avatar ||
          ""
        );

        setDisplayName(resolvedName);
        setProfileImageUrl(resolvedImage);
      } catch {
        if (!mounted) return;
        setDisplayName(getStoredDisplayName() || "Employee");
        setProfileImageUrl("");
      }
    };
    loadIdentity();
    return () => {
      mounted = false;
    };
  }, [account]);

  const assignmentPreview = (assignments = [], timezone = "") => {
    if (!assignments.length) return "No assignment details";
    const first = assignments[0];
    return `${first.work_date || "No date"}${first.start_time ? ` • ${first.start_time}` : ""}${first.end_time ? ` to ${first.end_time}` : ""}${first.timezone || timezone ? ` • ${first.timezone || timezone}` : ""}`;
  };

  useEffect(() => {
    let mounted = true;
    const loadJobs = async () => {
      setJobsLoading(true);
      try {
        const res = await listMyWorkOrders({ page: 1, per_page: 10 });
        if (!mounted) return;
        const rows = Array.isArray(res?.items) ? res.items : [];
        setTodayJobs(todayAssignments(rows));
      } catch {
        if (mounted) {
          setTodayJobs([]);
          setJobsError(true);
        }
      } finally {
        if (mounted) setJobsLoading(false);
      }
    };
    loadJobs();
    return () => {
      mounted = false;
    };
  }, []);

  const openJobDetail = (job, section = "") => {
    setSelectedWorkOrderId(job?.id || null);
    setDetailSection(section);
    setDetailOpen(true);
  };

  const handleDispatchJob = async (job, status) => {
    if (!job?.id) return;
    try {
      await updateMyWorkOrderDispatchStatus(job.id, { status });
      const res = await listMyWorkOrders({ page: 1, per_page: 10 });
      const rows = Array.isArray(res?.items) ? res.items : [];
      setTodayJobs(todayAssignments(rows));
    } catch {
      // leave existing UI state unchanged
    }
  };

  useEffect(() => {
    if (!permissions || managerViewingEmployee) {
      setPayrollOnboarding(null);
      setPayrollOnboardingError("");
      setPayrollOnboardingLoading(false);
      return undefined;
    }
    let mounted = true;
    const loadPayrollOnboarding = async () => {
      setPayrollOnboardingLoading(true);
      setPayrollOnboardingError("");
      try {
        const data = await payrollSetupApi.getEmployeeCheckOnboarding();
        if (mounted) setPayrollOnboarding(data || null);
      } catch (err) {
        if (mounted) {
          setPayrollOnboarding(null);
          setPayrollOnboardingError(err?.response?.data?.message || "Payroll onboarding status is not available yet.");
        }
      } finally {
        if (mounted) setPayrollOnboardingLoading(false);
      }
    };
    loadPayrollOnboarding();
    return () => {
      mounted = false;
    };
  }, [managerViewingEmployee, permissions]);

  const handlePayrollOnboardingStart = async () => {
    if (managerViewingEmployee) return;
    setPayrollOnboardingActionLoading(true);
    try {
      await payrollSetupApi.startEmployeeCheckOnboarding();
      const refreshed = await payrollSetupApi.getEmployeeCheckOnboarding();
      setPayrollOnboarding(refreshed || null);
    } catch (err) {
      setPayrollOnboardingError(err?.response?.data?.message || "Payroll onboarding is not available yet.");
    } finally {
      setPayrollOnboardingActionLoading(false);
    }
  };

  const shortcuts = useMemo(() => [
    { label: "My Time", icon: employeeShortcutIconMap["my-time"], onClick: () => navigate(`${basePath}/my-time`) },
    { label: bookingProvider ? t("permissions.bookingCalendar", "Booking Calendar") : "Calendar", icon: employeeShortcutIconMap.calendar, onClick: () => navigate(`${basePath}/dashboard?tab=calendar`) },
    ...(canCreateAvailability ? [{
      label: t("permissions.bookingAvailability"),
      icon: employeeShortcutIconMap.availability,
      onClick: () => navigate(`${basePath}/dashboard?tab=availability`),
    }] : []),
    ...(bookingProvider ? [{
      label: "Google Calendar", icon: employeeShortcutIconMap.calendar, onClick: () => navigate(`${basePath}/my-calendar`),
    }] : []),
    ...(employeeAi ? [{
      label: t("permissions.employeeAi"), icon: employeeShortcutIconMap.assistant, onClick: () => navigate(`${basePath}/ai-assistant`),
    }] : []),
    ...(employeeAi && permissions.can_review_ai_approvals ? [{
      label: "AI Approvals", icon: employeeShortcutIconMap.approvals, count: permissions.pending_approval_count,
      onClick: () => navigate("/employee/ai-assistant-approvals"),
    }] : []),
    { label: t("permissions.assignedShifts"), icon: employeeShortcutIconMap["my-shift"], onClick: () => navigate(`${basePath}/my-time`) },
    { label: t("permissions.timeOffRequests"), icon: employeeShortcutIconMap["time-off"], onClick: () => navigate(`${basePath}/my-time`) },
    { label: "Shift Swap", icon: employeeShortcutIconMap["shift-swap"], onClick: () => navigate(`${basePath}/my-time`) },
    { label: "My Work Orders", icon: employeeShortcutIconMap["work-orders"], onClick: () => navigate(`${basePath}/work-orders`) },
    { label: "Add Job Photo", icon: employeeShortcutIconMap["work-orders"], onClick: () => navigate(`${basePath}/work-orders`) },
    { label: "My Field Reports", icon: employeeShortcutIconMap["field-reports"], onClick: () => navigate(`${basePath}/field-reports`) },
    { label: "Training", icon: employeeShortcutIconMap.training, onClick: () => navigate(`${basePath}/my-training`) },
    { label: "Communications", icon: employeeShortcutIconMap.communications, onClick: () => navigate(`${basePath}/communications`) },
  ], [canCreateAvailability, bookingProvider, employeeAi, permissions, basePath, navigate, t]);

  if (!isMobile && !available && !checking && !retainHome) {
    return <Navigate to={`${basePath}/my-time`} replace />;
  }

  const showPayrollSetupCard = Boolean(
    !managerViewingEmployee && (
    payrollOnboardingLoading ||
    payrollOnboardingError ||
    (
      payrollOnboarding &&
      (
        payrollOnboarding.should_show_card ||
        payrollOnboarding.check_employee_mapped ||
        (payrollOnboarding.onboard_status && payrollOnboarding.onboard_status !== "not_started") ||
        payrollOnboarding.last_session_status
      )
    )
    )
  );

  return (
    <ManagementFrame
      title=""
      subtitle=""
      fullWidth
      sx={{ minHeight: "100vh", px: { xs: 1, md: 2 }, ...(active && { pb: { xs: 12, md: 3 } }) }}
      disableContentCard
      contentSx={{ p: 0, ...(active && {
        border: 0, bgcolor: "transparent !important", pt: 1.5,
        maxWidth: 1680, mx: "auto",
      }) }}
    >
      <RecruiterTabs
        homeActions={active && permissions ? [shortcuts[0], { ...shortcuts[1], shortLabel: t("recruiter.tabs.calendar") }] : []}
        localTab="calendar"
        allowHrAccess={allowHrAccess}
        canCreateAvailability={canCreateAvailability}
        employeeAiEnabled={permissions?.employee_ai_enabled === true}
        isLoading={isLoading}
      />
      <Stack spacing={2} sx={{ mt: active ? 0 : 2, minWidth: 0 }}>
        {!bookingProvider && <Button
          variant="outlined"
          sx={{ alignSelf: { xs: "stretch", sm: "flex-end" }, minHeight: 44, ...(active && { display: "none" }) }}
          onClick={() => navigate(`${basePath}/my-calendar`)}
        >
          Google Calendar
        </Button>}
        {showPayrollSetupCard ? (
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Stack spacing={1}>
              <Typography variant="h6">Payroll Setup</Typography>
              <Typography variant="body2" color="text.secondary">
                Sensitive payroll onboarding, including SSN, tax forms, and bank details, will be completed through Check&apos;s secure onboarding flow.
              </Typography>
              {payrollOnboardingLoading ? (
                <CircularProgress size={20} />
              ) : payrollOnboarding ? (
                <>
                  <Typography variant="body2"><strong>Status:</strong> {payrollOnboarding.onboard_status || "Not started"}</Typography>
                  <Typography variant="body2"><strong>Primary payroll location:</strong> {payrollOnboarding.primary_payroll_location?.name || "Not assigned"}</Typography>
                  <Typography variant="body2"><strong>Check mapping:</strong> {payrollOnboarding.check_employee_mapped ? "Ready" : "Not ready"}</Typography>
                  <Button
                    variant="contained"
                    onClick={handlePayrollOnboardingStart}
                    disabled={payrollOnboardingActionLoading || !payrollOnboarding.can_start_onboarding}
                  >
                    {payrollOnboardingActionLoading
                      ? "Preparing..."
                      : payrollOnboarding.onboard_status === "completed"
                        ? "Resume payroll setup"
                        : "Complete payroll setup"}
                  </Button>
                  {!payrollOnboarding.can_start_onboarding && payrollOnboarding.disabled_reason ? (
                    <Alert severity="info">{payrollOnboarding.disabled_reason}</Alert>
                  ) : null}
                </>
              ) : (
                <Alert severity="info">{payrollOnboardingError || "Payroll onboarding will be available once your employer connects Check payroll."}</Alert>
              )}
            </Stack>
          </Paper>
        ) : null}
        <MobileEmployeeHome
          bookingProvider={bookingProvider}
          loading={!permissions || isLoading}
          jobsLoading={jobsLoading}
          jobsError={jobsError}
          displayName={displayName}
          profileImageUrl={profileImageUrl}
          managerViewingEmployee={managerViewingEmployee}
          onBackToManager={() => navigate("/manager/dashboard")}
          shortcuts={shortcuts}
          todaysJobs={jobsLoading ? [] : todayJobs.map((job) => ({
            ...job,
            dispatch_status: String(job?.dispatch?.status || "not_started").toLowerCase(),
            assignment_preview: assignmentPreview(job.assignments, job.timezone),
          }))}
          onOpenJob={(job) => openJobDetail(job)}
          onAddPhoto={(job) => openJobDetail(job, "photos")}
          onDispatchJob={handleDispatchJob}
        />
      </Stack>

      <EmployeeWorkOrderDetailDialog
        open={detailOpen}
        workOrderId={selectedWorkOrderId}
        initialSection={detailSection}
        onClose={() => {
          setDetailOpen(false);
          setDetailSection("");
          setSelectedWorkOrderId(null);
        }}
      />
    </ManagementFrame>
  );
};

export default RecruiterHomePage;
