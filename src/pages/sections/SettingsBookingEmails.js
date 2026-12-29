import { useBookingSurface } from "../../components/signature/BookingSurfaces";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import api from "../../utils/api";
import BookingNotificationPreferences from "../../components/booking/BookingNotificationPreferences";

const EMPTY_SETTINGS = {
  customer_opening_message: "",
  customer_preparation_instructions: "",
  customer_closing_message: "",
  operational_opening_message: "",
  operational_closing_message: "",
  show_company_logo: false,
};

const DEFAULT_LIMITS = {
  customer_opening_message: 600,
  customer_preparation_instructions: 1200,
  customer_closing_message: 600,
  operational_opening_message: 600,
  operational_closing_message: 600,
};

const FIELDS = [
  {
    key: "customer_opening_message",
    label: "Customer opening message",
    help: "A short welcome shown before the appointment details.",
    rows: 3,
    audience: "customer",
  },
  {
    key: "customer_preparation_instructions",
    label: "Preparation / arrival instructions",
    help: "Share what the client should bring, do, or know before arriving.",
    rows: 4,
    audience: "customer",
  },
  {
    key: "customer_closing_message",
    label: "Customer closing message / signature",
    help: "A friendly sign-off shown near the end of the confirmation.",
    rows: 3,
    audience: "customer",
  },
  {
    key: "operational_opening_message",
    label: "Artist/manager opening message",
    help: "Shared introduction for provider and permitted team-booking copies.",
    rows: 3,
    audience: "operational",
  },
  {
    key: "operational_closing_message",
    label: "Artist/manager closing message",
    help: "Shared sign-off for provider and permitted manager copies.",
    rows: 3,
    audience: "operational",
  },
];

const errorMessage = (error, fallback) =>
  error?.response?.data?.error || error?.message || fallback;

const normalizeSettings = (value = {}) => ({
  ...EMPTY_SETTINGS,
  ...value,
  show_company_logo: Boolean(value?.show_company_logo),
});

const contactValues = ({ call, text, email }) => ({ call, text, email });

const settingsEqual = (left, right) =>
  Object.keys(EMPTY_SETTINGS).every((key) => left?.[key] === right?.[key]);

