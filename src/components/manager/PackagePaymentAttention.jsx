import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import { api } from "../../utils/api";
import { getAuthedCompanyId } from "../../utils/authedCompany";
import { formatCurrencyFromCents } from "../../utils/formatters";
import { formatDateTimeInTz } from "../../utils/datetime";
import { getUserTimezone } from "../../utils/timezone";

const endpoint = "/api/manager/payments-and-refunds/package-attention";
const titles = {
  processing: "Payment received — Booking processing",
  requires_attention: "Payment received — Booking requires attention",
  partially_refunded: "Partial refund observed — Booking requires attention",
  refund_observed: "Refund observed — Booking requires attention",
  refunded: "Full refund observed — Booking unfulfilled",
};

const recovery = {
  processing: "Allow checkout processing to finish. Refresh to check the booking status.",
  requires_attention: "Check the original checkout and package eligibility. If unresolved, open a Support Ticket with the checkout reference. Coordinate an authorized refund if the original booking cannot be fulfilled.",
  partially_refunded: "Review the remaining payment with the authorized payments operator. Do not retry fulfillment after a refund. Record the resolution in Support Tickets.",
  refund_observed: "Verify the original provider charge and remaining payment with the authorized payments operator. Record the resolution in Support Tickets.",
  refunded: "The provider reports a full refund. Match the original charge and refund receipt in the support case; no new booking is due.",
};

const amountLabel = (cents, currency) => cents == null || !currency
  ? "Provider amount unavailable"
  : formatCurrencyFromCents(cents, currency, { currencyDisplay: "code" });

export function PackagePaymentAttentionPanel({ data, onRefresh, compact = false, onReview, error = false }) {
  const items = data?.items || [];
  const capacityItems = data?.capacity_items || [];
  const count = data?.attention_count || 0;
  if (error) return <Alert severity="warning" action={onRefresh && <Button onClick={onRefresh}>Retry</Button>}>Package payment attention could not be loaded.</Alert>;
  if (compact) {
    return count + capacityItems.length > 0 ? (
      <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={onReview}>Review payments</Button>}>
        {capacityItems.length ? `${count + capacityItems.length} checkout operations require booking attention.` : `${count} package ${count === 1 ? "payment requires" : "payments require"} booking attention.`}
      </Alert>
    ) : null;
  }
  if (!items.length && !capacityItems.length) return null;
  const timezone = getUserTimezone();
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <Typography variant="h6">{capacityItems.length ? "Booking payment attention" : "Package payment attention"}</Typography>
        {onRefresh && <Button size="small" onClick={onRefresh}>Refresh status</Button>}
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Checkout payments awaiting booking fulfillment or financial resolution, shown separately from linked payment totals.
      </Typography>
      <Stack spacing={1.5}>
        {capacityItems.map(row => (
          <Box key={row.checkout_reference} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.5 }}>
            <Typography fontWeight={700}>{row.status === "paid_unfulfilled" ? "Payment received — Booking requires attention" : "Checkout capacity requires verification"}</Typography>
            <Typography variant="body2">Appointment capacity remains protected while the original checkout is reconciled.</Typography>
            <Typography variant="caption" display="block" sx={{ overflowWrap: "anywhere" }}>Checkout reference: {row.checkout_reference}</Typography>
            {row.session_reference && <Typography variant="caption" display="block" sx={{ overflowWrap: "anywhere" }}>Session reference: {row.session_reference}</Typography>}
            {row.payment_reference && <Typography variant="caption" display="block" sx={{ overflowWrap: "anywhere" }}>Payment reference: {row.payment_reference}</Typography>}
            <Typography variant="body2" sx={{ mt: 1 }}>Verify the original payment with an authorized payments operator. If unresolved, open a Support Ticket using the checkout reference.</Typography>
          </Box>
        ))}
        {items.map((row) => (
          <Box key={row.checkout_reference} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.5 }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1}>
              <Typography variant="subtitle1" fontWeight={700}>{titles[row.attention_status]}</Typography>
              <Chip size="small" color={row.attention_status === "refunded" ? "success" : row.attention_status === "processing" ? "default" : "warning"}
                label={amountLabel(row.amount_cents, row.currency)} />
            </Stack>
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              {row.client_id ? `Client #${row.client_id}` : "Client reference unavailable"} · Package {row.package_ids.length ? row.package_ids.map(id => `#${id}`).join(", ") : "reference unavailable"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {row.payment_date_source === "charge_created" ? "Charge created" : "Payment observed"}: {row.payment_at ? `${formatDateTimeInTz(row.payment_at, timezone)} (${timezone})` : "Time unavailable"}
            </Typography>
            <Typography variant="body2">Payment: {row.payment_status.replaceAll("_", " ")} · Booking: {row.fulfillment_status}</Typography>
            {row.refunded_cents > 0 && <Typography variant="body2">Provider-reported refund: {amountLabel(row.refunded_cents, row.currency)}</Typography>}
            <Typography variant="caption" display="block" sx={{ overflowWrap: "anywhere" }}>Checkout reference: {row.checkout_reference}</Typography>
            <Typography variant="caption" display="block" sx={{ overflowWrap: "anywhere" }}>Payment reference: {row.payment_reference}</Typography>
            {row.provider_account_reference && <Typography variant="caption" display="block" sx={{ overflowWrap: "anywhere" }}>Provider account: {row.provider_account_reference}</Typography>}
            <Typography variant="body2" sx={{ mt: 1 }}>{recovery[row.attention_status]}</Typography>
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

export default function ManagerPackagePaymentAttention({ compact, onReview }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const requestVersion = useRef({ value: 0 });
  const companyId = getAuthedCompanyId();
  const refresh = useCallback(async () => {
    const version = ++requestVersion.current.value;
    const companyId = getAuthedCompanyId();
    try {
      const { data } = await api.get(endpoint);
      if (version !== requestVersion.current.value || companyId !== getAuthedCompanyId()) return;
      setResult({ companyId, data });
      setError(false);
    } catch (err) {
      if (version !== requestVersion.current.value || companyId !== getAuthedCompanyId()) return;
      setResult(null);
      setError(![401, 403, 404].includes(err?.response?.status));
    }
  }, []);
  useEffect(() => {
    const versionState = requestVersion.current;
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 60000);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      versionState.value++;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh, companyId]);
  const data = result && result.companyId === companyId ? result.data : null;
  return <PackagePaymentAttentionPanel data={data} error={error} onRefresh={refresh} compact={compact} onReview={onReview} />;
}
