import React, { useState } from "react";
import { Alert, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import PermissionHelp from "./PermissionHelp";
import { useTranslation } from "react-i18next";
import api from "../../utils/api";

export const bookingFields = [
  ["allow_cancel_bookings", "cancel"],
  ["allow_mark_no_show", "noShow"],
  ["allow_view_clients", "clients"],
];

export function BookingPermissionFields({ employee, disabled, onChange, accessLabel }) {
  const { t } = useTranslation();
  return (
    <>
      {bookingFields.map(([field, key]) => (
        <Stack key={field} direction="row" alignItems="center" spacing={1}>
          <FormControlLabel
            label={accessLabel ? <>
              <Typography variant="body2">{t(`permissions.${key}Label`)}</Typography>
              <Typography variant="caption" color="text.secondary">{accessLabel(field)}</Typography>
            </> : t(`permissions.${key}Label`)}
            sx={{ flex: 1, minWidth: 0 }}
            control={
              <Checkbox
                size="small"
                checked={employee[field] === true}
                disabled={disabled}
                onChange={event => onChange(field, event.target.checked)}
              />
            }
          />
          <PermissionHelp text={t(`permissions.${key}Help`)} />
        </Stack>
      ))}
    </>
  );
}

export default function EmployeeBookingPermissions({ employee, onSaved, disabled, onChange, accessLabel }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const protectedAccount = employee.is_primary === true;
  const [error, setError] = useState(false);

  if (onChange) {
    return <BookingPermissionFields employee={employee} disabled={disabled} onChange={onChange} accessLabel={accessLabel} />;
  }

  const save = async (field, value) => {
    if (protectedAccount || saving) return;
    setSaving(true);
    setError(false);
    try {
      await api.patch(`/manager/recruiters/${employee.id}`, { [field]: value });
      onSaved(field, value);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {protectedAccount && <Alert severity="info">{t("permissions.primaryProtected")}</Alert>}
      <BookingPermissionFields employee={employee} disabled={saving || protectedAccount} onChange={save} />
      {error && <Alert severity="error">{t("settings.common.saveError")}</Alert>}
    </>
  );
}
