import { useEffect, useState } from "react";

const invalidation = "schedulaa:today-invalidated";
const scheduleEvents = ["slots:refresh", "booking:changed"];

// Only a signal crosses tabs. A receiver always reads its own authorized snapshot.
export function observeScheduleWrites(api, scope) {
  if (!scope || !api.interceptors?.response) return undefined;
  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("schedulaa:today:" + scope) : null;
  const notify = () => window.dispatchEvent(new Event(invalidation));
  if (channel) channel.onmessage = notify;
  const interceptor = api.interceptors.response.use(response => {
    const { url, method } = response.config || {};
    if (/^(post|put|patch|delete)$/i.test(method) &&
        /\/(bookings?|book-client|booking-draft\/create|appointments?|shifts?|time-entries|shift-swap-requests)(\/|\?|$)/.test(url || "")) {
      notify();
      channel?.postMessage("refresh");
    }
    return response;
  });
  return () => {
    api.interceptors.response.eject(interceptor);
    channel?.close();
  };
}

export function useTodaySnapshot(api, scope, workspace, enabled, summarize) {
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const identity = scope && enabled ? scope + "/" + workspace : null;
  useEffect(() => {
    if (!identity) return;
    let disposed = false;
    let generation = 0;
    let request, delay, boundary;
    const visible = () => document.visibilityState !== "hidden";
    const cancel = () => {
      clearTimeout(delay);
      clearTimeout(boundary);
      generation++;
      request?.abort();
    };
    const read = async () => {
      if (disposed || !visible()) return;
      const current = ++generation;
      request = new AbortController();
      setResult({ identity, loading: true });
      try {
        const { data } = await api.get("/api/workspace/today", {
          params: { workspace }, signal: request.signal,
        });
        if (disposed || current !== generation) return;
        const snapshot = summarize(data, scope, workspace);
        if (!snapshot) {
          setResult({ identity, unavailable: true });
          return;
        }
        const received = Date.now();
        const midnight = data.next_day_at ? Date.parse(data.next_day_at) : snapshot.now.plus({ days: 1 }).startOf("day").toMillis();
        const midnightDelay = midnight - snapshot.now.toMillis();
        const times = snapshot.visits.filter(item => item.status === "booked")
          .flatMap(item => [item.start.toMillis(), item.end.toMillis()])
          .filter(at => at > snapshot.now.toMillis() && at < midnight).sort((a, b) => a - b);
        const tick = () => {
          if (disposed || current !== generation || !visible()) return;
          const elapsed = Math.max(0, Date.now() - received);
          if (midnightDelay > 0 && elapsed >= midnightDelay) {
            read();
            return;
          }
          const now = snapshot.now.plus({ milliseconds: elapsed });
          const value = {
            ...snapshot, now, updatedAt: snapshot.now,
            current: snapshot.visits.filter(item => item.status === "booked" && item.start <= now && item.end > now),
            upcoming: snapshot.visits.filter(item => item.status === "booked" && item.start > now),
          };
          setResult({ identity, value });
          const next = times.find(at => at > now.toMillis()) || midnight;
          if (next > now.toMillis()) boundary = setTimeout(tick, next - now.toMillis());
        };
        tick();
      } catch (error) {
        if (disposed || current !== generation) return;
        setResult({ identity, unavailable: [404, 405, 403].includes(error.response?.status) });
      }
    };
    const invalidate = () => {
      cancel();
      if (visible()) delay = setTimeout(read, 120);
    };
    const onShow = event => { if (event.persisted) invalidate(); };
    const events = [...scheduleEvents, invalidation, "online"];
    for (const event of events) window.addEventListener(event, invalidate);
    document.addEventListener("visibilitychange", invalidate);
    window.addEventListener("pageshow", onShow);
    read();
    return () => {
      disposed = true;
      cancel();
      for (const event of events) window.removeEventListener(event, invalidate);
      document.removeEventListener("visibilitychange", invalidate);
      window.removeEventListener("pageshow", onShow);
    };
  }, [api, scope, workspace, identity, revision, summarize]);
  return {
    result: identity && result?.identity === identity ? result : null,
    retry: () => setRevision(value => value + 1),
  };
}
