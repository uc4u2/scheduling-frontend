import { useEffect, useState } from "react";
import api from "../../utils/api";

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
