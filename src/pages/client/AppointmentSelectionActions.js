import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { api } from "../../utils/api";
import { useNavWithEmbed } from "../../embed";
import { getTenantHostMode } from "../../utils/tenant";
import { requestTransactionalNavigation } from "../../utils/transactionalFrameBridge";
import { CART_CHANGED_EVENT, CartTypes, loadCart, saveCart, setCartTenantContext, startCartBridge } from "../../utils/cart";
import { activeServiceSelections, mergeAppointment, selectionRemaining } from "../../utils/appointmentCart";
import { formatCurrency } from "../../utils/formatters";
import { getActiveCurrency } from "../../utils/currency";

export function useAppointmentSelection(slug) {
  const [state, setState] = useState({ slug: null, items: [], info: null, ready: false });
  const [expired, setExpired] = useState(false);
  const navigate = useNavWithEmbed();
  useEffect(() => {
    if (!slug) return undefined;
    let active = true;
    setCartTenantContext(slug);
    setState({ slug, items: loadCart(), info: null, ready: false });
    let stop = () => {};
    const finish = items => {
      stop();
      if (active) setState(prev => ({ ...prev, items, ready: true }));
    };
    stop = startCartBridge({ tenantSlug: slug, onHydrate: finish });
    const timer = setTimeout(() => finish(loadCart()), 1200);
    const sync = () => { if (active) setState(prev => ({ ...prev, items: loadCart() })); };
    window.addEventListener(CART_CHANGED_EVENT, sync);
    api.get(`/public/${slug}/company-info`, { noCompanyHeader: true, noAuth: true })
      .then(({ data }) => { if (active) setState(prev => ({ ...prev, info: data || {} })); })
      .catch(() => { if (active) setState(prev => ({ ...prev, info: {} })); });
    return () => { active = false; stop(); clearTimeout(timer); window.removeEventListener(CART_CHANGED_EVENT, sync); };
  }, [slug]);
  const minutes = Number(state.info?.booking_hold_minutes);
  const ready = state.slug === slug && state.ready && !!state.info;
  useEffect(() => {
    if (!ready) return undefined;
    const tick = () => {
      const current = Date.now();
      const stored = loadCart();
      const valid = activeServiceSelections(stored, minutes, current);
      if (valid.length !== stored.length) {
        setExpired(true);
        saveCart(valid, slug);
        setState(prev => ({ ...prev, items: valid }));
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [ready, minutes, slug]);
  const save = useCallback((service, artist, slot) => {
    if (!ready || !Number.isFinite(minutes) || minutes <= 0) throw new Error("Unable to load the booking selection settings. Please try again.");
    if (!service?.id || !artist?.id || !slot?.date || !slot?.start_time) throw new Error("Select an available date, time and provider first.");
    setCartTenantContext(slug);
    const items = mergeAppointment(activeServiceSelections(loadCart(), minutes), service, artist, slot, { minutes });
    saveCart(items, slug);
    setState(prev => ({ ...prev, items }));
    return items;
  }, [ready, minutes, slug]);
  const base = getTenantHostMode() === "custom" ? "" : `/${slug}`;
  const browse = () => {
    const href = `${base}/services`;
    if (window.parent !== window && requestTransactionalNavigation(window.parent, href)) return;
    navigate(href);
  };
  const remove = id => {
    setCartTenantContext(slug);
    const items = loadCart().filter(item => item.id !== id);
    saveCart(items, slug);
    setState(prev => ({ ...prev, items }));
  };
  return { ready, minutes, items: state.slug === slug ? state.items : [], expired, info: state.info, save, browse, remove, viewBasket: () => navigate(`${base}/basket`) };
}

const buttonSx = { textTransform: "none", color: "var(--page-btn-bg, var(--sched-primary))", borderColor: "var(--page-btn-bg, var(--sched-primary))", minWidth: 0 };
const primarySx = { ...buttonSx, color: "var(--page-btn-color, #ffffff)", backgroundColor: "var(--page-btn-bg, var(--sched-primary))", "&:hover": { backgroundColor: "var(--page-btn-bg-hover, var(--page-btn-bg, var(--sched-primary)))" } };

export function AppointmentSelectionActions({ selection, service, artist, slot, onReview, onSaved, children }) {
  const { t } = useTranslation();
  const [error, setError] = useState("");
  const proceed = review => {
    setError("");
    try {
      // Preserve the old Review entry during a company-info transport failure.
      if (review && selection.ready && !(selection.minutes > 0)) { onReview(slot); return; }
      selection.save(service, artist, slot);
      if (review) onReview(slot); else onSaved?.();
    } catch (e) { setError(e.message); }
  };
  return <Stack spacing={1} sx={{ mt: 1.5 }}>
    <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: "anywhere" }}>{artist?.full_name || artist?.name} · {slot.date} · {slot.start_time} ({slot.timezone})</Typography>
    <Button variant="contained" sx={primarySx} disabled={!selection.ready} onClick={() => proceed(true)}>{t("booking.smart.reviewContinue", "Review & Continue")}</Button>
    <Button variant="outlined" sx={buttonSx} disabled={!selection.ready || !(selection.minutes > 0)} onClick={() => proceed(false)}>{t("booking.smart.saveAnother", "Save & Add Another")}</Button>
    {children}
    {error && <Alert severity="warning">{error}</Alert>}
  </Stack>;
}

export function AppointmentSelectionSummary({ selection }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const items = selection.items.filter(item => ![CartTypes.PRODUCT, CartTypes.PACKAGE].includes(item.type));
  if (!items.length && !selection.expired) return null;
  const times = items.map(item => selectionRemaining(item, selection.minutes, now)).filter(value => value != null && value > 0);
  const left = times.length ? Math.ceil(Math.min(...times) / 1000) : null;
  const total = items.reduce((sum, item) => sum + (item.client_package_id ? 0 : Number(item.price || 0)) + (item.addons || []).reduce((cost, addon) => cost + Number(addon.base_price || 0), 0), 0);
  return <Box sx={{ mt: 1.5, p: 1.5, border: "1px solid var(--page-border-color, rgba(0,0,0,.15))", borderRadius: 2 }}>
    {selection.expired && <Alert severity="info" sx={{ mb: 1 }}>{t("booking.smart.expired", "A selection expired. Choose an available time again.")}</Alert>}
    {!!items.length && <Stack spacing={0.75}>
      <Typography variant="subtitle2">{items.length === 1 ? t("booking.smart.oneSelected", "1 appointment selected") : t("booking.smart.manySelected", { defaultValue: "{{count}} appointments selected", count: items.length })}</Typography>
      <Typography variant="body2">{t("booking.smart.estimated", "Estimated total")} {formatCurrency(total, selection.info?.display_currency || getActiveCurrency())}</Typography>
      {left != null && <Typography variant="caption">{t("booking.smart.earliest", "Earliest selection expires in")} {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</Typography>}
      <Typography variant="caption">{t("booking.smart.recheck", "Availability is checked again when you complete your booking.")}</Typography>
      <Box component="details"><Box component="summary" sx={{ cursor: "pointer", fontSize: "0.875rem" }}>{t("booking.smart.details", "Selected appointments")}</Box>
        {items.map(item => <Stack key={item.id} direction="row" alignItems="center" justifyContent="space-between" gap={1}><Typography variant="caption" sx={{ overflowWrap: "anywhere" }}>{item.service_name} · {item.artist_name} · {item.date} {item.start_time} ({item.timezone})</Typography><Button size="small" onClick={() => selection.remove(item.id)} sx={buttonSx}>{t("booking.smart.remove", "Remove")}</Button></Stack>)}
      </Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={0.75}><Button variant="outlined" onClick={selection.viewBasket} sx={buttonSx}>{t("booking.smart.basket", "View Basket")}</Button><Button onClick={selection.browse} sx={buttonSx}>{t("booking.smart.browse", "Browse other services")}</Button></Stack>
    </Stack>}
  </Box>;
}
