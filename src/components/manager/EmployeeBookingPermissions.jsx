import React, { useState } from "react";
import { Alert, Checkbox, FormControlLabel, Stack } from "@mui/material";
import PermissionHelp from "./PermissionHelp";
import { useTranslation } from "react-i18next";
import api from "../../utils/api";

const fields = [
  ["allow_cancel_bookings", "cancel"],
  ["allow_mark_no_show", "noShow"],
  ["allow_view_clients", "clients"],
];

export default function EmployeeBookingPermissions({ employee, onSaved }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const protectedAccount = employee.is_primary === true;
  const [error, setError] = useState(false);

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
      {fields.map(([field, key]) => (
        <Stack key={field} direction="row" alignItems="center" spacing={1}>
          <FormControlLabel
            label={t(`permissions.${key}Label`)}
            control={
              <Checkbox
                size="small"
                checked={employee[field] === true}
                disabled={saving || protectedAccount}
                onChange={event => save(field, event.target.checked)}
              />
            }
          />
          <PermissionHelp text={t(`permissions.${key}Help`)} />
        </Stack>
      ))}
      {error && <Alert severity="error">{t("settings.common.saveError")}</Alert>}
    </>
  );
}
