import React, { useState } from "react";
import { Button, Paper, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import EmployeePermissionEditor from "./EmployeePermissionEditor";
import PermissionEmployeePicker from "./PermissionEmployeePicker";

export default function RolesPermissionsCenter({ onHistory, onEmployees, onWorkspace, departments }) {
  const { t } = useTranslation();
  const [employee, setEmployee] = useState(null);
  return (
    <Stack spacing={2} sx={{ maxWidth: 840, mx: "auto" }}>
      <Typography variant="h5" fontWeight={600}>{t("permissions.center")}</Typography>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        <Button onClick={onWorkspace}>{t("permissions.workspace")}</Button>
        <Button onClick={onEmployees}>{t("manager.employeeManagement.title")}</Button>
      </Stack>
      <PermissionEmployeePicker departments={departments} selectedId={employee?.id || ""} onSelect={setEmployee} />
      {employee && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <EmployeePermissionEditor
            key={employee.id}
            employee={employee}
            departments={departments}
            onHistory={() => onHistory(employee)}
            onSaved={saved => setEmployee(previous => previous?.id === employee.id
              ? { ...previous, ...saved } : previous)}
          />
        </Paper>
      )}
    </Stack>
  );
}
