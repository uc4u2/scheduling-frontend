import React from "react";
import useEmployeePermissions from "../../components/recruiter/useEmployeePermissions";
import AllEmployeeSlotsCalendar from "./AllEmployeeSlotsCalendar";
import ClassicManagerSlots from "./ClassicManagerSlots";

// The classic module is the previous production Slots component. Remove it
// when the tenant pilot ends. A failed permission lookup keeps the classic UI.
export default function ManagerSlots(props) {
  const permissions = useEmployeePermissions(props.token);
  if (!permissions) return null;
  const Calendar = permissions.is_manager === true && permissions.booking_calendar_pilot === true
    ? AllEmployeeSlotsCalendar : ClassicManagerSlots;
  return <Calendar {...props} permissions={permissions} />;
}
