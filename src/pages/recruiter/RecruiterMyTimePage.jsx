import React from "react";
import { useSignature } from "../../components/signature/Signature";
import { Alert, Button, Stack } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import RecruiterTabs from "../../components/recruiter/RecruiterTabs";
import SecondEmployeeShiftView from "../sections/SecondEmployeeShiftView";
import ManagementFrame from "../../components/ui/ManagementFrame";
import useRecruiterTabsAccess from "../../components/recruiter/useRecruiterTabsAccess";
import { useTranslation } from "react-i18next";
import useEmployeePermissions from "../../components/recruiter/useEmployeePermissions";

const RecruiterMyTimePage = ({ token }) => {
  const { active } = useSignature();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const permissions = useEmployeePermissions(token);
  const managerViewingEmployee =
    permissions?.is_manager && location.pathname.startsWith("/employee");
  const { allowHrAccess, isLoading } = useRecruiterTabsAccess();
  const handleLocalTabChange = (value) => {
    const basePath = location.pathname.startsWith("/recruiter")
      ? "/recruiter/dashboard"
      : "/employee/dashboard";
    navigate(`${basePath}?tab=${value}`);
  };

  return (
    <ManagementFrame
      title="My Time"
      subtitle={t("permissions.myTimeHelp")}
      fullWidth
      sx={{ minHeight: "100vh", px: { xs: 1, md: 2 } }}
      disableContentCard
      contentSx={{
        p: 0,
      }}
    >
      <RecruiterTabs
        localTab="my-time"
        onLocalTabChange={handleLocalTabChange}
        allowHrAccess={allowHrAccess}
        canCreateAvailability={permissions?.can_create_availability === true}
        employeeAiEnabled={permissions?.employee_ai_enabled === true}
        isLoading={isLoading}
      />
      <Stack spacing={2} sx={{ mt: 2 }}>
        {managerViewingEmployee && (
          <Alert
            severity="info"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => navigate("/manager/dashboard")}
              >
                Back to Manager
              </Button>
            }
          >
            Viewing Employee Workspace (Manager Mode)
          </Alert>
        )}
        <SecondEmployeeShiftView hideHeading={active} employeePolish isManager={permissions?.is_manager === true} />
      </Stack>
    </ManagementFrame>
  );
};

export default RecruiterMyTimePage;
