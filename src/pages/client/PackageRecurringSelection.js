import React, { useEffect, useState } from "react";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { api } from "../../utils/api";
import { CLIENT_SESSION_STATE_EVENT, readClientCredential } from "../../utils/clientSession";

export function useRecurringPackages(slug, enabled, serviceId, startUtc) {
  const [packages, setPackages] = useState([]);
  useEffect(() => {
    let active = true;
    let generation = 0;
    const load = () => {
      const requestGeneration = ++generation;
      setPackages([]);
      if (!slug || !enabled || readClientCredential().kind !== "client") return;
      api.get(`/public/${slug}/recurring-packages`, {
        params: { service_id: serviceId || undefined, start_utc: startUtc || undefined },
        noCompanyHeader: true,
      }).then(({ data }) => {
        if (active && generation === requestGeneration) setPackages(Array.isArray(data) ? data : []);
      }).catch(() => { if (active && generation === requestGeneration) setPackages([]); });
    };
    load();
    window.addEventListener(CLIENT_SESSION_STATE_EVENT, load);
    return () => { active = false; window.removeEventListener(CLIENT_SESSION_STATE_EVENT, load); };
  }, [slug, enabled, serviceId, startUtc]);
  return packages;
}

const patterns = [
  ["daily", "Daily"], ["weekly", "Weekly"], ["biweekly", "Every two weeks"],
  ["three_weeks", "Every three weeks"], ["four_weeks", "Every four weeks"],
  ["monthly_date", "Monthly on the same date"], ["monthly_weekday", "Monthly on the same weekday of the month"],
];

