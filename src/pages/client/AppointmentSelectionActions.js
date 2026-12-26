import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import ShoppingBasketOutlined from "@mui/icons-material/ShoppingBasketOutlined";
import ExpandMore from "@mui/icons-material/ExpandMore";
import { useTranslation } from "react-i18next";
import { api } from "../../utils/api";
import { useLocation } from "react-router-dom";
import { useNavWithEmbed } from "../../embed";
import { getTenantHostMode } from "../../utils/tenant";
import { requestTransactionalNavigation } from "../../utils/transactionalFrameBridge";
import { CART_CHANGED_EVENT, CartTypes, loadCart, saveCart, setCartTenantContext, startCartBridge } from "../../utils/cart";
import { activeServiceSelections, appointmentPrice, changeAppointment, mergeAppointment, selectionRemaining } from "../../utils/appointmentCart";
import PackageRecurringSelection from "./PackageRecurringSelection";
import { formatCurrency } from "../../utils/formatters";
import { getActiveCurrency } from "../../utils/currency";

export function useAppointmentSelection(slug) {
  const [state, setState] = useState({ slug: null, items: [], info: null, ready: false });
  const [expired, setExpired] = useState(false);
  const navigate = useNavWithEmbed();
  const location = useLocation();
  const changeId = new URLSearchParams(location.search).get("change_selection");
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
    if ((slot.service_id && String(slot.service_id) !== String(service.id)) ||
        (slot.employee_id && String(slot.employee_id) !== String(artist.id))) {
      throw new Error("This selection has changed. Please select the appointment again.");
    }
    setCartTenantContext(slug);
    const active = activeServiceSelections(loadCart(), minutes);
    const items = changeId ? changeAppointment(active, changeId, service, artist, slot) :
      mergeAppointment(active, service, artist, slot, { minutes });
    saveCart(items, slug);
    if (JSON.stringify(loadCart()) !== JSON.stringify(items)) {
      throw new Error("Unable to save this appointment. Please try again.");
    }
    setState(prev => ({ ...prev, items }));
    return items;
  }, [ready, minutes, slug, changeId]);
  const saveSeries = (service, artist, slots) => {
    if (!ready || !(minutes > 0) || !slots.length) throw new Error("Booking selection settings are unavailable.");
    setCartTenantContext(slug);
    const now = Date.now();
    let items = activeServiceSelections(loadCart(), minutes, now);
    for (const slot of slots) items = mergeAppointment(items, service, artist, slot, { minutes, now });
    if (items.length > 64) throw new Error("Your basket has reached its selection limit.");
    saveCart(items, slug);
    setState(prev => ({ ...prev, items }));
  };
  const base = getTenantHostMode() === "custom" ? "" : `/${slug}`;
  const browse = () => {
    const href = `${base}/services`;
    if (window.parent !== window && requestTransactionalNavigation(window.parent, href)) return;
    navigate(href);
  };
  const change = item => navigate(`${base}/services/${item.service_id}?employee_id=${item.artist_id}&change_selection=${encodeURIComponent(item.id)}`);
  const remove = id => {
    setCartTenantContext(slug);
    const items = loadCart().filter(item => item.id !== id);
    saveCart(items, slug);
    setState(prev => ({ ...prev, items }));
  };
  return { slug, changeId, ready, minutes, items: state.slug === slug ? state.items : [], expired, info: state.info, save, saveSeries, browse, remove, change, viewBasket: () => navigate(`${base}/basket`) };
}

const buttonSx = { textTransform: "none", color: "var(--page-btn-bg, var(--sched-primary))", borderColor: "var(--page-btn-bg, var(--sched-primary))", minWidth: 0 };
const primarySx = { ...buttonSx, color: "var(--page-btn-color, #ffffff)", backgroundColor: "var(--page-btn-bg, var(--sched-primary))", "&:hover": { backgroundColor: "var(--page-btn-bg-hover, var(--page-btn-bg, var(--sched-primary)))" } };

