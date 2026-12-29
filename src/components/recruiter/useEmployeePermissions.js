import { useEffect, useState } from "react";
import api from "../../utils/api";

// Presentation only. Delegated staff can open the dashboard for their own modules.
export function hasManagerWorkspaceAccess(permissions) {
  return Boolean(permissions?.is_manager || permissions?.can_manage_onboarding ||
    permissions?.can_manage_onboarding_limited || permissions?.can_manage_shifts ||
    permissions?.can_manage_payroll || ["self", "all"].includes(permissions?.checkout_scope));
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
      api.get("/api/employee/permissions", {
        headers: { Authorization: `Bearer ${token}` },
        params: includeDashboard ? { include_dashboard: 1 } : undefined,
      }).then(({ data }) => {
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
