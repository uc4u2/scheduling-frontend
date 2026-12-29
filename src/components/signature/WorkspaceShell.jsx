import React from "react";
import { Box } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import AccessTime from "@mui/icons-material/AccessTime";
import CalendarMonth from "@mui/icons-material/CalendarMonth";
import { useSignature } from "./Signature";
import RecruiterTabs from "../recruiter/RecruiterTabs";
import useEmployeePermissions, { hasManagerWorkspaceAccess } from "../recruiter/useEmployeePermissions";
import MainNav from "../../landing/components/MainNav";
import NewManagementDashboard from "../../NewManagementDashboard";

// These routes already own a manager dashboard. Only standalone pages need
// the shared drawer separately. Keep the routed content mounted across switches.
const standaloneManager = /^\/manager\/(ai-assistant-approvals|candidates|candidates-management|job-openings|interview-stages|add-recruiter|service-management|website(?:\/templates)?$|employee-availability|audit-history|attendance-calendar|employee-shift-view|payments|analytics|payroll\/(retirement|raw|audit))(\/|$)/;
export default function WorkspaceShell({ token, setToken, showAppChrome, children }) {
  const { active, account } = useSignature();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const employee = /^\/(employee|recruiter)(\/|$)/.test(pathname);
  const base = pathname.startsWith("/recruiter") ? "/recruiter" : "/employee";
  const permissions = useEmployeePermissions(active ? token : null, active && employee);
  const manager = active && standaloneManager.test(pathname) && hasManagerWorkspaceAccess(permissions);
  const operator = active && employee && permissions?.employee_id === account?.id;
  const menu = operator || manager;
  const section = pathname.split("/")[2];
  const tab = new URLSearchParams(search).get("tab");
  const safeDock = ["home", "my-training", "communications", "work-orders", "field-reports"].includes(section);
  const homeActions = [
    { label: "My Time", selected: section === "my-time", icon: <AccessTime />, onClick: () => navigate(base + "/my-time") },
    { label: permissions?.booking_provider ? "Booking Calendar" : "Calendar", shortLabel: "Calendar", selected: tab === "calendar",
      icon: <CalendarMonth />, onClick: () => navigate(base + "/dashboard?tab=calendar") },
  ];
  return (
    <>
      {showAppChrome && <MainNav token={token} setToken={setToken} workspacePermissions={active ? permissions : undefined} />}
      <Box sx={menu ? { display: { lg: "flex" }, minWidth: 0, alignItems: "flex-start" } : { display: "contents" }}>
        {manager && <NewManagementDashboard token={token} initialView={section} navigationOnly />}
        {operator && <RecruiterTabs shared localTab={tab || section} homeActions={homeActions}
          allowHrAccess={Boolean(permissions.is_manager || permissions.can_manage_onboarding || permissions.can_manage_onboarding_limited)}
          canCreateAvailability={permissions.can_create_availability === true}
          employeeAiEnabled={permissions.employee_ai_enabled === true} />}
        <Box className="main-content" sx={menu ? {
          minWidth: 0, flex: 1, pb: safeDock ? { xs: "calc(96px + env(safe-area-inset-bottom))", md: 0 } : 0,
        } : undefined}>
          {children}
        </Box>
      </Box>
    </>
  );
}
