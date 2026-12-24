import React, { useState } from "react";
import { ClickAwayListener, IconButton, Tooltip } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

export default function PermissionHelp({ text }) {
  const [open, setOpen] = useState(false);
  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Tooltip
        title={text}
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        disableTouchListener
      >
        <IconButton size="small" aria-label={text} onClick={() => setOpen(true)}>
          <InfoOutlinedIcon fontSize="small" color="action" />
        </IconButton>
      </Tooltip>
    </ClickAwayListener>
  );
}
