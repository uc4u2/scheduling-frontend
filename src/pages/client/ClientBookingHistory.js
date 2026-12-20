// src/pages/client/ClientBookingHistory.js
import React, { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  Button,
  DialogActions,
  Divider,
} from "@mui/material";
import GetAppIcon from "@mui/icons-material/GetApp";
import api from "../../utils/api";
import PaymentHistory from "./PaymentHistory";

import { getUserTimezone } from "../../utils/timezone";
import { slotOccurrenceLabel } from "../../utils/bookingSlots";
import { persistTenantSlug, resolveTenantSlug, tenantParams } from "../../utils/clientTenant";

// Helper to set chip colors
function statusColor(status) {
  switch (status) {
    case "booked":
      return "primary";
    case "completed":
      return "success";
    case "cancelled":
      return "error";
    default:
      return "default";
  }
}

export default function ClientBookingHistory() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const location = useLocation();
  const { slug: routeSlug } = useParams();

  const userTimezone = getUserTimezone();
  const tenantSlug = resolveTenantSlug({ routeSlug, search: location.search });

  useEffect(() => {
    if (tenantSlug) persistTenantSlug(tenantSlug);
  }, [tenantSlug]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    api
      .get("/api/client/bookings", {
        headers: { Authorization: `Bearer ${token}` },
        params: tenantParams(tenantSlug),
      })
      .then((res) => setBookings(res.data.bookings || []))
      .catch((err) => {
        console.error("Failed to load client booking history:", err);
        setBookings([]);
      })
      .finally(() => setLoading(false));
  }, [tenantSlug]);

  useEffect(() => {
    const token = () => localStorage.getItem("token");
    const handler = () => {
      api
        .get("/api/client/bookings", {
          headers: { Authorization: 'Bearer ' + token() },
          params: tenantParams(tenantSlug),
        })
        .then((res) => setBookings(res.data.bookings || []))
        .catch((err) => console.error("Failed to load client booking history:", err));
    };

    window.addEventListener("booking:changed", handler);
    return () => window.removeEventListener("booking:changed", handler);
  }, [tenantSlug]);

  const handleViewBooking = (id) => {
    const token = localStorage.getItem("token");
    api
      .get(`/api/client/bookings/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        params: tenantParams(tenantSlug),
      })
      .then((res) => {
        setSelected(res.data);
        setDetailOpen(true);
      })
      .catch((err) => console.error("Failed to fetch booking details:", err));
  };

  const handleCancelBooking = async () => {
    if (!selected) return;
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;

    const token = localStorage.getItem("token");
    try {
      await api.post(`/api/client/bookings/${selected.id}/cancel`, null, {
        headers: { Authorization: `Bearer ${token}` },
        params: tenantParams(tenantSlug),
      });

      setBookings((prev) =>
        prev.map((b) => (b.id === selected.id ? { ...b, status: "cancelled" } : b))
      );
      setSelected({ ...selected, status: "cancelled" });
    } catch (err) {
      alert("Failed to cancel booking. Please try again.");
    }
  };

  const downloadInvoice = async (bookingId) => {
    try {
      const token = localStorage.getItem("token");
      const res = await api.get(`/invoices/${bookingId}?format=pdf`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `invoice-${bookingId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      alert("Invoice download failed.");
    }
  };

  if (loading) return <CircularProgress sx={{ mt: 3 }} />;

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        My Bookings
      </Typography>

      <Paper>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Service</TableCell>
              <TableCell>Provider</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Invoice</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {bookings.map((b) => {
              const displayDate = b.local_date || b.date || "";
              const displayTime = b.local_start_time || b.start_time || "";

              return (
                <TableRow key={b.id}>
                  <TableCell>{displayDate} {displayTime}{slotOccurrenceLabel(b.start_utc, b.timezone)}{b.timezone ? ` (${b.timezone})` : ""}</TableCell>
                  <TableCell>{b.service || b.service_name}</TableCell>
                  <TableCell>{b.recruiter || b.recruiter_name}</TableCell>
                  <TableCell>
                    <Chip color={statusColor(b.status)} label={b.status.toUpperCase()} />
                  </TableCell>
                  <TableCell>
                    <IconButton onClick={() => downloadInvoice(b.id)}>
                      <GetAppIcon />
                    </IconButton>
                  </TableCell>
                  <TableCell>
                    <Button size="small" onClick={() => handleViewBooking(b.id)}>View</Button>
                  </TableCell>
                </TableRow>
              );
            })}

            {bookings.length === 0 && (
              <TableRow>
                <TableCell colSpan={6}>
                  <Typography align="center">No bookings found.</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="sm" fullWidth>
        <DialogContent>
          {selected ? (
            <Box>
              <Typography variant="h6" gutterBottom>Booking Details</Typography>

              {(() => {
                const displayDate = selected.local_date || selected.date || "";
                const displayStartTime = (selected.local_start_time || selected.start_time || "") +
                  slotOccurrenceLabel(selected.start_utc, selected.timezone);
                const displayEndTime = (
                  selected.local_end_date && selected.local_end_date !== displayDate
                    ? selected.local_end_date + " " : ""
                ) + (selected.local_end_time || selected.end_time || "") +
                  slotOccurrenceLabel(selected.end_utc, selected.timezone);
                return (
                  <>
                    <Typography><b>Date:</b> {displayDate}</Typography>
                    <Typography><b>Time:</b> {displayStartTime} - {displayEndTime}{selected.timezone ? ` (${selected.timezone})` : ""}</Typography>
                  </>
                );
              })()}

              <Typography><b>Service:</b> {selected.service}</Typography>
              <Typography><b>Employee:</b> {selected.recruiter}</Typography>
              <Typography>
                <b>Status:</b>
                <Chip color={statusColor(selected.status)} label={selected.status.toUpperCase()} sx={{ ml: 1 }} />
              </Typography>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle1" gutterBottom>Payment History</Typography>
              <PaymentHistory appointmentId={selected.id} canRefund={false} />

              {selected.status !== "cancelled" && (
                <DialogActions>
                  <Button color="error" onClick={handleCancelBooking}>
                    Cancel Booking
                  </Button>
                </DialogActions>
              )}
            </Box>
          ) : (
            <Typography>Loading details...</Typography>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
