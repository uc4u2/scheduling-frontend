import React, { useState } from "react";
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, MenuItem, Stack, TextField, Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import api from "../../utils/api";
import PermissionHelp from "./PermissionHelp";
import EmployeeBookingPermissions, { bookingFields } from "./EmployeeBookingPermissions";
import PermissionEmployeePicker from "./PermissionEmployeePicker";

const groups = [
  ["team", [
    ["can_manage_shifts", "supervisor"],
    ["can_collect_payments_self", "payment"],
    ["can_manage_payroll", "payroll"],
  ]],
  ["people", [
    ["can_manage_onboarding", "hr"],
    ["can_manage_onboarding_limited", "limitedHr"],
  ]],
];

const copyFields = [...groups.flatMap(([, fields]) => fields), ...bookingFields];
const routineGrants = ["allow_cancel_bookings", "allow_mark_no_show"];

function CopyPermissionsDialog({ departments, employee, onSave, onClose, saving, error }) {
  const { t } = useTranslation();
  const [source, setSource] = useState(null);
  const [selected, setSelected] = useState([]);
  const differences = source ? copyFields.filter(([field]) => Boolean(source[field]) !== Boolean(employee[field])) : [];
  const conflictingHr = ["can_manage_onboarding", "can_manage_onboarding_limited"].every(field =>
    selected.includes(field) ? source[field] : employee[field]);
  const changes = Object.fromEntries(selected.map(field => [field, Boolean(source[field])]));
  const expected = Object.fromEntries(selected.map(field => [field, Boolean(employee[field])]));

  function chooseSource(row) {
    setSource(row);
    setSelected(row ? routineGrants.filter(field => Boolean(row[field]) !== Boolean(employee[field])) : []);
  }

  function toggle(field, checked) {
    setSelected(previous => checked ? [...previous, field] : previous.filter(item => item !== field));
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose} aria-labelledby="copy-title">
      <DialogTitle id="copy-title">{t("permissions.copy")} · {employee.first_name} {employee.last_name}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2">{t("permissions.copyHelp")}</Typography>
          <PermissionEmployeePicker departments={departments} excludeId={employee.id} selectedId={source?.id || ""} onSelect={chooseSource} />
          {source && !differences.length && <Typography>{t("permissions.noChanges")}</Typography>}
          {differences.map(([field, key]) => (
            <Stack key={field}>
              <FormControlLabel control={<Checkbox disabled={saving} checked={selected.includes(field)}
                onChange={event => toggle(field, event.target.checked)} />}
                label={t("permissions." + (source[field] ? "add" : "remove")) + " · " + t(`permissions.${key}Label`)} />
              {field === "can_manage_shifts" && !source[field] && employee.effective_permissions?.checkout_scope === "all" && (
                <Alert severity="warning">{t("permissions.stopSupervising")}</Alert>
              )}
              {!routineGrants.includes(field) && (
                <Typography variant="body2" color="text.secondary">{t(`permissions.${key}Help`)}</Typography>
              )}
            </Stack>
          ))}
          {conflictingHr && <Alert severity="warning">{t("permissions.replaceLimited")}</Alert>}
          {error && <Alert severity="error">{t("permissions.copyError")}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={onClose}>{t("availabilityFeedback.cancel")}</Button>
        <Button variant="contained" disabled={saving || !selected.length || conflictingHr}
          onClick={() => onSave({ copy_from_id: source.id, expected_grants: expected, ...changes })}>
          {t("permissions.saveCopy")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function EmployeePermissionEditor({ departments, employee, onSaved, onHistory, children }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [copying, setCopying] = useState(false);
  const [pending, setPending] = useState(null);
  const effective = employee.effective_permissions;
  const locked = saving || employee.is_primary === true || employee.status === "inactive";
  const individualLocked = locked || employee.is_manager;
  const role = employee.is_manager ? "manager" : "recruiter";

  async function save(patch) {
    if (locked) return;
    setPending(null);
    setSaving(true);
    setError(false);
    try {
      const { data } = await api.patch(`/manager/recruiters/${employee.id}`, patch);
      onSaved(data);
      setCopying(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  function changeGrant(field, value) {
    const patch = { [field]: value };
    if (field === "can_use_employee_ai" && !value) {
      setPending({ patch, message: t("permissions.employeeAiRevoke") });
      return;
    }
    if (field === "can_manage_team_checkout" && value) {
      setPending({ patch, message: t("permissions.teamCheckoutHelp") });
      return;
    }
    if (field === "can_manage_shifts" && !value && !employee.is_manager && effective?.checkout_scope === "all") {
      setPending({ patch, message: t("permissions.stopSupervising") });
      return;
    }
    if (field === "can_manage_onboarding" && value && employee.can_manage_onboarding_limited) {
      setPending({
        patch: { ...patch, can_manage_onboarding_limited: false },
        message: t("permissions.replaceLimited"),
      });
      return;
    }
    save(patch);
  }

  // These labels describe the server's answer. Only the stored flags control
  // the checkboxes, so editing one grant never copies inherited access.
  const accessLabel = field => t(`permissions.${employee.permission_sources?.[field] || "savedOnly"}`);
  const availabilityFields = ["can_create_availability", "can_edit_availability", "can_close_slots"];
  const availableActions = availabilityFields.filter(field => effective?.[field] === true);

  const roleName = value => t(value === "manager" ? "permissions.manager" : "permissions.employee");
  return (
    <Stack spacing={2}>
      {employee.status === "inactive" && <Alert severity="info">{t("permissions.archived")}</Alert>}
      {employee.is_primary && <Alert severity="info">{t("permissions.primaryProtected")}</Alert>}
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField
          select size="small" fullWidth label={t("permissions.role")} value={role} disabled={locked}
          onChange={event => setPending({
            patch: { role: event.target.value },
            message: t(event.target.value === "manager" ? "permissions.promote" : "permissions.demote"),
          })}
        >
          <MenuItem value="recruiter">{roleName("recruiter")}</MenuItem>
          <MenuItem value="manager">{roleName("manager")}</MenuItem>
        </TextField>
        <PermissionHelp text={t("permissions.roleHelp")} />
      </Stack>
      {children}
      {!employee.is_manager && !employee.is_primary && employee.status !== "inactive" && (
        <Button size="small" sx={{ alignSelf: "flex-start" }} disabled={locked}
          onClick={() => { setError(false); setCopying(true); }}>
          {t("permissions.copy")}
        </Button>
      )}
      {copying && (
        <CopyPermissionsDialog departments={departments} employee={employee} saving={saving} error={error} onSave={save}
          onClose={() => { setError(false); setCopying(false); }} />
      )}
      {(employee.employee_ai_enabled || employee.can_use_employee_ai) && !employee.is_manager && (
        <Stack spacing={0.5}>
          <Stack direction="row" alignItems="center">
            <FormControlLabel control={<Checkbox checked={Boolean(employee.can_use_employee_ai)}
              disabled={individualLocked} onChange={event => changeGrant("can_use_employee_ai", event.target.checked)} />}
              label={t("permissions.employeeAi")} />
            <PermissionHelp text={t("permissions.employeeAiRevoke")} />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t(employee.employee_ai_enabled ? "permissions.employeeAiManagerHelp" : "permissions.employeeAiInactive")}
          </Typography>
          {employee.employee_ai_enabled && effective?.can_use_employee_ai && (
            <>
              <Typography variant="body2">
                {availableActions.length
                  ? [t("permissions.employeeAiActions"), ...availableActions.map(field => t(`permissions.${field}`))].join(" · ")
                  : t("permissions.employeeAiNoChanges")}
              </Typography>
              <Typography variant="body2" color="text.secondary">{t("permissions.employeeAiPending")}</Typography>
            </>
          )}
        </Stack>
      )}
      {effective?.is_manager && <Alert severity="info">{t("permissions.managerInherited")}</Alert>}
      {effective?.checkout_scope === "all" && !effective.is_manager && (
        <Alert severity="info">{t("permissions.supervisorInherited")}</Alert>
      )}
      <Typography variant="body2" color="text.secondary">{t("permissions.explanation")}</Typography>
      {groups.map(([name, fields]) => (
        <Stack key={name} spacing={1}>
          <Typography variant="subtitle2">{t(`permissions.${name}`)}</Typography>
          {fields.map(([field, key]) => (
            <Stack key={field} direction="row" alignItems="center" spacing={1}>
              <FormControlLabel sx={{ flex: 1, minWidth: 0 }}
                label={<>
                  <Typography variant="body2">{t(`permissions.${key}Label`)}</Typography>
                  <Typography variant="caption" color="text.secondary">{accessLabel(field)}</Typography>
                </>}
                control={<Checkbox
                  checked={Boolean(employee[field])}
                  disabled={locked || (field === "can_manage_onboarding_limited" && Boolean(employee.can_manage_onboarding))}
                  onChange={event => changeGrant(field, event.target.checked)}
                />}
              />
              <PermissionHelp text={t(`permissions.${key}Help`)} />
            </Stack>
          ))}
          {name === "team" && employee.can_manage_shifts && !employee.is_manager && employee.workspace_permissions && (
            <Stack direction="row" alignItems="center">
              <FormControlLabel sx={{ flex: 1 }} control={<Checkbox
                checked={effective?.can_manage_team_checkout === true}
                disabled={individualLocked}
                onChange={event => changeGrant("can_manage_team_checkout", event.target.checked)}
              />} label={<>
                <Typography variant="body2">{t("permissions.teamCheckout")}</Typography>
                <Typography variant="caption">{accessLabel("can_manage_team_checkout")}</Typography>
              </>} />
              <PermissionHelp text={t("permissions.teamCheckoutHelp")} />
            </Stack>
          )}
        </Stack>
      ))}
      <Typography variant="subtitle2">{t("permissions.bookings")}</Typography>
      <EmployeeBookingPermissions employee={employee} disabled={locked} onChange={changeGrant} accessLabel={accessLabel} />
      {employee.permission_sources && (
        <Stack spacing={0.5}>
          <Typography variant="subtitle2">{t("permissions.availability")}</Typography>
          <Typography variant="body2" color="text.secondary">{t("permissions.availabilityHelp")}</Typography>
          {availabilityFields.map(field => (
            <Stack key={field} spacing={0.5} direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }}>
              <Stack sx={{ flex: 1 }}>
                <Typography variant="body2">{t(`permissions.${field}`)} · {accessLabel(field)}</Typography>
                {employee.workspace_permissions && (
                  <Typography variant="caption" color="text.secondary">
                    {t("permissions.workspace")} · {t(employee.workspace_permissions[field] ? "permissions.allow" : "permissions.off")}
                    {typeof effective?.[field] === "boolean" && ` · ${t("permissions.effectiveNow")} ${t(effective[field] ? "permissions.allow" : "permissions.off")}`}
                  </Typography>
                )}
              </Stack>
              {employee.workspace_permissions && !employee.is_manager && (
                <TextField select size="small" sx={{ minWidth: 145 }} disabled={individualLocked}
                  label={t(`permissions.${field}`)} value={String(employee[field + "_override"] ?? "inherit")}
                  onChange={event => save({ [field + "_override"]: event.target.value === "inherit"
                    ? null : event.target.value === "true" })}>
                  <MenuItem value="inherit">{t("permissions.inherit")}</MenuItem>
                  <MenuItem value="true">{t("permissions.allow")}</MenuItem>
                  <MenuItem value="false">{t("permissions.deny")}</MenuItem>
                </TextField>
              )}
            </Stack>
          ))}
        </Stack>
      )}
      {error && !copying && <Alert severity="error">{t("settings.common.saveError")}</Alert>}
      <Button size="small" sx={{ alignSelf: "flex-start" }} onClick={onHistory}>{t("permissions.activity")}</Button>
      <Dialog open={Boolean(pending)} onClose={() => setPending(null)} aria-labelledby="permission-change-title">
        <DialogTitle id="permission-change-title">{employee.first_name} {employee.last_name}</DialogTitle>
        <DialogContent>{pending?.message}</DialogContent>
        <DialogActions>
          <Button onClick={() => setPending(null)}>{t("availabilityFeedback.cancel")}</Button>
          <Button variant="contained" onClick={() => save(pending.patch)}>{t("permissions.confirm")}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
