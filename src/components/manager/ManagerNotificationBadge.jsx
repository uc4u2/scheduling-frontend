import React from "react";
import { Alert, Badge, Button, Snackbar } from "@mui/material";

export default function ManagerNotificationBadge({ count, icon = false, children }) {
  if (!Number.isSafeInteger(count) || count <= 0) return children;
  return (
    <Badge badgeContent={count} max={99} sx={{
      "& .MuiBadge-badge": {
        right: icon ? -2 : -8,
        top: icon ? 1 : 8,
        color: "#9a3412",
        bgcolor: "#ffedd5",
        border: "1px solid #fdba74",
        fontWeight: 800,
      },
    }}>
      {children}
    </Badge>
  );
}


export function ApprovalNotice({ count }) {
  const [visible, setVisible] = React.useState(false);
  const previous = React.useRef(null);
  React.useEffect(() => {
    if (!Number.isSafeInteger(count)) return;
    if (previous.current !== null && count > previous.current) setVisible(true);
    if (!count) setVisible(false);
    previous.current = count;
  }, [count]);
  const close = () => setVisible(false);
  return (
    <Snackbar open={visible} onClose={close} autoHideDuration={5500} anchorOrigin={{ vertical: "top", horizontal: "center" }}>
      <Alert severity="info" role="status" action={
        <Button component="a" href="/manager/ai-assistant-approvals" size="small" color="inherit">Review requests</Button>
      }>
        {count === 1 ? "1 request needs your approval" : count + " requests need your approval"}
      </Alert>
    </Snackbar>
  );
}
