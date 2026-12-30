import React, { useEffect, useState } from "react";
import {
  Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, Link, Stack, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import api from "../../utils/api";
import { createManualEmailDeliveryVersion } from "../../pages/finance/financeEmailTemplatePolicy";
import { emailFeedback, emailStatuses, emailStatus } from "./emailStatus";

const endpoint = "/api/manager/communications/sent";

export function formatTime(value) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
}

export function emailPath(id) {
  return endpoint + "/" + encodeURIComponent(id);
}

function recordPath(row) {
  const id = row.entity_id;
  if (!id || !/^\d+$/.test(id)) return null;
  const links = {
    client: "/manager/clients/" + id,
    invoice: "/manager/finance-invoices?invoiceId=" + id + "&action=detail",
    estimate: "/manager/finance-estimates?estimateId=" + id + "&action=detail",
    work_order: "/manager/finance-work-orders?workOrderId=" + id + "&action=detail",
    appointment: "/manager/advanced-management?panel=manager-bookings&appointmentId=" + id,
  };
  return links[row.entity_type];
}

function MessageContent({ row, onOpenOriginal }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const record = recordPath(row);
  const download = async (attachment, index) => {
    setDownloading(true);
    setError("");
    try {
      const { data } = await api.get(emailPath(row.id) + "/attachments/" + index, { responseType: "blob" });
      const objectUrl = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = ["estimate", "invoice"].includes(row.category)
        ? "original-" + row.category + ".pdf"
        : attachment.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setError("This attachment is unavailable.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Stack spacing={1.5} sx={{ overflowWrap: "anywhere" }}>
      <Typography fontWeight={700}>{row.subject || "(No subject)"}</Typography>
      <Typography variant="body2">To {row.recipient || "Recipient unavailable"}</Typography>
      <Typography variant="body2">From {[row.from_name, row.from_email].filter(Boolean).join(" · ") || "Unavailable"}</Typography>
      {row.reply_to && <Typography variant="body2">Reply to {row.reply_to}</Typography>}
      <Typography variant="body2">
        {[row.sender_name, row.category, row.origin, emailStatuses[emailStatus(row.status)]].filter(Boolean).join(" · ")}
      </Typography>
      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={2}>
        {row.client_id && <Link component={RouterLink} to={"/manager/clients/" + row.client_id}>
          {row.client_name || "Open client"}
        </Link>}
        {record && row.entity_type !== "client" && <Link component={RouterLink} to={record}>
          {row.reference || "Open " + row.entity_type.replace("_", " ")}
        </Link>}
        {!record && row.reference && <Typography>{row.reference}</Typography>}
      </Stack>
      {row.original_id && (
        <Stack direction="row" alignItems="center" flexWrap="wrap" spacing={1}>
          <Typography variant="body2">{row.replacement ? "Updated version" : "Resent copy"}</Typography>
          <Button size="small" onClick={() => onOpenOriginal(row.original_id)}>View original</Button>
        </Stack>
      )}
      <Divider />
      {row.completeness !== "complete" && <Alert severity="info">
        {row.completeness === "partial" ? "Only part of this email is available." :
          row.completeness === "metadata_only" ? "Only historical email details are available." : "Email contents unavailable."}
      </Alert>}
      {row.text && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{row.text}</Typography>}
      {row.attachments?.length > 0 && <Typography fontWeight={600}>Attachments</Typography>}
      {row.attachments?.map((attachment, index) => (
        <Stack key={index} direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
          <Typography variant="body2">
            {attachment.name}{attachment.size != null && " · " + attachment.size.toLocaleString() + " bytes"}
          </Typography>
          {attachment.downloadable ? (
            <Button size="small" disabled={downloading} onClick={() => download(attachment, index)}
              aria-label={"Download " + attachment.name}>Download</Button>
          ) : <Typography variant="caption">Unavailable</Typography>}
        </Stack>
      ))}
      {error && <Alert severity="error">{error}</Alert>}
      <Divider />
      <Typography fontWeight={600}>Delivery history</Typography>
      {row.events?.length ? row.events.map((event, index) => (
        <Typography key={index} variant="body2">{emailStatuses[emailStatus(event.status)]} · {formatTime(event.at)}</Typography>
      )) : <Typography variant="body2">No delivery events recorded.</Typography>}
      {row.copy_status && <Typography variant="body2">Business copy · {emailStatuses[emailStatus(row.copy_status)]}</Typography>}
    </Stack>
  );
}

export default function SentEmailDetail({ id, onClose, onOpenOriginal, onFollowUp, onResent, resendKeys }) {
  const [row, setRow] = useState(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));

  useEffect(() => {
    const controller = new AbortController();
    api.get(emailPath(id), { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setRow(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError("This email is unavailable.");
    });
    return () => controller.abort();
  }, [id]);

  const resend = async () => {
    setSending(true);
    setError("");
    const key = resendKeys.get(id) || createManualEmailDeliveryVersion();
    resendKeys.set(id, key);
    try {
      const { data } = await api.post(emailPath(id) + "/resend", { confirm: true }, { headers: { "Idempotency-Key": key } });
      resendKeys.delete(id);
      onResent(emailFeedback(data, "Resend"));
    } catch (err) {
      setError(err.response?.status === 409
        ? "This email is no longer eligible for resend. Review the original record."
        : "Unable to confirm the resend. Check history before trying again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open fullWidth maxWidth="sm" fullScreen={fullScreen} onClose={sending ? undefined : onClose}
      aria-labelledby="sent-email-title">
      <DialogTitle id="sent-email-title">{confirming ? "Confirm resend" : "Email details"}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
        {!row && !error && <CircularProgress size={24} aria-label="Loading email" />}
        {row && (confirming ? (
          <Typography sx={{ overflowWrap: "anywhere" }}>
            Resend “{row.subject}” to {row.recipient}? This creates a separate email.
          </Typography>
        ) : <MessageContent row={row} onOpenOriginal={onOpenOriginal} />)}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        {confirming ? (
          <>
            <Button disabled={sending} onClick={() => { setConfirming(false); setError(""); }}>Cancel</Button>
            <Button disabled={sending} variant="contained" onClick={resend}>{sending ? "Resending…" : "Confirm resend"}</Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Close</Button>
            {row?.can_follow_up && row.client_id && (onFollowUp ? (
              <Button onClick={() => onFollowUp(row)}>Prepare follow-up</Button>
            ) : (
              <Button component={RouterLink} to={"/manager/clients/" + row.client_id + "?follow_up=" + encodeURIComponent(id)}>
                Prepare follow-up
              </Button>
            ))}
            {row?.can_resend && <Button variant="contained" onClick={() => setConfirming(true)}>Resend</Button>}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