export function AppointmentSelectionActions({ selection, service, artist, slot, onReview, onSaved, preferredPackageId, children }) {
  const { t } = useTranslation();
  const [error, setError] = useState("");
  const price = appointmentPrice(service, artist);
  const priceLabel = service?.provider_prices && price != null
    ? formatCurrency(price, selection.info?.display_currency || getActiveCurrency())
    : null;
  const proceed = review => {
    setError("");
    try {
      selection.save(service, artist, slot);
      if (review) onReview(slot); else selection.browse();
    } catch (e) { setError(e.message); }
  };
  return <Stack spacing={1} sx={{ mt: 1.5 }}>
    <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: "anywhere" }}>{artist?.full_name || artist?.name} · {slot.date} · {slot.start_time} ({slot.timezone}){priceLabel && " · " + priceLabel}</Typography>
    {price == null && <Alert severity="warning">{t("booking.providerPriceUnavailable", "Choose an available provider to see the current price.")}</Alert>}
    {selection.changeId && <Typography variant="caption">{t("booking.smart.changeDeadline", "Changing this appointment keeps its original selection deadline.")}</Typography>}
    <Button variant="contained" sx={primarySx} disabled={!selection.ready || price == null} onClick={() => proceed(true)}>{selection.changeId ? t("booking.smart.saveChange", "Save Change & Review") : t("booking.smart.continue", "Continue")}</Button>
    {!selection.changeId && <>
      <Button variant="outlined" sx={buttonSx} disabled={!selection.ready || price == null || !(selection.minutes > 0)} onClick={() => proceed(false)}>{t("booking.smart.addAnotherService", "+ Add Another Service")}</Button>
      <PackageRecurringSelection selection={selection} service={service} artist={artist} slot={slot}
        preferredPackageId={preferredPackageId} onSaved={onSaved} />
    </>}
    {children}
    {error && <Alert severity="warning">{error}</Alert>}
  </Stack>;
}

export function AppointmentSelectionSummary({ selection, hasCurrentSelection = false }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const items = selection.items.filter(item => ![CartTypes.PRODUCT, CartTypes.PACKAGE].includes(item.type));
  if (!items.length && !selection.expired) return null;
  const times = items.map(item => selectionRemaining(item, selection.minutes, now)).filter(value => value != null && value > 0);
  const left = times.length ? Math.ceil(Math.min(...times) / 1000) : null;
  const total = items.reduce((sum, item) => sum + (item.client_package_id ? 0 : Number(item.price || 0)) + (item.addons || []).reduce((cost, addon) => cost + Number(addon.base_price || 0), 0), 0);
  const currency = selection.info?.display_currency || getActiveCurrency();
  const countdown = left == null ? null : `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  return <Box sx={{ mt: 1.5, p: 1.25, border: "1px solid var(--page-border-color, rgba(0,0,0,.15))", borderRadius: 2 }}>
    {selection.expired && <Alert severity="info" sx={{ mb: 1 }}>{t("booking.smart.expired", "A selection expired. Choose an available time again.")}</Alert>}
    {!!items.length && <Stack spacing={0.75}>
      <Box component="details" sx={{ "&[open] .basket-expand": { transform: "rotate(180deg)" } }}>
        <Box component="summary" sx={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 1, listStyle: "none", "&::-webkit-details-marker": { display: "none" } }}>
          <ShoppingBasketOutlined fontSize="small" />
          <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
            {items.length === 1 ? t("booking.smart.oneAppointment", "1 appointment") : t("booking.smart.manyAppointments", { defaultValue: `${items.length} appointments`, count: items.length })}
            {total > 0 && ` · ${formatCurrency(total, currency)}`}
            {countdown && ` · ${countdown} ${t("booking.smart.remaining", "remaining")}`}
          </Typography>
          <ExpandMore className="basket-expand" fontSize="small" />
        </Box>
        <Stack spacing={0.75} sx={{ mt: 1 }}>
          {total > 0 && <Typography variant="body2">{t("booking.smart.estimated", "Estimated total")} {formatCurrency(total, currency)}</Typography>}
          <Typography variant="caption">{t("booking.smart.recheck", "Availability is checked again when you complete your booking.")}</Typography>
          {items.map(item => <Stack key={item.id} spacing={0.25} sx={{ borderTop: "1px solid var(--page-border-color, rgba(0,0,0,.15))", pt: 0.75 }}>
            <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{item.service_name} · {item.artist_name}</Typography>
            <Typography variant="caption" sx={{ overflowWrap: "anywhere" }}>{item.date} {item.start_time} ({item.timezone})</Typography>
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap">
              {!item.client_package_id && Number(item.price) > 0 && <Typography variant="caption">{formatCurrency(item.price, currency)}</Typography>}
              <Stack direction="row">
                {!item.recurrence_token && <Button size="small" onClick={() => selection.change(item)} sx={buttonSx}>{t("booking.smart.change", "Change")}</Button>}
                <Button size="small" onClick={() => selection.remove(item.id)} sx={buttonSx}>{t("booking.smart.remove", "Remove")}</Button>
              </Stack>
            </Stack>
          </Stack>)}
        </Stack>
      </Box>
      {!hasCurrentSelection && <Button variant="outlined" onClick={selection.viewBasket} sx={buttonSx}>{t("booking.smart.reviewBasket", "Review Basket")}</Button>}
    </Stack>}
  </Box>;
}