export default function SettingsBookingEmails() {
  const surface = useBookingSurface();
  const token = useMemo(() => localStorage.getItem("token") || "", []);
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [contacts, setContacts] = useState(null);
  const [savedContacts, setSavedContacts] = useState(null);
  const [savedSettings, setSavedSettings] = useState(EMPTY_SETTINGS);
  const [limits, setLimits] = useState(DEFAULT_LIMITS);
  const [editable, setEditable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [audience, setAudience] = useState("customer");
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [resolvedLogo, setResolvedLogo] = useState({
    url: null,
    source: "none",
    source_label: "No company logo found",
    manage_path: "/manager/dashboard?view=company-profile",
  });

  const dirty = useMemo(
    () => !settingsEqual(settings, savedSettings) || (contacts && ["call", "text", "email"].some(key => contacts[key] !== savedContacts?.[key])),
    [savedSettings, settings, contacts, savedContacts]
  );

  const applyResponseMetadata = (data) => {
    setLimits({ ...DEFAULT_LIMITS, ...(data?.limits || {}) });
    setEditable(Boolean(data?.editable));
    setContacts(data?.contacts || null);
    setSavedContacts(data?.contacts || null);
    setResolvedLogo((current) => ({ ...current, ...(data?.resolved_logo || {}) }));
  };

  const replaceWithResponse = (data) => {
    const next = normalizeSettings(data?.settings);
    setSettings(next);
    setSavedSettings(next);
    applyResponseMetadata(data);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get("/api/manager/booking-email-settings", { headers });
        if (!cancelled) {
          const next = normalizeSettings(data?.settings);
          setSettings(next);
          setSavedSettings(next);
          setLimits({ ...DEFAULT_LIMITS, ...(data?.limits || {}) });
          setEditable(Boolean(data?.editable));
          setContacts(data?.contacts || null);
          setSavedContacts(data?.contacts || null);
          setResolvedLogo((current) => ({ ...current, ...(data?.resolved_logo || {}) }));
        }
      } catch (error) {
        if (!cancelled) setNotice({ severity: "error", text: errorMessage(error, "Could not load booking email settings.") });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [headers]);

  useEffect(() => {
    if (loading) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const { data } = await api.post(
          "/api/manager/booking-email-settings/preview",
          { audience, settings, ...(contacts && { contacts: contactValues(contacts) }) },
          { headers }
        );
        if (!cancelled) setPreview(data);
      } catch (error) {
        if (!cancelled) {
          setPreview(null);
          setNotice({ severity: "error", text: errorMessage(error, "Could not render the preview.") });
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [audience, headers, loading, settings, contacts]);

  const updateField = (key, value) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    const submitted = normalizeSettings(settings);
    setSaving(true);
    try {
      const { data } = await api.put(
        "/api/manager/booking-email-settings",
        contacts !== savedContacts ? { ...submitted, contacts: contactValues(contacts) } : submitted,
        { headers }
      );
      const saved = normalizeSettings(data?.settings);
      setSavedSettings(saved);
      setSettings((current) => (
        settingsEqual(current, submitted) ? saved : current
      ));
      applyResponseMetadata(data);
      setNotice({ severity: "success", text: "Booking email content saved." });
    } catch (error) {
      setNotice({ severity: "error", text: errorMessage(error, "Could not save booking email content.") });
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    try {
      const { data } = await api.delete("/api/manager/booking-email-settings", { headers });
      replaceWithResponse(data);
      setResetOpen(false);
      setNotice({ severity: "success", text: "Booking emails reset to Schedulaa defaults." });
    } catch (error) {
      setNotice({ severity: "error", text: errorMessage(error, "Could not reset booking email content.") });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;
  }

  return (
    <Stack spacing={2.5} sx={surface}>
      <Box>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
          <Typography variant="h6">Booking Emails</Typography>
          <Typography
            variant="caption"
            color={dirty ? "warning.main" : "success.main"}
            sx={{ fontWeight: 700 }}
          >
            {dirty ? "Unsaved changes" : "Saved"}
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Active managers can preview, save, and reset the shared booking confirmations for this company. Branding and appointment details continue to use your existing company settings.
        </Typography>
      </Box>

      <Grid container spacing={{ xs: 0, lg: 3 }} sx={{ rowGap: { xs: 2, lg: 0 } }}>
        <Grid item xs={12} lg={5} sx={{ minWidth: 0 }}>
          <Stack spacing={2}>
            {FIELDS.filter((field) => field.audience === audience).map((field) => {
              const limit = limits[field.key] || DEFAULT_LIMITS[field.key];
              const value = settings[field.key] || "";
              return (
                <TextField
                  key={field.key}
                  label={field.label}
                  InputLabelProps={{ shrink: true }}
                  value={value}
                  onChange={(event) => updateField(field.key, event.target.value)}
                  multiline
                  minRows={field.rows}
                  fullWidth
                  inputProps={{ maxLength: limit }}
                  helperText={`${field.help} Leave blank to use the Schedulaa default message. ${value.length}/${limit}`}
                />
              );
            })}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1.25}>
                <FormControlLabel
                  control={(
                    <Switch
                      checked={Boolean(settings.show_company_logo)}
                      onChange={(event) => updateField("show_company_logo", event.target.checked)}
                      inputProps={{ "aria-label": "Show company logo in booking emails" }}
                    />
                  )}
                  label="Show company logo in booking emails"
                />
                <Typography variant="caption" color="text.secondary">
                  Shared by customer and artist/manager confirmations. Company Profile logos take priority over the published website-header fallback.
                </Typography>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  {resolvedLogo.url ? (
                    <Box
                      component="img"
                      src={resolvedLogo.url}
                      alt="Resolved company logo"
                      sx={{ maxWidth: 140, maxHeight: 55, width: "auto", height: "auto", objectFit: "contain" }}
                    />
                  ) : (
                    <Box sx={{ px: 1.5, py: 1, bgcolor: "action.hover", borderRadius: 1 }}>
                      <Typography variant="caption" color="text.secondary">No logo</Typography>
                    </Box>
                  )}
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {resolvedLogo.source_label || "No company logo found"}
                    </Typography>
                    <Button
                      component="a"
                      href={resolvedLogo.manage_path || "/manager/dashboard?view=company-profile"}
                      size="small"
                      sx={{ px: 0, minWidth: 0 }}
                    >
                      Manage logo
                    </Button>
                  </Box>
                </Stack>
              </Stack>
            </Paper>
            {contacts && <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography fontWeight={600}>Contact business</Typography>
              <Typography variant="body2" color="text.secondary">
                Use the public business phone and email from your published website.
              </Typography>
              {contacts.phone && <Typography variant="body2">{contacts.phone}</Typography>}
              {contacts.address && <Typography variant="body2">{contacts.address}</Typography>}
              {["call", "text", "email"].map(key => (
                <FormControlLabel key={key} label={`${key[0].toUpperCase() + key.slice(1)} business`}
                  control={<Switch checked={Boolean(contacts[key])}
                    disabled={!editable || saving || !(key === "email" ? contacts.address : contacts.phone)}
                    onChange={e => setContacts({ ...contacts, [key]: e.target.checked })}/>}/>
              ))}
              <Typography variant="caption" display="block" color="text.secondary">
                Enable Text only if this number accepts SMS. Customers use their own messaging app.
              </Typography>
            </Paper>}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <Button variant="contained" onClick={save} disabled={!editable || saving || !dirty}>
                {saving ? "Saving…" : "Save changes"}
              </Button>
              <Button variant="outlined" color="inherit" onClick={() => setResetOpen(true)} disabled={!editable || saving}>
                Reset to Schedulaa defaults
              </Button>
            </Stack>
          </Stack>
        </Grid>

        <Grid item xs={12} lg={7} sx={{ minWidth: 0 }}>
          <Paper variant="outlined" sx={{ overflow: "hidden" }}>
            <Box sx={{ px: 2, pt: 1.5 }}>
              <Typography variant="subtitle1">Preview</Typography>
              <Typography variant="caption" color="text.secondary">
                Uses fictional sample data and reflects unsaved changes. No booking or email is created.
              </Typography>
              <Tabs value={audience} onChange={(_, value) => setAudience(value)} variant="scrollable" scrollButtons="auto">
                <Tab value="customer" label="Customer confirmation" sx={{ flex: 1, minWidth: 0, whiteSpace: "normal", px: 1 }} />
                <Tab value="operational" label="Artist/manager notification" sx={{ flex: 1, minWidth: 0, whiteSpace: "normal", px: 1 }} />
              </Tabs>
            </Box>
            <Divider />
            <Box sx={{ p: 2 }}>
              {previewLoading && !preview ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress size={28} /></Box>
              ) : (
                <>
                  <Typography variant="caption" color="text.secondary">Subject</Typography>
                  <Typography variant="body2" sx={{ mb: 1.5 }}>{preview?.subject || "Rendering preview…"}</Typography>
                  <Box sx={{ position: "relative" }}>
                    {previewLoading && <CircularProgress size={20} sx={{ position: "absolute", right: 12, top: 12, zIndex: 1 }} />}
                    <Box
                      component="iframe"
                      title={`${audience} booking email preview`}
                      sandbox=""
                      srcDoc={preview?.html || ""}
                      sx={{ width: "100%", minHeight: 680, border: "1px solid", borderColor: "divider", bgcolor: "common.white" }}
                    />
                  </Box>
                </>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>
      {contacts && <BookingNotificationPreferences/>}

      <Dialog open={resetOpen} onClose={() => !saving && setResetOpen(false)}>
        <DialogTitle>Reset booking email content?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This clears the five shared messages and turns off the booking-email logo. It does not delete the company logo or change branding, notification preferences, booking settings, or tenant data.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResetOpen(false)} disabled={saving}>Cancel</Button>
          <Button color="error" variant="contained" onClick={reset} disabled={saving}>Reset</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(notice)} autoHideDuration={4000} onClose={() => setNotice(null)}>
        <Alert severity={notice?.severity || "info"} onClose={() => setNotice(null)} sx={{ width: "100%" }}>
          {notice?.text}
        </Alert>
      </Snackbar>
    </Stack>
  );
}
