import { useEffect, useState } from "react";
import api from "../../utils/api";

// Presentation only. Delegated staff can open the dashboard for their own modules.
export function hasManagerWorkspaceAccess(permissions) {
  return Boolean(permissions?.is_manager || permissions?.can_manage_onboarding ||
    permissions?.can_manage_onboarding_limited || permissions?.can_manage_shifts ||
    permissions?.can_manage_payroll || ["self", "all"].includes(permissions?.checkout_scope));
}

// Never reuse cached grants from a previous employee or tenant.
export default function useEmployeePermissions(token) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!token) return;
    let active = true;
    setResult(null);
    api.get("/api/employee/permissions", { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        if (active) setResult({ token, permissions: data || {} });
      })
      .catch(() => {
        if (active) setResult({ token, permissions: {} });
      });
    return () => { active = false; };
  }, [token]);
  return result && result.token === token ? result.permissions : null;
}
