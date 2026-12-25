import React, { useEffect, useState } from "react";
import { Alert, CircularProgress, MenuItem, Pagination, Stack, TextField, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import EmployeeDepartmentFilter from "./EmployeeDepartmentFilter";
import api from "../../utils/api";

const pageSize = 20;

export default function PermissionEmployeePicker({ onSelect, selectedId, excludeId, departments = [] }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [includeArchivedEmployees, setIncludeArchivedEmployees] = useState(false);
  const [query, setQuery] = useState("");
  const [roster, setRoster] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let current = true;
    setError(false);
    setRoster(null);
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get("/manager/recruiters", {
          params: {
            include_permissions: 1, q: query.trim(), page, per_page: pageSize,
            ...(departmentFilter ? { department_id: departmentFilter } : {}),
            ...(includeArchivedEmployees ? { include_archived: 1 } : {}),
          },
        });
        if (current) setRoster(data);
      } catch {
        if (current) setError(true);
      }
    }, query ? 250 : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, page, departmentFilter, includeArchivedEmployees]);

  const rows = roster?.recruiters.filter(row => !excludeId ||
    (row.id !== excludeId && !row.is_manager && !row.is_primary));
  return (
    <Stack spacing={2}>
      <EmployeeDepartmentFilter
        departments={departments}
        departmentFilter={departmentFilter}
        setDepartmentFilter={value => { onSelect(null); setPage(1); setDepartmentFilter(value); }}
        includeArchivedEmployees={includeArchivedEmployees}
        setIncludeArchivedEmployees={excludeId ? undefined : value => {
          onSelect(null);
          setPage(1);
          setIncludeArchivedEmployees(value);
        }}
      />
      <TextField size="small" label={t("permissions.search")} value={query}
        onChange={event => { onSelect(null); setQuery(event.target.value); setPage(1); }} />
      {error && <Alert severity="error">{t("permissions.loadError")}</Alert>}
      {!roster && !error && <CircularProgress size={24} />}
      {rows?.length === 0 && <Typography>{t("permissions.empty")}</Typography>}
      {rows?.length > 0 && (
        <TextField select size="small" label={t("permissions.choose")} value={selectedId}
          onChange={event => onSelect(rows.find(row => row.id === event.target.value))}>
          {rows.map(row => (
            <MenuItem key={row.id} value={row.id} sx={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>
              {row.first_name} {row.last_name} · {row.email} {row.status === "inactive" && t("permissions.archived")}
            </MenuItem>
          ))}
        </TextField>
      )}
      {roster?.total > pageSize && (
        <Pagination count={Math.ceil(roster.total / pageSize)} page={page} onChange={(_, value) => { onSelect(null); setPage(value); }} />
      )}
    </Stack>
  );
}
