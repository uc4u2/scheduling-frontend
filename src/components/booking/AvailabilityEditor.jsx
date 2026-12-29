import { useBookingDialog, sheet, summaryPanel } from "../signature/BookingSurfaces";
import React, { useState } from "react";
import moment from "moment-timezone";
import { useTranslation } from "react-i18next";
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Drawer,
  Stack, TextField, Typography,
} from "@mui/material";
import api from "../../utils/api";
import { durationLabel } from "./calendarPresentation";
import { DeleteSlotDialog } from "./BookingCalendar";

const timeLabel = time => moment(time, "HH:mm").format("h:mm A");

export default function AvailabilityEditor({ slot, mobile, artist, blockUrl, onSave, onDelete, onClose, onBlocked }) {
  const { i18n } = useTranslation();
  const dialog = useBookingDialog();
  const [values, setValues] = useState({
    date: slot.localDate, start_time: slot.startHH.slice(0, 5), end_time: slot.endHH.slice(0, 5),
  });
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const valid = values.date && values.start_time && values.end_time && values.start_time < values.end_time;
  const duration = valid && moment.tz(`${values.date}T${values.end_time}`, slot.tz)
    .diff(moment.tz(`${values.date}T${values.start_time}`, slot.tz), "minutes");

  const submit = async () => {
    if (saving || !valid) return;
    setError("");
    setSaving(true);
    try {
      if (!blockUrl) {
        await onSave(values);
        return;
      }
      const { data } = await api.post(blockUrl, preview ? { ...values, version: preview.version } : values);
      if (preview) onBlocked();
      else setPreview(data);
    } catch (err) {
      setPreview(null);
      setError(err.response?.data?.error || "Could not update the slot. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  const close = () => { if (!saving) onClose(); };
  const field = (key, label) => (
    <TextField fullWidth type={key === "date" ? "date" : "time"} label={label}
      value={values[key]} disabled={saving || Boolean(preview)}
      inputProps={key === "date" ? undefined : { step: 60 }}
      InputLabelProps={{ shrink: true }}
      onChange={event => setValues({ ...values, [key]: event.target.value })}/>
  );
  const content = (
    <>
      <DialogTitle id="availability-editor-title">{blockUrl ? "Block time" : "Edit availability"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          {artist && <Typography fontWeight={700} sx={dialog ? summaryPanel : undefined}>{artist}</Typography>}
          <Typography fontWeight={600}>{values.date && new Intl.DateTimeFormat(i18n?.language || "en", {
            dateStyle: "full", timeZone: "UTC",
          }).format(new Date(values.date))}</Typography>
          <Typography variant="body2" color="text.secondary">{slot.tz}</Typography>
          {blockUrl ? (
            <Typography variant="body2">Available from {timeLabel(slot.startHH)} to {timeLabel(slot.endHH)}. Select a shorter period to block.</Typography>
          ) : field("date", "Date")}
          <Stack direction="row" spacing={1} sx={{ "& .MuiTextField-root": { minWidth: 0 }, "& input": { fontSize: 16 } }}>
            {field("start_time", "Start time")}
            {field("end_time", "End time")}
          </Stack>
          {!blockUrl && duration > 0 && <Typography variant="body2">Duration · {durationLabel(duration)}</Typography>}
          {preview && <Alert severity="info">
            <strong>Remaining availability · {durationLabel(preview.remaining_minutes)}</strong>
            {preview.after.map(part => <div key={part.start_utc}>
              {timeLabel(part.start_time)} – {timeLabel(part.end_time)}
            </div>)}
          </Alert>}
          {error && <Alert severity="error">{error}</Alert>}
          {onDelete && <Button color="error" disabled={saving} sx={{ alignSelf: "start" }}
            onClick={() => setDeleting(true)}>Delete availability</Button>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2, gap: 1, "& button": { flex: 1, minHeight: 44, textTransform: "none" } }}>
        <Button onClick={close} disabled={saving}>Cancel</Button>
        <Button variant="contained" disabled={saving || !valid} onClick={submit}>
          {!blockUrl ? "Save changes" : preview ? "Confirm block" : "Review block"}
        </Button>
      </DialogActions>
      {deleting && <DeleteSlotDialog onClose={() => setDeleting(false)} onDelete={onDelete}/>}
    </>
  );
  return mobile ? (
    <Drawer anchor="bottom" open onClose={close} sx={{ zIndex: theme => theme.zIndex.modal + 1 }} PaperProps={{
      role: "dialog", "aria-labelledby": "availability-editor-title",
      sx: { ...(dialog && sheet), maxHeight: "90dvh", borderRadius: "16px 16px 0 0", pb: "env(safe-area-inset-bottom)" },
    }}>{content}</Drawer>
  ) : (
    <Dialog sx={dialog} open onClose={close} fullWidth maxWidth="xs" aria-labelledby="availability-editor-title">{content}</Dialog>
  );
}
