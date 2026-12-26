import React from "react";
import RecruiterTabs from "../../components/recruiter/RecruiterTabs";
import useRecruiterTabsAccess from "../../components/recruiter/useRecruiterTabsAccess";
import ManagementFrame from "../../components/ui/ManagementFrame";
import SettingsAiAssistants from "../sections/SettingsAiAssistants";

export default function EmployeeAiAssistantPage() {
  const { allowHrAccess, isLoading } = useRecruiterTabsAccess();
  return (
    <ManagementFrame fullWidth>
      <RecruiterTabs allowHrAccess={allowHrAccess} isLoading={isLoading} />
      <SettingsAiAssistants employeeOnly />
    </ManagementFrame>
  );
}
