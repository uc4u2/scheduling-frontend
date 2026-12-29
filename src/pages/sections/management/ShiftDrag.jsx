import React, { useRef, useState } from "react";
import { Box, Typography } from "@mui/material";
import { addDays, format, parseISO } from "date-fns";
import { proposedShift } from "./shiftMove";

export function useShiftDrag(onMove, employees) {
  const pointer = useRef(null);
  const suppressClick = useRef(false);
  const [preview, setPreview] = useState(null);

  const start = (event, shift, timeline, edge) => {
    if (!onMove || event.button !== 0 || !event.isPrimary || pointer.current) return;
    if (event.pointerType === "touch" && !event.target.closest("[data-drag-handle]")) return;
    suppressClick.current = false;
    pointer.current = {
      id: event.pointerId, shift, timeline, edge,
      x: event.clientX, y: event.clientY, active: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const locate = (event, gesture) => {
    const { timeline, shift, edge } = gesture;
    const target = document.elementFromPoint(event.clientX, event.clientY)
      ?.closest("[data-shift-date], [data-shift-week]");
    const week = Number(target?.dataset.shiftWeek || 0);
    const sameEmployee = target?.dataset.employee === String(shift.extendedProps.recruiter_id);
    const destination = !sameEmployee && edge === "move" && employees.find(
      item => String(item.id) === target?.dataset.employee && item.is_active !== false &&
        !["archived", "inactive"].includes(item.status) && (item.timezone || item.effective_timezone)
    );
    const employee = destination ? { ...destination, timezone: destination.timezone || destination.effective_timezone } : undefined;
    const date = week && !timeline
      ? format(addDays(parseISO(shift.start.slice(0, 10)), week * 7), "yyyy-MM-dd")
      : sameEmployee || employee ? target.dataset.shiftDate : null;
    const delta = timeline ? Math.round((event.clientX - gesture.x) / timeline.scale * 2) * 30 : 0;
    const proposal = date ? proposedShift(shift, { date, delta, edge, employee }) : null;
    const invalid = !target ? "Drop on a scheduled date." : !date
      ? "Choose an active employee. Resize only within the original row."
      : "Shifts must stay within one local day. Check the times and daylight saving changes.";
    return { target, proposal, invalid, shift, x: event.clientX, y: event.clientY };
  };

  const move = event => {
    const gesture = pointer.current;
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.active && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6) return;
    gesture.active = true;
    setPreview(locate(event, gesture));
  };

  const cancel = () => {
    pointer.current = null;
    setPreview(null);
  };

  const finish = event => {
    const gesture = pointer.current;
    if (gesture?.id !== event.pointerId) return;
    cancel();
    if (!gesture.active) return;
    suppressClick.current = true;
    const { proposal, shift } = locate(event, gesture);
    if (!proposal || proposal.employee || proposal.start !== shift.start || proposal.end !== shift.end) {
      onMove(shift, proposal);
    }
  };

  const click = (event, onEdit, shift) => {
    if (event.detail && suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    onEdit(shift);
  };

  return { start, move, finish, cancel, click, preview };
}

export function DragPreview({ preview }) {
  if (!preview) return null;
  const { proposal, invalid, shift, x, y } = preview;
  return (
    <Box role="status" sx={{
      position: "fixed", pointerEvents: "none", zIndex: 1350, p: 1.25, borderRadius: 1.5,
      left: Math.max(8, Math.min(x + 14, window.innerWidth - 290)),
      top: Math.max(8, Math.min(y + 14, window.innerHeight - 104)),
      maxWidth: 274, bgcolor: "background.paper", color: "text.primary", boxShadow: 4,
      borderLeft: "4px solid", borderColor: proposal ? "primary.main" : "error.main",
    }}>
      <Typography variant="body2" fontWeight={700}>{proposal?.employee?.name || shift.extendedProps.recruiter_name}</Typography>
      <Typography variant="body2">
        {proposal ? `${proposal.start.replace("T", " ")} – ${proposal.end.replace("T", " ")}` : invalid}
      </Typography>
    </Box>
  );
}
