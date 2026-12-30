import { createContext, useEffect, useState } from "react";
import api from "../../utils/api";

export const PendingApprovalContext = createContext(undefined);
const CHANGED = "schedulaa:manager-approvals-changed";
const INTERVAL = 60_000;
const MAX_DELAY = 300_000;

export function notifyApprovalChange() {
  window.dispatchEvent(new Event(CHANGED));
}

// The dashboard is the sole polling owner. The drawer, shortcuts and settings
// share its count, including when navigation is mounted on standalone pages.
export default function usePendingApprovalCount({ user, enabled }) {
  const companyId = user?.company_id || user?.company?.id;
  const scope = enabled && user?.id && companyId ? companyId + ":" + user.id : "";
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    if (!scope) {
      setSnapshot(null);
      return;
    }
    let active = true;
    let blocked = false;
    let timer;
    let controller;
    let refreshQueued = false;
    let delay = INTERVAL;

    const refresh = async () => {
      if (!active || blocked || document.hidden) return;
      if (controller) {
        refreshQueued = true;
        return;
      }
      clearTimeout(timer);
      controller = new AbortController();
      const request = controller;
      try {
        const { data } = await api.get("/api/tenant-assistant/pending-count", {
          signal: request.signal,
          timeout: 15_000,
        });
        if (!active || request.signal.aborted) return;
        const count = data?.pending_approval_count;
        if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid approval count");
        delay = INTERVAL;
        setSnapshot({ scope, count });
      } catch (error) {
        if (!active || request.signal.aborted) return;
        blocked = [401, 403, 404].includes(error?.response?.status);
        if (blocked) setSnapshot({ scope, count: 0 });
        else delay = Math.min(MAX_DELAY, delay * 2);
      } finally {
        if (active && controller === request) {
          controller = null;
          if (!blocked && !document.hidden) {
            timer = setTimeout(refresh, refreshQueued ? 0 : delay);
          }
          refreshQueued = false;
        }
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        clearTimeout(timer);
        controller?.abort();
        controller = null;
        refreshQueued = false;
      } else refresh();
    };
    const onPageShow = event => { if (event.persisted) refresh(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener(CHANGED, refresh);
    refresh();
    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(CHANGED, refresh);
    };
  }, [scope]);

  return snapshot?.scope === scope ? snapshot.count : undefined;
}
