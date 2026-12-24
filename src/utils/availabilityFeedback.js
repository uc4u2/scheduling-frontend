// Responses come from the availability mutation endpoint, not calendar estimates.
export function availabilityFeedback(result = {}, t = (_key, options) => options.defaultValue.replace("{{count}}", options.count)) {
  const deleted = Math.max(0, Number(result.deleted ?? result.removed) || 0);
  const booked = Math.max(0, Number(result.skipped_booked) || 0);
  const managerCreated = Math.max(0, Number(result.skipped_manager_created) || 0);
  const parts = [deleted
    ? t("availabilityFeedback.closed", { count: deleted, defaultValue: "Availability slots closed: {{count}}." })
    : t("availabilityFeedback.none", { defaultValue: "No availability slots were closed." })];
  if (booked) parts.push(t("availabilityFeedback.booked", { count: booked, defaultValue: "Slots with existing appointments skipped: {{count}}." }));
  if (managerCreated) parts.push(t("availabilityFeedback.protected", { count: managerCreated, defaultValue: "Manager-created slots protected: {{count}}." }));
  return parts.join(" ");
}

export async function postEmployeeAvailabilityAction(api, action, payload) {
  const { data } = await api.post(`/api/employee/availability/${action}`, payload);
  return data || {};
}
