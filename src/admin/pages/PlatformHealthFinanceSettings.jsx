import React, { useState } from "react";
import { Alert, Box, Button, Stack, TextField, Typography } from "@mui/material";
import platformAdminApi from "../../api/platformAdminApi";
import { Panel } from "./PlatformHealthCharts";

export default function FinanceSettings({ data }) {
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const settings = saved && saved.version > (data.settings?.version || 0) ? saved : data.settings || {};
  const [byService, setByService] = useState(false);
  const services = Object.keys(data.services || {});
  const input = (name, label, initial, required = false) => (
    <TextField key={name} label={label} name={name} defaultValue={initial ?? ""} required={required}
      size="small" type="number" inputProps={{ step: 0.01, min: 0, max: 1000000000 }} />
  );
  const submit = async event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const body = { version: settings.version || 0, variable_budget_usd: fields.get("variable") };
    if (byService) body.fixed_usd = Object.fromEntries(services.map(name => [name, fields.get(name)]));
    else body.fixed_total_usd = fields.get("fixed");
    if (fields.get("spend")) body.variable_month_to_date_usd = fields.get("spend");
    if (fields.get("month") || fields.get("invoice")) {
      body.invoice_month = fields.get("month");
      body.invoice_usd = fields.get("invoice");
    }
    setBusy(true);
    try {
      const response = await platformAdminApi.put("/operations/platform-health/finance", body, { timeout: 8000 });
      setSaved(response.data.settings);
      setEditing(false);
      setMessage("Saved. The next collection cycle will update estimates.");
    } catch (error) {
      setMessage(error.response?.status === 409 ? "Settings changed elsewhere. Refresh before editing again."
        : "Save could not be confirmed. Check the amounts and invoice month, then refresh.");
    } finally {
      setBusy(false);
    }
  };
  return <Panel title="Hosting estimates" note="USD · Owner only">
    <Stack gap={2}>
      <Typography variant="body2">Monthly budgets carry forward automatically. An optional month-to-date amount overrides the variable budget for this month only. Enter a closed month’s invoice to show actual spending.</Typography>
      {message && <Alert severity={editing ? "warning" : "success"}>{message}</Alert>}
      {!editing ? <Button variant="outlined" onClick={() => {
        setMessage("");
        setByService(!!settings.fixed_usd);
        setEditing(true);
      }}>Edit hosting estimates</Button> :
        <Stack component="form" onSubmit={submit} gap={2} key={settings.version || 0}>
          <Button onClick={() => setByService(!byService)} disabled={busy || !services.length}>
            {byService ? "Use a single fixed total" : "Enter fixed costs by service"}
          </Button>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))" }}>
            {byService ? services.map(name => input(name, name, settings.fixed_usd?.[name] ?? data.services[name], true))
              : input("fixed", "Fixed monthly total (USD)", settings.fixed_total_usd ?? data.fixed, true)}
            {input("variable", "Monthly variable budget (USD)", settings.variable_budget_usd, true)}
            {input("spend", "Variable spend to date (USD)", settings.month === data.month ? settings.variable_month_to_date_usd : null)}
            <TextField size="small" name="month" label="Invoice month" type="month" InputLabelProps={{ shrink: true }} />
            {input("invoice", "Actual invoice total (USD)")}
          </Box>
          <Stack direction="row" gap={1}>
            <Button variant="contained" type="submit" disabled={busy}>Save estimates</Button>
            <Button disabled={busy} onClick={() => { setEditing(false); setMessage(""); }}>Cancel</Button>
          </Stack>
        </Stack>}
    </Stack>
  </Panel>;
}
