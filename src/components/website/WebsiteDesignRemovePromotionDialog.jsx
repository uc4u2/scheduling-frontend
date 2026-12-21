import React from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";

export default function WebsiteDesignRemovePromotionDialog({ open, busy, onClose, onConfirm }) {
  return <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
    <DialogTitle>Remove applied promotion?</DialogTitle>
    <DialogContent dividers>
      <Typography>Your discount will be removed from future checkout. You can apply or claim the promotion again if it is still eligible. Any checkout already opened keeps its original terms.</Typography>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={busy}>Keep promotion</Button>
      <Button onClick={onConfirm} disabled={busy} color="warning" variant="contained">Remove promotion</Button>
    </DialogActions>
  </Dialog>;
}
