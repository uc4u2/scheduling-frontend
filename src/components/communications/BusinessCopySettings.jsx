import React, { useEffect, useState } from "react";
import {
  Alert, Button, Checkbox, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControlLabel, FormGroup, MenuItem, Stack, Switch, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import api from "../../utils/api";

const endpoint = "/api/manager/communications/sent/settings";

export default function BusinessCopySettings({ onClose }) {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("copies");
  const [retention, setRetention] = useState(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get(endpoint, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) {
        setSettings(data);
        setRetention(data.retention_years);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setError("Business copy settings are unavailable.");
    });
    return () => controller.abort();
  }, []);

  const save = async () => {
    setSaving(true);
    setError("");
    const { enabled, categories, revision } = settings;
    try {
      const body = tab === "retention"
        ? { retention_years: retention, revision, confirm: true }
        : { enabled, categories, revision };
      await api.put(endpoint, body);
      onClose();
    } catch (err) {
      setConfirming(false);
      setError(err.response?.status === 409
        ? "Settings changed. Close and reopen this window to review the latest settings."
        : "Unable to save settings. Check your permissions and try again.");
    } finally {
      setSaving(false);
    }
  };

  const editable = settings?.can_manage && !saving;
  const canEnable = settings?.verified && settings.recipient;
  const supportsRetention = Array.isArray(settings?.retention_options) && settings.retention_years !== undefined;
  const retentionLabel = retention === null ? "Keep until a policy is chosen" : retention + (retention === 1 ? " year" : " years");

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose} aria-labelledby="business-copy-title">
      <DialogTitle id="business-copy-title">{confirming ? "Confirm retention change" : "Email settings"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          {!settings && !error && <CircularProgress size={24} aria-label="Loading settings" />}
          {supportsRetention && !confirming && (
            <Tabs value={tab} onChange={(_, next) => { setTab(next); setError(""); }} aria-label="Email settings">
              <Tab value="copies" label="Business copies" />
              <Tab value="retention" label="Email retention" />
            </Tabs>
          )}
          {settings && !settings.can_manage && <Alert severity="info">Only the primary manager can change these settings.</Alert>}
          {settings && tab === "retention" && (
            <>
              <Typography>Changes apply only to future emails. Existing history keeps its original retention policy.</Typography>
              {!settings.verified && <Alert severity="warning">Sign in again using the primary manager’s email verification code to change retention.</Alert>}
              {confirming ? (
                <Typography fontWeight={600}>Retention for future emails · {retentionLabel}</Typography>
              ) : (
                <TextField select label="Retention for future emails" value={retention ?? "hold"}
                  disabled={!editable || !settings.verified}
                  onChange={(event) => setRetention(event.target.value === "hold" ? null : Number(event.target.value))}>
                  <MenuItem value="hold">Keep until a policy is chosen</MenuItem>
                  {settings.retention_options.map(years => (
                    <MenuItem key={years} value={years}>{years} {years === 1 ? "year" : "years"}</MenuItem>
                  ))}
                </TextField>
              )}
            </>
          )}
          {settings && tab === "copies" && (
            <>
              <Typography>
                After the email provider accepts a customer email, the primary manager receives a separate
                private copy of safe text or a summary without links or attachments.
              </Typography>
              <Typography fontWeight={600}>{settings.recipient || "No verified primary manager email"}</Typography>
              {!canEnable && <Alert severity="warning">Sign in again using the primary manager’s email verification code before enabling copies.</Alert>}
              <FormControlLabel
                label="Send business copies"
                control={<Switch checked={settings.enabled} disabled={!editable || (!canEnable && !settings.enabled)}
                  onChange={(event) => setSettings({ ...settings, enabled: event.target.checked })} />}
              />
              <FormGroup>
                {settings.available_categories.map(({ key, label }) => (
                  <FormControlLabel key={key} label={label} control={
                    <Checkbox checked={settings.categories.includes(key)} disabled={!editable || !settings.enabled}
                      onChange={(event) => setSettings({
                        ...settings,
                        categories: event.target.checked
                          ? [...settings.categories, key]
                          : settings.categories.filter((category) => category !== key),
                      })}
                    />
                  } />
                ))}
              </FormGroup>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={confirming ? () => setConfirming(false) : onClose} disabled={saving}>Cancel</Button>
        {tab === "retention" ? (
          <Button variant="contained" onClick={confirming ? save : () => setConfirming(true)}
            disabled={!editable || !settings.verified || retention === settings.retention_years}>
            {saving ? "Saving…" : confirming ? "Confirm retention" : "Review retention"}
          </Button>
        ) : (
          <Button variant="contained" onClick={save}
            disabled={!editable || (settings.enabled && (!canEnable || !settings.categories.length))}>
            {saving ? "Saving…" : "Save settings"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
