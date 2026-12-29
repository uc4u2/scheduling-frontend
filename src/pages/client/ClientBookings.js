import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataGrid } from "@mui/x-data-grid";
import {
  Box,
  Button,
  Typography,
  Dialog,
  DialogContent,
  DialogActions,
  Chip,
  TextField,
  Alert,
  Divider,
  Link,
  Tabs,
  Tab,
  Stack,
  CircularProgress,
  useMediaQuery,
  Paper,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import api from "../../utils/api";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import { getUserTimezone } from "../../utils/timezone";
import { slotOccurrenceLabel } from "../../utils/bookingSlots";
import { persistTenantSlug, resolveTenantSlug, tenantParams } from "../../utils/clientTenant";
import { parseClientOrderDestination } from "../../utils/transactionalFrameBridge";

const toTitle = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "-";
  return raw
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

const money = (amount, currency) => {
  const numeric = Number(amount || 0);
  const code = String(currency || "USD").toUpperCase();
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(numeric) ? numeric : 0);
};

const customerShippingStatusLabel = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return "";
  const map = {
    pre_transit: "Label created",
    label_created: "Label created",
    pending: "Preparing shipment",
    packed: "Preparing shipment",
    in_transit: "In transit",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    available_for_pickup: "Ready for pickup",
    ready_for_pickup: "Ready for pickup",
    return_to_sender: "Returning to sender",
    returning: "Returning to sender",
    failure: "Shipping issue",
    issue: "Shipping issue",
    cancelled: "Shipment cancelled",
    unknown: "Tracking pending",
  };
  return map[normalized] || toTitle(normalized);
};

const customerShippingStatusColor = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  if (["delivered", "available_for_pickup", "ready_for_pickup"].includes(normalized)) return "success";
  if (["in_transit", "out_for_delivery", "pre_transit", "label_created"].includes(normalized)) return "info";
  if (["failure", "issue", "return_to_sender", "returning", "cancelled"].includes(normalized)) return "warning";
  return "default";
};

const readableChipSx = (color = "default") => (theme) => {
  const palette = {
    success: {
      color: theme.palette.success.dark,
      backgroundColor: alpha(theme.palette.success.main, 0.12),
      borderColor: alpha(theme.palette.success.main, 0.34),
    },
    info: {
      color: theme.palette.info.dark,
      backgroundColor: alpha(theme.palette.info.main, 0.12),
      borderColor: alpha(theme.palette.info.main, 0.34),
    },
    warning: {
      color: theme.palette.warning.dark,
      backgroundColor: alpha(theme.palette.warning.main, 0.14),
      borderColor: alpha(theme.palette.warning.main, 0.36),
    },
    error: {
      color: theme.palette.error.dark,
      backgroundColor: alpha(theme.palette.error.main, 0.12),
      borderColor: alpha(theme.palette.error.main, 0.34),
    },
    primary: {
      color: theme.palette.primary.dark,
      backgroundColor: alpha(theme.palette.primary.main, 0.12),
      borderColor: alpha(theme.palette.primary.main, 0.34),
    },
    default: {
      color: theme.palette.text.primary,
      backgroundColor: alpha(theme.palette.text.primary, 0.04),
      borderColor: alpha(theme.palette.text.primary, 0.14),
    },
  };
  const tone = palette[color] || palette.default;
  return {
    fontWeight: 600,
    color: tone.color,
    backgroundColor: tone.backgroundColor,
    borderColor: tone.borderColor,
    "& .MuiChip-label": {
      color: "inherit",
      fontWeight: 600,
    },
  };
};

const customerOrderTimelineLabel = (value) => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[.]+/g, "_");
  if (!normalized) return "Order update";
  const map = {
    checkout_session_completed: "Payment confirmed",
    payment_intent_succeeded: "Payment confirmed",
    inventory_committed: "Order confirmed",
    order_created: "Order placed",
    order_paid: "Payment confirmed",
    fulfillment_pending: "Preparing your order",
    ready_for_pickup: "Ready for pickup",
    shipment_created: "Shipment created",
    shipment_purchased: "Shipment purchased",
    in_transit: "Package in transit",
    delivered: "Delivered",
    cancelled: "Order cancelled",
    refunded: "Refund issued",
  };
  return map[normalized] || toTitle(normalized);
};

const formatVariantOptions = (options) =>
  (Array.isArray(options) ? options : [])
    .map((row) => `${row.option_name}: ${row.value}`)
    .join(" • ");

