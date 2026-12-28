import React, { useEffect, useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Button, FormControlLabel,
  Stack, Switch, Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import api from "../../utils/api";

const events = [
  ["confirmation", "New appointment assigned"],
  ["reschedule", "Appointment rescheduled"],
  ["cancellation", "Appointment cancelled"],
  ["reassignment", "Appointment reassigned"],
];

export default function BookingNotificationPreferences() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const endpoint = "/api/employee/booking-notifications";
  useEffect(() => {
    let active = true;
    api.get(endpoint).then(({ data }) => {
      if (active && data?.events) setSettings(data);
    }).catch(() => {
      if (active) setError("Could not load your booking email preferences.");
    });
    return () => { active = false; };
  }, []);

  const update = async changes => {
    setSaving(true);
    setError("");
    try {
      const { data } = await api.put(endpoint, changes);
      setSettings(data);
    } catch {
      setError("Could not save your notification preferences.");
    } finally {
      setSaving(false);
    }
  };

  if (!settings && !error) return null;
  return (
    <Accordion disableGutters variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreIcon/>}>
        <Typography fontWeight={600}>My booking notifications</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1}>
          <Typography variant="body2">
            {settings?.manager ? "Your own and team booking choices in your profile still apply." :
              "These emails concern appointments assigned to you."}
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          {settings && events.map(([key, label]) => {
            const selected = settings.events[key];
            return (
              <Stack key={key} spacing={0.25}>
                <FormControlLabel label={label} control={<Switch disabled={saving}
                  checked={selected ?? key === "confirmation"}
                  onChange={event => update({ [key]: event.target.checked })}/>}/>
                {selected === undefined && key !== "confirmation" &&
                  <Typography variant="caption" color="text.secondary">
                    Existing emails continue. Enable to include all supported changes.
                  </Typography>}
              </Stack>
            );
          })}
          {settings && <Button size="small" disabled={saving} onClick={() => update(
            Object.fromEntries(events.map(([key]) => [key, false]))
          )}>Turn off all booking notifications</Button>}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