export default function PackageRecurringSelection({ selection, service, artist, slot, preferredPackageId, onSaved }) {
  const { t } = useTranslation();
  const packages = useRecurringPackages(selection.slug, Boolean(selection.info?.recurring_package_enabled && service?.allow_packages), service?.id, slot?.start_utc);
  const eligible = packages.filter(pkg => pkg.maximum >= 2);
  const [open, setOpen] = useState(false);
  const [packageId, setPackageId] = useState(preferredPackageId ? String(preferredPackageId) : "");
  const [pattern, setPattern] = useState("weekly");
  const [count, setCount] = useState(2);
  const [result, setResult] = useState(null);
  const [choices, setChoices] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pkg = eligible.find(item => String(item.id) === packageId);
  const used = selection.items.filter(item => String(item.client_package_id) === packageId).length;
  const available = Math.max(0, (pkg?.available_credits || 0) - used);
  const maximum = Math.min(pkg?.maximum || 0, available);
  useEffect(() => { setResult(null); setChoices({}); setError(""); }, [packageId, pattern, count, slot?.start_utc]);

  if (!eligible.length) return null;
  const preview = async () => {
    setBusy(true); setError(""); setResult(null);
    try {
      const { data } = await api.post(`/public/${selection.slug}/recurring-preview`, {
        ...slot, service_id: service.id, artist_id: artist.id, client_package_id: Number(packageId),
        pattern, count: Number(count), cart: selection.items,
      }, { noCompanyHeader: true });
      setResult(data);
      setChoices(Object.fromEntries(data.occurrences.filter(row => row.status === "available").map(row => [row.index, "0"])));
    } catch (err) {
      setError(err.response?.data?.error || t("booking.recurring.previewError", "Unable to check availability. Please try again."));
    } finally { setBusy(false); }
  };
  const rows = result?.occurrences || [];
  const accepted = rows.filter(row => choices[row.index] != null && choices[row.index] !== "exclude").map(row => row.options[Number(choices[row.index])]).filter(Boolean);
  const unresolved = rows.some(row => choices[row.index] == null);
  const append = () => {
    try {
      selection.saveSeries(service, artist, accepted);
      setOpen(false); setResult(null); onSaved?.();
    } catch (err) { setError(err.message); }
  };
  if (!open) return <Button variant="outlined" onClick={() => setOpen(true)} disabled={!selection.ready || !(selection.minutes > 0)}
    sx={{ textTransform: "none", color: "var(--page-btn-bg, var(--sched-primary))", borderColor: "var(--page-btn-bg, var(--sched-primary))" }}>
    {t("booking.recurring.repeatAppointment", "Repeat Appointment")}
  </Button>;
  return <Stack spacing={1.25} sx={{ border: "1px solid var(--page-border-color, rgba(0,0,0,.15))", p: 1.5, borderRadius: 2,
    "& .MuiButton-contained:not(.Mui-disabled)": { backgroundColor: "var(--page-btn-bg, var(--sched-primary))", color: "var(--page-btn-color, #fff)" },
    "& .MuiButton-text": { color: "var(--page-btn-bg, var(--sched-primary))" },
    "& .MuiButton-root": { textTransform: "none" }
  }}>
    <Typography variant="subtitle2">{t("booking.recurring.title", "Schedule recurring sessions")}</Typography>
    <Typography variant="body2">{artist.full_name || artist.name} · {slot.date} {slot.start_time} ({slot.timezone})</Typography>
    <TextField size="small" select SelectProps={{ native: true }} InputLabelProps={{ shrink: true }} label={t("booking.recurring.package", "Choose package")} value={pkg ? packageId : ""} onChange={e => setPackageId(e.target.value)}>
      <option value="" disabled>{t("booking.recurring.selectPackage", "Select a package")}</option>
      {eligible.map(item => <option key={item.id} value={String(item.id)}>{item.name} ({item.available_credits} {t("booking.recurring.credits", "credits")})</option>)}
    </TextField>
    {pkg && <Typography variant="caption">{t("booking.recurring.availableCredits", { defaultValue: `${available} uncommitted ${available === 1 ? "credit" : "credits"} available after your basket selections.`, count: available })}</Typography>}
    <TextField size="small" select SelectProps={{ native: true }} InputLabelProps={{ shrink: true }} label={t("booking.recurring.repeat", "Repeat")} value={pattern} onChange={e => setPattern(e.target.value)}>
      {patterns.map(([value, label]) => <option key={value} value={value}>{t(`booking.recurring.pattern.${value}`, label)}</option>)}
    </TextField>
    <TextField size="small" type="number" label={t("booking.recurring.count", "Total appointments (including first)")} value={count}
      inputProps={{ min: 2, max: Math.max(2, maximum), step: 1 }} onChange={e => setCount(e.target.value)} />
    {pkg && Number(count) > maximum && <Alert severity="warning">{t("booking.recurring.limit", { defaultValue: `You can select up to ${maximum} appointments with this package and the business limit.`, count: maximum })}</Alert>}
    <Button variant="contained" disabled={!pkg || busy || !Number.isInteger(Number(count)) || Number(count) < 2 || Number(count) > maximum}
      onClick={preview}>{busy ? t("booking.recurring.checking", "Checking availability…") : t("booking.recurring.check", "Check Availability")}</Button>
    {!!rows.length && <>
      <Typography variant="subtitle2">{t("booking.recurring.results", "Review requested appointments")}</Typography>
      <Typography variant="caption">{t("booking.recurring.resolve", "Choose an alternative or exclude each unavailable appointment. Availability will be checked again at booking.")}</Typography>
      {rows.map(row => <Stack key={row.index} spacing={0.5} sx={{ borderBottom: "1px solid rgba(0,0,0,.12)", pb: 1 }}>
        <Typography variant="body2">{row.requested_date} · {row.requested_time} · {t(`booking.recurring.status.${row.status}`, { available: "Available", unavailable: "Unavailable", ambiguous: "Choose time occurrence", missing_date: "Date does not occur this month" }[row.status])}</Typography>
        <TextField size="small" select SelectProps={{ native: true }} InputLabelProps={{ shrink: true }} label={t("booking.recurring.choice", "Appointment choice")} value={choices[row.index] ?? ""} onChange={e => setChoices(prev => ({ ...prev, [row.index]: e.target.value }))}>
          <option value="" disabled>{t("booking.recurring.choose", "Choose an option")}</option>
          {row.options.map((option, index) => <option key={option.start_utc} value={String(index)}>{option.date} {option.start_time} ({new Date(option.start_utc).toLocaleTimeString("en-GB", { timeZone: option.timezone, hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset" })})</option>)}
          <option value="exclude">{t("booking.recurring.exclude", "Exclude this appointment")}</option>
        </TextField>
      </Stack>)}
      <Typography variant="body2">{t("booking.recurring.required", { defaultValue: `${accepted.length} package ${accepted.length === 1 ? "credit" : "credits"} required`, count: accepted.length })}</Typography>
      <Button variant="contained" disabled={unresolved || !accepted.length || accepted.length > maximum} onClick={append}>
        {t("booking.recurring.add", { defaultValue: `Add ${accepted.length} ${accepted.length === 1 ? "appointment" : "appointments"} to basket`, count: accepted.length })}
      </Button>
    </>}
    {error && <Alert severity="warning">{error}</Alert>}
    <Button onClick={() => { setOpen(false); setResult(null); }}>{t("booking.recurring.close", "Back to appointment")}</Button>
  </Stack>;
}
