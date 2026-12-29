import { useEffect, useState } from "react";
import api from "../../utils/api";

// Presentation only. Delegated staff can open the dashboard for their own modules.
export function hasManagerWorkspaceAccess(permissions) {
  return Boolean(permissions?.is_manager || permissions?.can_manage_onboarding ||
    permissions?.can_manage_onboarding_limited || permissions?.can_manage_shifts ||
    permissions?.can_manage_payroll || ["self", "all"].includes(permissions?.checkout_scope));
}

// Shell and Home can request the same permissions in the same mount.
// Share only an in-flight request, never a completed permission result.
const pendingPermissions = new Map();

function requestPermissions(token, includeDashboard) {
  const key = JSON.stringify([token, localStorage.getItem("company_id"), includeDashboard]);
  if (!pendingPermissions.has(key)) {
    const request = api.get("/api/employee/permissions", {
      headers: { Authorization: `Bearer ${token}` },
      params: includeDashboard ? { include_dashboard: 1 } : undefined,
    }).finally(() => pendingPermissions.delete(key));
    pendingPermissions.set(key, request);
  }
  return pendingPermissions.get(key);
}

// Never reuse cached grants from a previous employee or tenant.
export default function useEmployeePermissions(token, includeDashboard = false) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!token) return;
    let requestId = 0;
    const load = () => {
      const current = ++requestId;
      setResult(null);
      requestPermissions(token, includeDashboard).then(({ data }) => {
        if (current === requestId) setResult({ token, permissions: data || {} });
      }).catch(() => {
        if (current === requestId) setResult({ token, permissions: {} });
      });
    };
    const onPageShow = (event) => {
      if (event.persisted) load();
    };
    load();
    if (includeDashboard) window.addEventListener("pageshow", onPageShow);
    return () => {
      requestId += 1;
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [token, includeDashboard]);
  return result && result.token === token ? result.permissions : null;
}
