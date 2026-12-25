import React, { useId } from "react";
import { Button, Checkbox, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";

const getDepartmentArray = (raw) =>
  Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
    ? Object.values(raw)
    : [];

export default function EmployeeDepartmentFilter({
  departments, departmentFilter, setDepartmentFilter, includeArchivedEmployees, setIncludeArchivedEmployees,
}) {
  const { t } = useTranslation();
  const tManager = (key, fallback) => t(key, { defaultValue: fallback });
  const labelId = useId();
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={2}
      alignItems={{ xs: "stretch", sm: "center" }}
      sx={{ mb: 2 }}
    >
      <FormControl size="small" fullWidth>
        <InputLabel id={labelId}>
          {tManager("manager.employeeManagement.department", "Department")}
        </InputLabel>
        <Select
          labelId={labelId}
          label={tManager("manager.employeeManagement.department", "Department")}
          value={departmentFilter}
          onChange={(e) => {
            setDepartmentFilter(e.target.value);
          }}
        >
          <MenuItem value="">
            {tManager("manager.employeeManagement.allDepartments", "All Departments")}
          </MenuItem>
          {getDepartmentArray(departments).map((d) => (
            <MenuItem key={d.id} value={d.id}>
              {d.name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <Button
        variant="text"
        onClick={() => {
          setDepartmentFilter("");
        }}
        sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}
      >
        {tManager("manager.employeeManagement.clearFilter", "Clear filter")}
      </Button>
      {setIncludeArchivedEmployees && <FormControlLabel
        control={
          <Checkbox
            checked={includeArchivedEmployees}
            onChange={(e) => setIncludeArchivedEmployees(e.target.checked)}
          />
        }
        label={tManager("manager.employeeManagement.showArchived", "Show archived employees")}
      />}
    </Stack>
  );
}