export default function ClientBookings({ tenantSlug: explicitTenantSlug = "" }) {
  const narrow = useMediaQuery("(max-width: 899px)");
  const [activeSlice, setActiveSlice] = useState(0);

  const [bookings, setBookings] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [note, setNote] = useState("");
  const [noteMsg, setNoteMsg] = useState("");

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderDigitalAccess, setOrderDigitalAccess] = useState(null);
  const [orderDigitalAccessLoading, setOrderDigitalAccessLoading] = useState(false);
  const [orderDigitalAccessError, setOrderDigitalAccessError] = useState("");
  const [orderDestinationError, setOrderDestinationError] = useState("");
  const orderDetailRequestRef = useRef(0);
  const orderListRequestRef = useRef(0);
  const activeOrderContextRef = useRef("");
  const dismissedOrderContextRef = useRef("");

  const navigate = useNavigate();
  const location = useLocation();
  const { slug: routeSlug } = useParams();

  const tenantSlug = useMemo(() => {
    return resolveTenantSlug({ explicitSlug: explicitTenantSlug, routeSlug, search: location.search });
  }, [explicitTenantSlug, routeSlug, location.search]);
  const orderDestination = useMemo(
    () => parseClientOrderDestination(location.search, tenantSlug),
    [location.search, tenantSlug]
  );

  useEffect(() => {
    if (tenantSlug) persistTenantSlug(tenantSlug);
  }, [tenantSlug]);

  const userTimezone = getUserTimezone();
  const orderDialogPaperSx = useMemo(
    () => ({
      backgroundColor: "#ffffff !important",
      backgroundImage:
        "linear-gradient(var(--page-card-bg, rgba(255,255,255,0.92)), var(--page-card-bg, rgba(255,255,255,0.92))) !important",
      borderRadius: "var(--page-card-radius, 16px)",
      boxShadow: "var(--page-card-shadow, 0 24px 56px rgba(0,0,0,0.22))",
      opacity: "1 !important",
      position: "relative",
      zIndex: (theme) => theme.zIndex.modal + 1,
      color: "#1f2937 !important",
      border: "1px solid var(--page-border-color, rgba(15, 23, 42, 0.12))",
      backdropFilter: "none !important",
    }),
    []
  );

  // Helper to preserve current query string (e.g. ?embed=1&primary=...)
  const go = (to) =>
    navigate(
      typeof to === "string"
        ? { pathname: to, search: location.search }
        : { ...to, search: location.search }
    );

  const authHeaders = useCallback(() => {
    const token = localStorage.getItem("token");
    return { Authorization: `Bearer ${token}` };
  }, []);

  const loadBookings = useCallback(() => {
    api
      .get("/api/client/bookings", {
        headers: authHeaders(),
        params: tenantParams(tenantSlug),
      })
      .then((res) => {
        const data = res.data.bookings || res.data || [];
        setBookings(Array.isArray(data) ? data : []);
      })
      .catch((err) => console.error("Failed to load bookings:", err));
  }, [authHeaders, tenantSlug]);

  const loadOrders = useCallback(() => {
    const scopedTenant = String(tenantSlug || "").trim();
    const token = localStorage.getItem("token") || "";
    const role = localStorage.getItem("role") || "";
    const requestId = ++orderListRequestRef.current;
    if (!scopedTenant) {
      setOrders([]);
      setOrdersLoading(false);
      setOrdersError("Order history is unavailable without a business context.");
      return;
    }
    setOrdersLoading(true);
    setOrdersError("");
    api
      .get("/api/client/product-orders", {
        headers: authHeaders(),
        params: {
          page: 1,
          per_page: 50,
          slug: scopedTenant,
        },
      })
      .then((res) => {
        if (
          requestId !== orderListRequestRef.current ||
          localStorage.getItem("token") !== token ||
          localStorage.getItem("role") !== role
        ) return;
        const data = res.data?.orders || [];
        setOrders(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (
          requestId !== orderListRequestRef.current ||
          localStorage.getItem("token") !== token ||
          localStorage.getItem("role") !== role
        ) return;
        console.error("Failed to load orders:", err);
        setOrdersError("Could not load your product orders.");
      })
      .finally(() => {
        if (requestId === orderListRequestRef.current) setOrdersLoading(false);
      });
  }, [authHeaders, tenantSlug]);

  useEffect(() => {
    loadBookings();
    loadOrders();
  }, [loadBookings, loadOrders]);

  useEffect(() => {
    const handler = () => {
      loadBookings();
      loadOrders();
    };

    window.addEventListener("booking:changed", handler);
    return () => window.removeEventListener("booking:changed", handler);
  }, [loadBookings, loadOrders]);

  function handleCancel(row) {
    if (row.status === "cancelled" || row.status === "unavailable") return;
    if (window.confirm("Cancel this booking?")) {
      api
        .post(`/api/client/bookings/${row.id}/cancel`, null, {
          headers: authHeaders(),
          params: tenantParams(tenantSlug),
        })
        .then(() => {
          setBookings((prev) =>
            prev.map((b) => (b.id === row.id ? { ...b, status: "cancelled" } : b))
          );
          setDetailOpen(false);
        })
        .catch((err) => console.error("Cancel failed:", err));
    }
  }

  function handleSendNote() {
    if (!note.trim()) return;
    api
      .post(
        `/api/client/bookings/${selected.id}/note`,
        { note },
        {
          headers: authHeaders(),
          params: tenantParams(tenantSlug),
        }
      )
      .then(() => {
        setNoteMsg("Note sent successfully!");
        setNote("");
      })
      .catch(() => setNoteMsg("Failed to send note. Please try again."));
  }

  function handleView(row) {
    setSelected(row);
    setDetailOpen(true);
    setNoteMsg("");
    setDetailLoading(true);
    api
      .get(`/api/client/bookings/${row.id}`, {
        headers: authHeaders(),
        params: tenantParams(tenantSlug),
      })
      .then((res) => {
        setSelected((prev) => ({ ...(prev || row), ...(res.data || {}) }));
      })
      .catch((err) => {
        console.error("Failed to load booking detail:", err);
      })
      .finally(() => setDetailLoading(false));
  }

  const isCurrentOrderRequest = useCallback((requestId, contextKey, token) => (
    requestId === orderDetailRequestRef.current &&
    activeOrderContextRef.current === contextKey &&
    localStorage.getItem("token") === token &&
    localStorage.getItem("role") === "client"
  ), []);

  const openOrderDetailById = useCallback((orderId, row = null, { fromDestination = false } = {}) => {
    const scopedTenant = String(tenantSlug || "").trim();
    const numericOrderId = Number(orderId);
    if (!scopedTenant || !Number.isSafeInteger(numericOrderId) || numericOrderId <= 0) {
      setOrderDestinationError("This order is unavailable.");
      return;
    }

    const token = localStorage.getItem("token") || "";
    const contextKey = `${scopedTenant}:${numericOrderId}:${token}`;
    if (fromDestination && dismissedOrderContextRef.current === contextKey) return;
    const requestId = ++orderDetailRequestRef.current;
    activeOrderContextRef.current = contextKey;
    dismissedOrderContextRef.current = "";
    setOrderDestinationError("");
    setOrderOpen(true);
    setOrderLoading(true);
    setSelectedOrder(row || null);
    setOrderDigitalAccess(null);
    setOrderDigitalAccessError("");
    setOrderDigitalAccessLoading(true);
    api
      .get(`/api/client/product-orders/${numericOrderId}`, {
        headers: authHeaders(),
        params: { slug: scopedTenant },
      })
      .then((res) => {
        if (!isCurrentOrderRequest(requestId, contextKey, token)) return;
        setSelectedOrder(res.data || null);
      })
      .catch((err) => {
        if (!isCurrentOrderRequest(requestId, contextKey, token)) return;
        console.error("Failed to load order detail:", err);
        setSelectedOrder({ error: "This order is unavailable." });
      })
      .finally(() => {
        if (isCurrentOrderRequest(requestId, contextKey, token)) setOrderLoading(false);
      });

    api
      .get(`/api/client/product-orders/${numericOrderId}/digital-access`, {
        headers: authHeaders(),
        params: { slug: scopedTenant },
      })
      .then((res) => {
        if (!isCurrentOrderRequest(requestId, contextKey, token)) return;
        setOrderDigitalAccess(res.data || null);
      })
      .catch(() => {
        if (!isCurrentOrderRequest(requestId, contextKey, token)) return;
        setOrderDigitalAccessError("Digital access is unavailable for this order.");
      })
      .finally(() => {
        if (isCurrentOrderRequest(requestId, contextKey, token)) {
          setOrderDigitalAccessLoading(false);
        }
      });
  }, [authHeaders, isCurrentOrderRequest, tenantSlug]);

  const openOrderDetail = useCallback((row) => {
    openOrderDetailById(row?.id, row);
  }, [openOrderDetailById]);

  const closeOrderDetail = useCallback(() => {
    dismissedOrderContextRef.current = activeOrderContextRef.current;
    activeOrderContextRef.current = "";
    orderDetailRequestRef.current += 1;
    setOrderOpen(false);
    setOrderLoading(false);
    setOrderDigitalAccessLoading(false);
  }, []);

  useEffect(() => {
    if (!orderDestination.requested) {
      setOrderDestinationError("");
      return;
    }
    setActiveSlice(1);
    if (!orderDestination.valid) {
      orderDetailRequestRef.current += 1;
      activeOrderContextRef.current = "";
      setOrderOpen(false);
      setOrderLoading(false);
      setOrderDigitalAccessLoading(false);
      setOrderDestinationError("This order is unavailable.");
      return;
    }
    openOrderDetailById(orderDestination.orderId, null, { fromDestination: true });
  }, [openOrderDetailById, orderDestination.orderId, orderDestination.requested, orderDestination.valid]);

  const refreshDigitalAccessLink = async (entitlementId) => {
    const scopedTenant = String(tenantSlug || "").trim();
    if (!entitlementId || !selectedOrder?.id || !scopedTenant) {
      setOrderDigitalAccessError("Digital access is unavailable for this order.");
      return;
    }
    const token = localStorage.getItem("token") || "";
    const contextKey = activeOrderContextRef.current;
    try {
      const res = await api.post(
        `/api/client/digital-access/${entitlementId}/refresh`,
        {},
        { headers: authHeaders(), params: { slug: scopedTenant } }
      );
      if (
        activeOrderContextRef.current !== contextKey ||
        localStorage.getItem("token") !== token ||
        localStorage.getItem("role") !== "client"
      ) return;
      const nextUrl = String(res?.data?.public_access_url || "").trim();
      const nextExpiry = String(res?.data?.access_url_expires_at || "").trim();
      setOrderDigitalAccess((prev) => {
        if (!prev || !Array.isArray(prev.entitlements)) return prev;
        return {
          ...prev,
          entitlements: prev.entitlements.map((row) =>
            row.id === entitlementId
              ? {
                  ...row,
                  public_access_url: nextUrl || row.public_access_url || null,
                  access_url_expires_at: nextExpiry || row.access_url_expires_at || null,
                  can_open: Boolean(nextUrl || row.public_access_url),
                  deny_reason: null,
                  deny_message: null,
                }
              : row
          ),
        };
      });
      return nextUrl || "";
    } catch (err) {
      if (
        activeOrderContextRef.current !== contextKey ||
        localStorage.getItem("token") !== token ||
        localStorage.getItem("role") !== "client"
      ) return;
      const text =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Could not refresh access link.";
      setOrderDigitalAccessError(text);
      return "";
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "cancelled":
        return "error";
      case "booked":
        return "success";
      case "unavailable":
        return "warning";
      default:
        return "primary";
    }
  };

  const paymentChipColor = (status) => {
    const v = String(status || "").toLowerCase();
    if (v === "paid") return "success";
    if (v === "package") return "info";
    if (v === "refunded") return "warning";
    if (v === "failed") return "error";
    return "default";
  };

  const fulfillmentChipColor = (status) => {
    const v = String(status || "").toLowerCase();
    if (["fulfilled", "delivered", "ready_for_pickup"].includes(v)) return "success";
    if (["packed", "in_transit"].includes(v)) return "info";
    if (["cancelled", "blocked"].includes(v)) return "error";
    return "default";
  };

  const bookingActions = row => (
    <Stack direction="row" spacing={1} sx={narrow ? { "& .MuiButton-root": { minHeight: 44 } } : undefined}>
      <Button size="small" variant={narrow ? "outlined" : "text"} onClick={() => handleView(row)}>View</Button>
      {row.status !== "cancelled" && row.status !== "unavailable" && (
        <Button size="small" color="error" variant="outlined" onClick={() => handleCancel(row)}>Cancel</Button>
      )}
    </Stack>
  );
  const bookingTimes = row => {
    const date = row.local_date || row.date || "";
    const start = (row.local_start_time || row.start_time || "") + slotOccurrenceLabel(row.start_utc, row.timezone);
    const end = (row.local_end_date && row.local_end_date !== date ? row.local_end_date + " " : "") +
      (row.local_end_time || row.end_time || "") + slotOccurrenceLabel(row.end_utc, row.timezone);
    return { date, start, end };
  };
  const columns = [
    { field: "id", headerName: "ID", width: 80 },
    {
      field: "date",
      headerName: "Date",
      width: 130,
      valueGetter: (p) => p.row.local_date || p.row.date || "",
    },
    {
      field: "start_time",
      headerName: "Start",
      width: 155,
      valueGetter: (p) => bookingTimes(p.row).start,
    },
    {
      field: "end_time",
      headerName: "End",
      width: 190,
      valueGetter: (p) => bookingTimes(p.row).end,
    },
    { field: "timezone", headerName: "Timezone", width: 180 },
    {
      field: "status",
      headerName: "Status",
      width: 120,
      renderCell: (params) => (
        <Chip
          label={params.value === "unavailable" ? "Unavailable" : params.value}
          sx={readableChipSx(getStatusColor(params.value))}
          size="small"
        />
      ),
    },
    { field: "recruiter", headerName: "With", width: 140 },
    {
      field: "actions",
      headerName: "Actions",
      width: 220,
      renderCell: ({ row }) => bookingActions(row),
    },
  ];

  const orderColumns = [
    {
      field: "display_number",
      headerName: "Order",
      width: 110,
      valueGetter: (p) => p.row.display_number || `#${p.row.id}`,
    },
    {
      field: "created_at",
      headerName: "Created",
      width: 180,
      valueGetter: (p) => {
        const dt = p.row.created_at ? new Date(p.row.created_at) : null;
        return dt && !Number.isNaN(dt.getTime()) ? dt.toLocaleString() : "-";
      },
    },
    {
      field: "payment_status",
      headerName: "Payment",
      width: 190,
      renderCell: (params) => (
        <Chip
          label={params.row?.payment_status_label || toTitle(params.value)}
          size="small"
          color={paymentChipColor(params.value)}
          variant="outlined"
          sx={readableChipSx(paymentChipColor(params.value))}
        />
      ),
    },
    {
      field: "fulfillment_status",
      headerName: "Fulfillment",
      width: 150,
      renderCell: (params) => (
        <Chip
          label={params.row?.fulfillment_status_label || toTitle(params.value)}
          size="small"
          color={fulfillmentChipColor(params.value)}
          variant="outlined"
          sx={readableChipSx(fulfillmentChipColor(params.value))}
        />
      ),
    },
    {
      field: "delivery_method",
      headerName: "Delivery",
      width: 130,
      valueGetter: (p) => p.row.delivery_method_label || toTitle(p.row.delivery_method),
    },
    {
      field: "total_amount",
      headerName: "Total",
      width: 130,
      valueGetter: (p) => money(p.row.total_amount, p.row.currency),
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 120,
      renderCell: (params) => (
        <Button size="small" onClick={() => openOrderDetail(params.row)}>
          View
        </Button>
      ),
    },
  ];

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 2 }}>
        My Bookings
      </Typography>

      <Tabs value={activeSlice} onChange={(_, value) => setActiveSlice(value)} sx={{ mb: 2 }}>
        <Tab label="Bookings" />
        <Tab label="Orders" />
      </Tabs>

      {activeSlice === 0 ? narrow ? (
        <Stack spacing={1.5} sx={{ overflowWrap: "anywhere" }}>
          {bookings.map(row => {
            const { date, start, end } = bookingTimes(row);
            return <Paper key={row.id} variant="outlined" sx={{ p: 2, borderRadius: 2, boxShadow: "none",
              borderColor: "var(--page-border-color, rgba(15,23,42,0.15))", backgroundImage: "none" }}>
              <Stack spacing={1}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" useFlexGap flexWrap="wrap" gap={1}>
                  <Typography fontWeight={700}>{row.service || "Appointment"}</Typography>
                  <Chip size="small" label={toTitle(row.status)} sx={readableChipSx(getStatusColor(row.status))} />
                </Stack>
                {row.recruiter && <Typography>{row.recruiter}</Typography>}
                <Typography fontWeight={600}>{date} · {start} – {end}</Typography>
                {row.timezone && <Typography variant="body2">{row.timezone}</Typography>}
                {bookingActions(row)}
              </Stack>
            </Paper>;
          })}
        </Stack>
      ) : (
        <div style={{ height: 420, width: "100%" }}>
          <DataGrid rows={bookings} columns={columns} pageSize={5} disableSelectionOnClick />
        </div>
      ) : (
        <Box>
          {orderDestinationError && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {orderDestinationError}
            </Alert>
          )}
          {ordersError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {ordersError}
            </Alert>
          )}
          <div style={{ height: 420, width: "100%" }}>
            <DataGrid
              rows={orders}
              columns={orderColumns}
              pageSize={5}
              disableSelectionOnClick
              loading={ordersLoading}
            />
          </div>
        </Box>
      )}

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="sm" fullWidth
        aria-label="Booking details" PaperProps={{ sx: { mx: { xs: 1.5, sm: 3 }, overflowWrap: "anywhere",
          maxHeight: "calc(100dvh - 24px)" } }}>
        <DialogContent>
          {detailLoading ? (
            <Box sx={{ py: 5, display: "flex", justifyContent: "center" }}>
              <CircularProgress size={28} />
            </Box>
          ) : selected && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Booking Details
              </Typography>

              {(() => {
                const { date: displayDate, start: displayStartTime, end: displayEndTime } = bookingTimes(selected);
                return (
                  <>
                    <Typography>
                      <b>Date:</b> {displayDate}
                    </Typography>
                    <Typography>
                      <b>Start Time:</b> {displayStartTime} - {displayEndTime}{selected.timezone ? ` (${selected.timezone})` : ""}
                    </Typography>
                  </>
                );
              })()}

              <Typography>
                <b>Service:</b> {selected.service}
              </Typography>
              <Typography>
                <b>Provider:</b> {selected.recruiter}
              </Typography>
              <Typography component="div">
                <b>Status:</b>{" "}
                <Chip
                  label={selected.status}
                  sx={readableChipSx(getStatusColor(selected.status))}
                  size="small"
                />
              </Typography>
              <Typography component="div" sx={{ mt: 1 }}>
                <b>Payment:</b>{" "}
                <Chip
                  label={selected.payment_status_label || toTitle(selected.payment_status)}
                  sx={readableChipSx(paymentChipColor(selected.payment_status))}
                  size="small"
                />
              </Typography>
              {String(selected.payment_status || "").toLowerCase() === "package" ? (
                <Typography>
                  <b>Covered by package:</b> Yes
                </Typography>
              ) : (
                <Typography>
                  <b>Amount paid:</b> {money(selected.amount_paid, selected.currency)}
                </Typography>
              )}
              <Typography>
                <b>Amount due:</b> {money(selected.amount_due, selected.currency)}
              </Typography>
              {Number(selected.service_amount || 0) > 0 && (
                <Typography variant="body2" color="text.secondary">
                  Service value: {money(selected.service_amount, selected.currency)}
                  {Number(selected.tip_amount || 0) > 0 ? ` • Tip: ${money(selected.tip_amount, selected.currency)}` : ""}
                </Typography>
              )}
              {selected.meeting_link && (
                <Typography sx={{ mt: 1 }}>
                  <b>Video:</b>{" "}
                  <Link href={selected.meeting_link} target="_blank" rel="noreferrer">
                    Join video
                  </Link>
                </Typography>
              )}

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle1">Company Info:</Typography>
              {(selected.company_public_url || selected.company_slug) && (
                <Typography>
                  <b>Company:</b>{" "}
                  <Link
                    href={selected.company_public_url || `/${selected.company_slug}`}
                    underline="hover"
                    target="_blank"
                  >
                    {selected.company_name || selected.company_slug}
                  </Link>
                </Typography>
              )}
              {selected.company_address && (
                <Typography>
                  <b>Address:</b> {selected.company_address}
                </Typography>
              )}
              {selected.company_phone && (
                <Typography>
                  <b>Phone:</b> {selected.company_phone}
                </Typography>
              )}
              {selected.company_email && (
                <Typography>
                  <b>Email:</b> {selected.company_email}
                </Typography>
              )}
              {(selected.reschedule_link || selected.cancel_link) && (
                <Box sx={{ mt: 2, display: "flex", gap: 1, flexWrap: "wrap" }}>
                  {selected.reschedule_link && (
                    <Button
                      variant="outlined"
                      size="small"
                      href={selected.reschedule_link}
                      target="_blank"
                      rel="noopener"
                    >
                      Reschedule
                    </Button>
                  )}
                  {selected.cancel_link && (
                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      href={selected.cancel_link}
                      target="_blank"
                      rel="noopener"
                    >
                      Cancel
                    </Button>
                  )}
                </Box>
              )}

              {selected.status !== "cancelled" && selected.status !== "unavailable" && (
                <Box sx={{ mt: 2 }}>
                  <TextField
                    fullWidth
                    label="Send a note to your provider"
                    multiline
                    minRows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <Button
                    sx={{ mt: 1 }}
                    variant="contained"
                    size="small"
                    onClick={handleSendNote}
                  >
                    Send Note
                  </Button>
                  {noteMsg && (
                    <Alert sx={{ mt: 1 }} severity="info">
                      {noteMsg}
                    </Alert>
                  )}
                </Box>
              )}
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ justifyContent: "flex-end", p: 1.5, pb: "max(12px, env(safe-area-inset-bottom))",
          "& .MuiButton-root": { minHeight: 44 } }}>
          <Button onClick={() => setDetailOpen(false)}>Close</Button>
          {selected && selected.status !== "cancelled" && selected.status !== "unavailable" && (
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={() => handleCancel(selected)}
            >
              Cancel Booking
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Dialog
        open={orderOpen}
        onClose={closeOrderDetail}
        maxWidth="md"
        fullWidth
        BackdropProps={{
          sx: {
            backgroundColor: "rgba(0, 0, 0, 0.58)",
          },
        }}
        PaperProps={{
          sx: orderDialogPaperSx,
        }}
      >
        <DialogContent
          sx={{
            backgroundColor: "transparent",
            opacity: 1,
            color: "#1f2937 !important",
            "& .MuiTypography-root": { color: "#1f2937 !important" },
            "& .MuiTypography-colorTextSecondary": { color: "#4b5563 !important" },
            "& .MuiChip-root": { fontWeight: 500 },
            "& .MuiChip-label": { color: "#1f2937 !important" },
          }}
        >
          {orderLoading ? (
            <Box sx={{ py: 5, display: "flex", justifyContent: "center" }}>
              <CircularProgress size={28} />
            </Box>
          ) : selectedOrder?.error ? (
            <Alert severity="error">{selectedOrder.error}</Alert>
          ) : selectedOrder ? (
            <Stack spacing={2}>
              <Typography
                variant="h6"
                sx={{ color: "var(--page-heading-color, #1f2937) !important", fontWeight: 700 }}
              >
                Order {selectedOrder.display_number || `#${selectedOrder.id}`}
              </Typography>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <Chip label={`Payment: ${selectedOrder.payment_status_label || toTitle(selectedOrder.payment_status)}`} color={paymentChipColor(selectedOrder.payment_status)} size="small" />
                <Chip label={`Fulfillment: ${selectedOrder.fulfillment_status_label || toTitle(selectedOrder.fulfillment_status)}`} color={fulfillmentChipColor(selectedOrder.fulfillment_status)} size="small" />
                <Chip label={`Delivery: ${selectedOrder.delivery_method_label || toTitle(selectedOrder.delivery_method)}`} size="small" />
                <Chip label={`Total: ${money(selectedOrder.total_amount, selectedOrder.currency)}`} size="small" />
              </Stack>

              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Summary</Typography>
                <Typography variant="body2" color="text.secondary">
                  Placed {selectedOrder.created_at ? new Date(selectedOrder.created_at).toLocaleString() : "-"}
                </Typography>
              </Box>

              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Items</Typography>
                {(selectedOrder.items || []).length ? (
                  <Stack spacing={0.75} sx={{ mt: 1 }}>
                    {(selectedOrder.items || []).map((item) => (
                      <Box key={item.id} sx={{ p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1.5 }}>
                        <Typography sx={{ fontWeight: 700 }}>{item.name || "Item"}</Typography>
                        {item.variant_label_snapshot ? (
                          <Typography variant="body2" color="text.secondary">
                            {item.variant_label_snapshot}
                          </Typography>
                        ) : null}
                        {item.variant_options_snapshot?.length ? (
                          <Typography variant="caption" color="text.secondary" display="block">
                            {formatVariantOptions(item.variant_options_snapshot)}
                          </Typography>
                        ) : null}
                        {item.variant_sku_snapshot ? (
                          <Typography variant="caption" color="text.secondary" display="block">
                            Variant SKU: {item.variant_sku_snapshot}
                          </Typography>
                        ) : null}
                        <Typography variant="body2" color="text.secondary">
                          Qty {item.quantity} • {money(item.unit_price, selectedOrder.currency)} each
                        </Typography>
                        <Typography variant="body2">Line total: {money(item.total_price, selectedOrder.currency)}</Typography>
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">No items available.</Typography>
                )}
              </Box>

              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Delivery</Typography>
                {String(selectedOrder.delivery_method || "pickup").toLowerCase() === "pickup" ? (
                  <Typography variant="body2" color="text.secondary">
                    This order is marked for pickup.
                    {selectedOrder.pickup_instructions
                      ? ` ${selectedOrder.pickup_instructions}`
                      : " We’ll update this page when it is ready."}
                  </Typography>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {(selectedOrder.shipping?.name || "").trim() || "-"}
                    {selectedOrder.shipping?.address1 ? ` • ${selectedOrder.shipping.address1}` : ""}
                    {selectedOrder.shipping?.city ? ` • ${selectedOrder.shipping.city}` : ""}
                    {selectedOrder.shipping?.region ? ` • ${selectedOrder.shipping.region}` : ""}
                    {selectedOrder.shipping?.postal_code ? ` • ${selectedOrder.shipping.postal_code}` : ""}
                    {selectedOrder.shipping?.country ? ` • ${selectedOrder.shipping.country}` : ""}
                  </Typography>
                )}
              </Box>

              {String(selectedOrder.delivery_method || "pickup").toLowerCase() !== "pickup" ? (
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Shipping</Typography>
                  {selectedOrder?.customer_shipping_amount_cents != null ? (
                    <Box sx={{ mt: 1, p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1.5, backgroundColor: "rgba(15, 23, 42, 0.02)" }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        Shipping: {Number(selectedOrder.customer_shipping_amount_cents || 0) === 0
                          ? "Free"
                          : money(
                              Number(selectedOrder.customer_shipping_amount_cents) / 100,
                              selectedOrder.customer_shipping_currency || selectedOrder.currency
                            )}
                      </Typography>
                    </Box>
                  ) : null}
                  {(() => {
                    const shipment = selectedOrder.latest_shipment || null;
                    const carrier = String(shipment?.carrier || selectedOrder.tracking_company || "").trim();
                    const service = String(shipment?.service || "").trim();
                    const trackingCode = String(
                      shipment?.tracking_code || selectedOrder.tracking_number || ""
                    ).trim();
                    const trackingUrl = String(
                      selectedOrder.tracking_url_public ||
                      shipment?.tracking_url ||
                      selectedOrder.tracking_url ||
                      ""
                    ).trim();
                    const shippingStatus = customerShippingStatusLabel(
                      selectedOrder.tracking_status || shipment?.status
                    );
                    const hasShipmentSummary = Boolean(
                      carrier || service || trackingCode || trackingUrl || shippingStatus
                    );

                    if (!hasShipmentSummary) {
                      return (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          Shipping details will appear here once your order is prepared.
                        </Typography>
                      );
                    }

                    return (
                      <Stack spacing={1} sx={{ mt: 1 }}>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                          {shippingStatus ? (
                            <Chip
                              label={`Status: ${shippingStatus}`}
                              size="small"
                              color={customerShippingStatusColor(selectedOrder.tracking_status || shipment?.status)}
                            />
                          ) : null}
                          {carrier || service ? (
                            <Chip
                              label={`Carrier: ${[carrier, service].filter(Boolean).join(" • ")}`}
                              size="small"
                              variant="outlined"
                            />
                          ) : null}
                        </Stack>
                        {trackingCode ? (
                          <Typography variant="body2" color="text.secondary">
                            Tracking code: {trackingCode}
                          </Typography>
                        ) : null}
                        {shipment ? (
                          <Box sx={{ p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1.5, backgroundColor: "rgba(15, 23, 42, 0.02)" }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              Latest shipment update
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {carrier || "Carrier assigned"}
                              {service ? ` • ${service}` : ""}
                              {shipment?.purchased_at
                                ? ` • Purchased ${new Date(shipment.purchased_at).toLocaleString()}`
                                : ""}
                            </Typography>
                            {(shipment?.updated_at || shipment?.created_at) ? (
                              <Typography variant="caption" color="text.secondary">
                                Last update: {new Date(shipment.updated_at || shipment.created_at).toLocaleString()}
                              </Typography>
                            ) : null}
                          </Box>
                        ) : null}
                        {trackingUrl ? (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => window.open(trackingUrl, "_blank", "noopener,noreferrer")}
                            sx={{ alignSelf: "flex-start" }}
                          >
                            Track package
                          </Button>
                        ) : null}
                        {selectedOrder?.is_cross_border ? (
                          <Box sx={{ p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1.5, backgroundColor: "rgba(249, 115, 22, 0.06)" }}>
                            <Typography variant="body2" color="text.secondary">
                              Duties included: No
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              Import charges may be collected separately.
                            </Typography>
                            {selectedOrder?.import_charges_notice_snapshot?.standard_notice ? (
                              <Typography variant="caption" color="text.secondary">
                                {selectedOrder.import_charges_notice_snapshot.standard_notice}
                              </Typography>
                            ) : null}
                          </Box>
                        ) : null}
                      </Stack>
                    );
                  })()}
                </Box>
              ) : null}

              {(orderDigitalAccessLoading || orderDigitalAccessError || orderDigitalAccess?.has_digital_access) ? (
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Digital Access</Typography>
                  {orderDigitalAccessLoading ? (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      Loading digital access...
                    </Typography>
                  ) : orderDigitalAccessError ? (
                    <Alert severity="error" sx={{ mt: 1 }}>{orderDigitalAccessError}</Alert>
                  ) : (
                    <Stack spacing={1} sx={{ mt: 1 }}>
                      {(orderDigitalAccess?.entitlements || []).map((entitlement) => {
                        const state = String(entitlement?.status || "").toLowerCase();
                        const isActive = state === "active";
                        const isPending = state === "pending_payment";
                        const accessUrl = String(entitlement?.public_access_url || "").trim();
                        const canOpen = Boolean(entitlement?.can_open && accessUrl);
                        return (
                          <Box
                            key={entitlement.id}
                            sx={{ p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1.5, backgroundColor: "rgba(15, 23, 42, 0.02)" }}
                          >
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 0.75 }}>
                              <Typography sx={{ fontWeight: 600 }}>
                                {entitlement.title || "Digital asset"}
                              </Typography>
                              <Chip
                                size="small"
                                label={entitlement.status_label || toTitle(state)}
                                color={
                                  isActive ? "success" : isPending ? "warning" : "default"
                                }
                              />
                            </Stack>
                            {entitlement.access_instructions ? (
                              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                                {entitlement.access_instructions}
                              </Typography>
                            ) : null}
                            {entitlement.access_code ? (
                              <Typography variant="body2" sx={{ mb: 0.5 }}>
                                Access code: <b>{entitlement.access_code}</b>
                              </Typography>
                            ) : entitlement.access_code_hint ? (
                              <Typography variant="body2" sx={{ mb: 0.5 }}>
                                Access code hint: {entitlement.access_code_hint}
                              </Typography>
                            ) : null}
                            <Typography variant="body2" color="text.secondary">
                              Downloads: {Number(entitlement.download_count || 0)}
                              {entitlement.max_downloads != null
                                ? ` / ${Number(entitlement.max_downloads)}`
                                : " (unlimited)"}
                            </Typography>
                            {entitlement.entitlement_expires_at ? (
                              <Typography variant="caption" color="text.secondary">
                                Access expires: {new Date(entitlement.entitlement_expires_at).toLocaleString()}
                              </Typography>
                            ) : null}
                            {!isActive && entitlement?.deny_message ? (
                              <Alert severity="info" sx={{ mt: 1 }}>{entitlement.deny_message}</Alert>
                            ) : null}
                            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                              <Button
                                size="small"
                                variant="outlined"
                                disabled={!entitlement?.can_open}
                                onClick={async () => {
                                  const freshUrl = await refreshDigitalAccessLink(entitlement.id);
                                  if (freshUrl) {
                                    window.open(freshUrl, "_blank", "noopener,noreferrer");
                                  }
                                }}
                              >
                                Open / Download
                              </Button>
                              <Button
                                size="small"
                                onClick={() => refreshDigitalAccessLink(entitlement.id)}
                                disabled={isPending}
                              >
                                Refresh link
                              </Button>
                            </Stack>
                          </Box>
                        );
                      })}
                    </Stack>
                  )}
                </Box>
              ) : null}

              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Timeline</Typography>
                {(selectedOrder.events || []).length ? (
                  <Stack spacing={0.75} sx={{ mt: 1 }}>
                    {(selectedOrder.events || []).map((event) => (
                      <Box key={event.id} sx={{ p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1.5 }}>
                        <Typography sx={{ fontWeight: 700 }}>{customerOrderTimelineLabel(event.event_type)}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {event.created_at ? new Date(event.created_at).toLocaleString() : "-"}
                        </Typography>
                        {event.note ? (
                          <Typography variant="body2" sx={{ mt: 0.25 }}>{event.note}</Typography>
                        ) : null}
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">No timeline events yet.</Typography>
                )}
              </Box>
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ justifyContent: "flex-end", p: 2 }}>
          <Button onClick={closeOrderDetail}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
