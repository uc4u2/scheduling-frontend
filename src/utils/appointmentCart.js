import { CartTypes } from "./cart";

export function appointmentPrice(service, artist) {
  const providerPrices = service?.provider_prices;
  if (providerPrices) {
    const price = providerPrices[String(artist?.id)];
    if (price == null || !Number.isFinite(Number(price)) || Number(price) < 0) {
      return null;
    }
    return Number(price);
  }
  return Number(service?.base_price ?? 0);
}

export function sameAppointment(item, candidate) {
  if ((item.type || CartTypes.SERVICE) !== CartTypes.SERVICE ||
      String(item.service_id) !== String(candidate.service_id) ||
      String(item.artist_id) !== String(candidate.artist_id)) return false;
  if (item.start_utc && candidate.start_utc) {
    return Date.parse(item.start_utc) === Date.parse(candidate.start_utc);
  }
  if (item.availability_id != null && candidate.availability_id != null &&
      String(item.availability_id) !== String(candidate.availability_id)) return false;
  return item.date === candidate.date && item.start_time === candidate.start_time;
}

export function selectionRemaining(item, currentMinutes, now = Date.now()) {
  const start = Date.parse(item?.hold_started_at);
  const minutes = Number(item?.hold_duration_minutes ?? currentMinutes);
  if (!Number.isFinite(start) || !Number.isFinite(minutes) || minutes <= 0) return null;
  return start + minutes * 60_000 - now;
}

export function mergeAppointment(items, service, artist, slot, { minutes, now = Date.now() } = {}) {
  if (items.some(item => [CartTypes.PRODUCT, CartTypes.PACKAGE].includes(item.type))) {
    throw new Error("Please complete or clear your current basket before booking a service.");
  }
  const price = appointmentPrice(service, artist);
  if (price == null) throw new Error("Choose an available provider to see the current price.");
  const line = {
    id: `${service.id}-${artist?.id}-${slot.start_utc || [slot.date, slot.start_time, slot.availability_id].join("-")}`,
    type: CartTypes.SERVICE,
    service_id: service.id,
    service_name: service.name,
    price,
    ...(service.provider_prices ? { provider_price_selected: true } : {}),
    duration: service.duration,
    allow_packages: Boolean(service.allow_packages),
    artist_name: artist?.full_name || artist?.name || "Provider",
    artist_id: artist?.id,
    date: slot.date,
    start_time: slot.start_time,
    end_time: slot.end_time,
    start_utc: slot.start_utc || null,
    end_utc: slot.end_utc || null,
    availability_id: slot.availability_id ?? slot.id ?? null,
    timezone: slot.timezone || null,
    addon_ids: slot.addon_ids || [],
    addons: slot.addons || [],
    couponApplied: false,
    coupon: null,
    tip_mode: "percent",
    tip_value: 0,
    tip_amount: 0,
    quantity: 1,
    ...(slot.client_package_id && slot.recurrence_token ? {
      client_package_id: slot.client_package_id, recurrence_token: slot.recurrence_token,
    } : {}),
    hold_started_at: new Date(now).toISOString(),
    ...(Number.isFinite(minutes) && minutes > 0 ? { hold_duration_minutes: minutes } : {}),
  };
  const existing = items.find(item => sameAppointment(item, line));
  if (existing && slot.recurrence_token && (existing.client_package_id !== slot.client_package_id || existing.recurrence_token !== slot.recurrence_token)) {
    throw new Error("This appointment is already in your basket. Remove it before selecting it for this series.");
  }
  const saved = existing ? {
    ...existing,
    ...line,
    addon_ids: existing.addon_ids ?? line.addon_ids,
    addons: existing.addons ?? line.addons,
    couponApplied: existing.couponApplied ?? line.couponApplied,
    coupon: existing.coupon ?? line.coupon,
    tip_mode: existing.tip_mode ?? line.tip_mode,
    tip_value: existing.tip_value ?? line.tip_value,
    tip_amount: existing.tip_amount ?? line.tip_amount,
    hold_started_at: existing.hold_started_at || line.hold_started_at,
    hold_duration_minutes: existing.hold_duration_minutes,
  } : line;
  if (existing) return [...items.filter(item => !sameAppointment(item, line)), saved];
  return [...items, saved];
}

export function activeServiceSelections(items, minutes, now = Date.now()) {
  return items.filter(item => {
    if ([CartTypes.PRODUCT, CartTypes.PACKAGE].includes(item.type)) return true;
    const remaining = selectionRemaining(item, minutes, now);
    return remaining == null || remaining > 0;
  });
}

export function changeAppointment(items, id, service, artist, slot) {
  const existing = items.find(item => item.id === id);
  if (!existing || existing.recurrence_token || String(existing.service_id) !== String(service.id)) {
    throw new Error("This selection is unavailable for editing. Choose an appointment again.");
  }
  const candidate = { ...slot, artist_id: artist.id, service_id: service.id };
  if (sameAppointment(existing, candidate)) return items;
  if (items.some(item => item.id !== id && sameAppointment(item, candidate))) {
    throw new Error("This appointment is already in your basket.");
  }
  const [replacement] = mergeAppointment([], service, artist, slot);
  return items.map(item => item.id === id ? {
    ...replacement,
    addon_ids: existing.addon_ids || [],
    addons: existing.addons || [],
    couponApplied: existing.couponApplied,
    coupon: existing.coupon,
    tip_mode: existing.tip_mode,
    tip_value: existing.tip_value,
    tip_amount: existing.tip_amount,
    client_package_id: existing.client_package_id,
    package_auto_opt_out: existing.package_auto_opt_out,
    hold_started_at: existing.hold_started_at,
    hold_duration_minutes: existing.hold_duration_minutes,
  } : item);
}
