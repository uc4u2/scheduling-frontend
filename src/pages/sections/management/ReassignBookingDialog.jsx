import { useBookingDialog, summaryPanel } from "../../../components/signature/BookingSurfaces";
import React, { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { api } from "../../../utils/api";
import { recruiterDisplayName } from "../../../utils/teamAvailabilityPresentation";

export default function ReassignBookingDialog({ booking, recruiters, departments, onClose, onSuccess, currentArtist }) {
  const dialog = useBookingDialog();
  const { t } = useTranslation();
  const [department, setDepartment] = useState(String(booking.recruiter?.department_id ?? booking.department_id ?? ""));
  const [artist, setArtist] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const candidates = recruiters.filter(row => (!department || String(row.department_id) === department) &&
    String(row.id) !== String(booking.recruiter?.id ?? booking.recruiter_id) && !row.archived_at);
  const proposed = candidates.find(r => String(r.id) === artist);
  const save = async () => {
    if (saving || !artist) return;
    setSaving(true);
    setError("");
    try {
      await api.post(`/api/manager/bookings/${booking.id}/reassign`, { recruiter_id: artist });
      onClose();
      onSuccess();
    } catch (e) {
      setError(e?.response?.data?.error || t("manager.bookings.snackbar.reassignFailed"));
      setSaving(false);
    }
  };
  return (
    <Dialog sx={dialog} open onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("manager.bookings.dialog.reassign.title")}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {dialog && <Stack spacing={0.75} sx={summaryPanel}>
            <Typography fontWeight={700}>{[booking.client?.full_name, booking.service?.name].filter(Boolean).join(" · ")}</Typography>
            <Typography variant="body2">{[booking.local_date, booking.local_start_time, booking.appointment_timezone].filter(Boolean).join(" · ")}</Typography>
            <Typography>Current employee · {currentArtist || recruiterDisplayName(booking.recruiter || {})}</Typography>
            {proposed && <Typography fontWeight={700}>New employee · {recruiterDisplayName(proposed)}</Typography>}
          </Stack>}
          {error && <Alert severity="error">{error}</Alert>}
          <TextField select label={t("manager.bookings.filters.department")} value={department} disabled={saving}
            onChange={e => { setDepartment(e.target.value); setArtist(""); }}>
            <MenuItem value="">{t("manager.bookings.filters.allDepartments")}</MenuItem>
            {departments.map(d => <MenuItem key={d.id} value={String(d.id)}>{d.name}</MenuItem>)}
          </TextField>
          <TextField select label={t("manager.bookings.filters.employee")} value={artist} disabled={saving}
            onChange={e => setArtist(e.target.value)}>
            {candidates.map(r => <MenuItem key={r.id} value={String(r.id)}>{recruiterDisplayName(r)}</MenuItem>)}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>{dialog && currentArtist ? "Back" : t("manager.bookings.dialog.reassign.cancel")}</Button>
        <Button variant="contained" onClick={save} disabled={!artist || saving}>{t("manager.bookings.dialog.reassign.confirm")}</Button>
      </DialogActions>
    </Dialog>
  );
}
