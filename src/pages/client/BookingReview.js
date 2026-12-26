import React, { useMemo } from "react";
import { Box, Typography, Button, Chip, Alert, Paper, Stack, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { getUserTimezone } from "../../utils/timezone";
import { appointmentPrice } from "../../utils/appointmentCart";
import { formatCurrency } from "../../utils/formatters";
import { bookingLocalDateTime, slotOccurrenceLabel } from "../../utils/bookingSlots";

export default function BookingReview({
  companySlug,
  service,
  artist,
  slot,
  onEditService,
  onEditArtist,
  onEditSlot,
  onConfirm,
}) {
  const userTimezone = getUserTimezone();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const accent = "var(--page-btn-bg, var(--sched-primary))";
  const accentContrast = "var(--page-btn-color, #ffffff)";
  const focusRing = {
    outline: `2px solid var(--page-focus-ring, var(--page-btn-bg, var(--sched-primary)))`,
    outlineOffset: 2,
  };
  const softBg = "var(--page-btn-bg-soft, rgba(15,23,42,0.12))";
  const borderColor = "var(--page-border-color, rgba(15,23,42,0.16))";
  const bodyColor = "var(--page-body-color, inherit)";
  const actionButtonSx = {
    backgroundColor: accent,
    color: accentContrast,
    fontWeight: 700,
    textTransform: "none",
    borderRadius: "var(--page-btn-radius, 12px)",
    boxShadow: "var(--page-btn-shadow, 0 16px 32px rgba(15,23,42,0.16))",
    "&:hover": {
      backgroundColor: "var(--page-btn-bg-hover, var(--page-btn-bg, var(--sched-primary)))",
      color: accentContrast,
    },
    "&:focus-visible": focusRing,
  };
  const textButtonSx = {
    textTransform: "none",
    fontWeight: 600,
    color: accent,
    "&:focus-visible": focusRing,
  };
  const chipSx = {
    backgroundColor: softBg,
    borderRadius: 999,
    fontWeight: 600,
    border: `1px solid ${borderColor}`,
    color: bodyColor,
  };
  const cardSx = {
    p: { xs: 2.5, sm: 3 },
    borderRadius: 3,
    border: `1px solid ${borderColor}`,
    backgroundColor: "var(--page-card-bg, var(--page-surface-bg, #ffffff))",
    backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 100%)",
    boxShadow: "var(--page-card-shadow, 0 18px 45px rgba(15,23,42,0.12))",
  };
  const sectionSx = {
    p: 2,
    borderRadius: 2,
    border: `1px solid ${borderColor}`,
    backgroundColor: "var(--page-surface-bg, #ffffff)",
  };

  const tz = useMemo(() => slot?.timezone || userTimezone, [slot, userTimezone]);

  // The selected UTC instant distinguishes the two occurrences of a repeated hour.
  const { start, end, totalPrice } = useMemo(() => {
    if (!slot?.date || !slot?.start_time) return { totalPrice: 0 };

    const start = slot.start_utc
      ? bookingLocalDateTime(slot.start_utc, tz)
      : bookingLocalDateTime(`${slot.date}T${slot.start_time}`, tz);
    const addons = slot.addons || [];
    const addonMinutes = addons.reduce((sum, addon) => sum + Number(addon.duration || 0), 0);
    const serviceEnd = slot.end_utc
      ? bookingLocalDateTime(slot.end_utc, tz)
      : start.plus({ minutes: Number(service?.duration || 0) });
    const end = bookingLocalDateTime(serviceEnd.plus({ minutes: addonMinutes }).toUTC().toISO(), tz);
    const addCost = addons.reduce((sum, addon) => sum + Number(addon.base_price || 0), 0);
    const price = slot.client_package_id ? 0 : appointmentPrice(service, artist);
    return { start, end, totalPrice: price == null ? null : price + addCost };
  }, [slot, tz, service, artist]);

  const displayDate = start?.isValid ? start.toISODate() : "N/A";
  const displayStart = start?.isValid
    ? start.toFormat("HH:mm") + slotOccurrenceLabel(slot.start_utc, tz)
    : "N/A";
  const displayEnd = end?.isValid
    ? (end.toISODate() !== displayDate ? end.toISODate() + " " : "") +
      end.toFormat("HH:mm") + slotOccurrenceLabel(end.toUTC().toISO(), tz)
    : null;

  const addons = slot?.addons || [];

  return (
    <Box p={{ xs: 2, sm: 3 }} maxWidth={680} mx="auto">
      <Paper sx={cardSx}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant={isMobile ? "h5" : "h4"} fontWeight={800} gutterBottom>
              Review Your Booking
            </Typography>
            <Alert severity="info" sx={{ mb: 0 }}>
              Times are shown in <strong>{tz}</strong>
            </Alert>
          </Box>

          {/* Service */}
          <Box sx={sectionSx}>
            <Typography variant="subtitle1">
              <strong>Service:</strong> {service?.name || "N/A"}
            </Typography>
            <Button onClick={onEditService} size="small" sx={{ mt: 1, ...textButtonSx }}>
              Edit
            </Button>
          </Box>

          {/* Artist */}
          <Box sx={sectionSx}>
            <Typography variant="subtitle1">
              <strong>Employee:</strong> {artist?.full_name || artist?.name || "N/A"}
            </Typography>
            <Button onClick={onEditArtist} size="small" sx={{ mt: 1, ...textButtonSx }}>
              Edit
            </Button>
          </Box>

          {/* Date & Time */}
          <Box sx={sectionSx}>
            <Typography variant="subtitle1">
              <strong>Date:</strong> {displayDate}
            </Typography>
            <Typography variant="subtitle1">
              <strong>Time:</strong> {displayStart} {displayEnd ? `– ${displayEnd}` : ""}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              (Local time: {tz})
            </Typography>
            <Button onClick={onEditSlot} size="small" sx={{ mt: 1, ...textButtonSx }}>
              Edit
            </Button>
          </Box>

          {/* Add-ons */}
          {addons.length > 0 && (
            <Box sx={sectionSx}>
              <Typography variant="subtitle1"><strong>Add-ons:</strong></Typography>
              <Box sx={{ mt: 1 }}>
                {addons.map(ad => (
                  <Chip
                    key={ad.id}
                    label={`${ad.name} (+${ad.duration} min $${Number(ad.base_price).toFixed(2)})`}
                    sx={{ mr: 1, mb: 1, ...chipSx }}
                  />
                ))}
              </Box>
            </Box>
          )}

          {/* Total Price */}
          <Box
            sx={{
              px: 2,
              py: 1.5,
              borderRadius: 999,
              border: `1px solid ${borderColor}`,
              backgroundColor: softBg,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontWeight: 700,
            }}
          >
            <Typography variant="subtitle1" fontWeight={700}>
              Total Price
            </Typography>
            <Typography variant="h6" fontWeight={800}>
              {totalPrice == null ? "Choose an available provider" : formatCurrency(totalPrice)}
            </Typography>
          </Box>

          {/* Confirm button */}
          <Button
            variant="contained"
            color="primary"
            fullWidth
            sx={{ mt: 0.5, py: 1.6, fontSize: "18px", ...actionButtonSx }}
            disabled={totalPrice == null}
            onClick={() => {
              const slotWithAddons = {
                ...slot,
                timezone: tz,
                addons,
                addon_ids: addons.map(a => a.id),
              };
              onConfirm(slotWithAddons);
            }}
          >
            Confirm & Continue
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
