import { useMemo } from "react";
import { useTheme, alpha } from "@mui/material/styles";
import { useSignature } from "./Signature";

const heading = { fontSize: { xs: 20, sm: 23 }, fontWeight: 750, lineHeight: 1.3, letterSpacing: "-0.02em" };
const controls = {
  "& .MuiButton-root": { minHeight: 42, lineHeight: 1.35, letterSpacing: 0, fontWeight: 650 },
  "& .MuiIconButton-root": { minWidth: 40, minHeight: 40 },
  "& .MuiInputBase-input": { fontSize: { xs: 16, sm: 14 } },
  "& .MuiOutlinedInput-root": { backgroundColor: "background.paper" },
  "& .MuiFormLabel-root": { fontSize: 14, fontWeight: 550 },
  "& .MuiButton-contained": { boxShadow: "none" },
  "& .MuiButton-contained:hover": { boxShadow: "none" },
  "& .MuiFormControlLabel-label": { fontSize: 14, lineHeight: 1.4 },
  "& .MuiTypography-caption": { fontSize: 13, lineHeight: 1.45 },
  "& .MuiButtonBase-root:focus-visible, & button:focus-visible, & a:focus-visible": {
    outline: "3px solid #ec7b30", outlineOffset: 1,
  },
  "@media (pointer: coarse)": { "& .MuiButton-root, & .MuiIconButton-root": { minHeight: 44 } },
};

export const sheet = {
  ...controls, backgroundImage: "none", overflowWrap: "anywhere",
  "& .MuiDialogTitle-root": { ...heading, p: { xs: 2, sm: 2.5 }, borderTop: "3px solid #ef8136" },
  "& .MuiDialogContent-root": { p: { xs: 1.75, sm: 2.5 }, overscrollBehaviorY: "contain", minHeight: 0 },
  "& .MuiDialogActions-root": { flexWrap: "wrap", gap: 1, px: 2, pt: 1.5,
    pb: "max(12px, env(safe-area-inset-bottom))", borderTop: "1px solid", borderColor: "divider",
    "& > :not(style) ~ :not(style)": { ml: 0 } },
};

export const bookingSurface = {
  ...controls, minWidth: 0, overflowWrap: "anywhere",
  "& .MuiTypography-h4, & .MuiTypography-h5": heading,
  "& .MuiPaper-root:not(.MuiPopover-paper)": { backgroundImage: "none", boxShadow: "none",
    borderColor: "divider", borderRadius: 2 },
  "& .MuiTableCell-head": { fontSize: 13, fontWeight: 700, bgcolor: "action.hover" },
  "& .MuiTableCell-body": { fontSize: 14 },
  "& .MuiTableRow-root:hover": { bgcolor: "action.hover" },
  "& .fc .fc-toolbar": { gap: 1, flexWrap: "wrap" },
  "& .fc .fc-toolbar-title": { fontSize: 18, fontWeight: 700 },
  "& .fc .fc-button-primary": { backgroundColor: "background.paper", color: "text.primary",
    borderColor: "divider", boxShadow: "none", fontWeight: 600, minHeight: 40 },
  "& .fc .fc-button-primary:not(:disabled).fc-button-active": { backgroundColor: "primary.main", color: "primary.contrastText" },
  "& .fc .fc-col-header-cell": { bgcolor: "action.hover", py: 0.5 },
  "& .fc .fc-scrollgrid, & .fc td, & .fc th": { borderColor: "divider" },
  "& .fc .fc-timegrid-slot-label-cushion": { fontSize: 13, color: "text.secondary" },
  "& .fc .fc-event": { boxShadow: "none", color: "text.primary" },
  "& .fc .fc-event-main": { color: "text.primary" },
  "& .fc .fc-timegrid-now-indicator-line": { borderColor: "#da6417", opacity: 0.75 },
  "& .fc .fc-timegrid-slot-label": { bgcolor: "background.paper" },
};

export const toolbar = {
  bgcolor: "background.paper", borderBottom: "1px solid", borderColor: "divider", py: 1, gap: 0.5,
  "& .MuiToggleButtonGroup-root": { borderRadius: 2, p: 0.375, bgcolor: "action.hover",
    flexShrink: 0, width: { xs: "100%", md: "auto" } },
  "& .MuiToggleButtonGroup-root button": { minHeight: 40, border: 0, borderRadius: "7px !important",
    fontSize: 14, fontWeight: 650, color: "text.secondary", whiteSpace: "nowrap",
    px: { xs: 0.5, md: 2 }, minWidth: { md: 74 } },
  "& .MuiToggleButtonGroup-root button.Mui-selected": { color: "primary.contrastText", bgcolor: "primary.main" },
};

export const summaryPanel = {
  bgcolor: "action.hover", borderRadius: 1.5, borderInlineStart: "3px solid", borderColor: "primary.main",
  px: 1.75, py: 1.5, overflowWrap: "anywhere",
};

export function useBookingDialog() {
  return useSignature().active ? { "& .MuiDialog-paper": {
    ...sheet,
    "&:not(.MuiDialog-paperFullScreen)": {
      mx: { xs: 1.5, sm: 3 }, width: "calc(100% - 24px)",
      maxHeight: "calc(100dvh - 24px)", borderRadius: 2,
    },
    "&.MuiDialog-paperFullScreen": { height: "100dvh" },
  } } : undefined;
}

export function useBookingSurface() {
  return useSignature().active ? bookingSurface : undefined;
}

export const statusLabel = { protected: "Protected", pending: "Payment pending", completed: "Completed", cancelled: "Cancelled" };

const tones = {
  available: ["#197553", "#51be91"], booked: ["#225fc1", "#70aaff"],
  protected: ["#9a6209", "#f3b04b"], blocked: ["#566479", "#a7b4c4"],
  meeting: ["#7451b6", "#b899ff"], cancelled: ["#a13048", "#ff849b"],
  completed: ["#356682", "#92c8e4"], pending: ["#a35712", "#ffbb65"],
};

export function eventStatus(props) {
  const booking = props.bookingMeta;
  if (props.overlapGroup) return "booked";
  if (props.blocked || props.slotKind === "blocked") return "blocked";
  if (props.slotKind === "meeting" || props.meeting_title) return "meeting";
  if (booking?.status === "cancelled") return "cancelled";
  if (booking?.status === "completed") return "completed";
  if (booking?.status === "pending_payment" || ["pending", "pending_payment"].includes(booking?.payment_status || props.payment_status)) return "pending";
  if (props.booked || props.__kind === "appointment" || props.slotKind === "client_booking") return "booked";
  if (props.protected) return "protected";
  return props.slotKind === "available" || props.__kind === "availability" ? "available" : null;
}

export function useEventPalette() {
  const { active } = useSignature();
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";
  return useMemo(() => active ? Object.fromEntries(Object.entries(tones).map(([name, pair]) => {
    const borderColor = pair[dark ? 1 : 0];
    return [name, { borderColor, backgroundColor: alpha(borderColor, dark ? 0.24 : 0.11),
      textColor: theme.palette.text.primary }];
  })) : null, [active, dark, theme.palette.text.primary]);
}
