// src/pages/sections/management/ServiceManagement.js

import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Typography,
  IconButton,
  Snackbar,
  Paper,
  Stack,
  CircularProgress,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  FormControl,
  FormControlLabel,
  FormLabel,
  Tooltip,
  Radio,
  RadioGroup,
  Checkbox,
  MenuItem,
  Drawer,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import {
  Add,
  Edit,
  Delete,
  PhotoCamera,
  CloudUpload,
  DeleteOutline,
  InfoOutlined,
  ExpandMore,
} from "@mui/icons-material";
import api from "../../../utils/api";
import { useSignature } from "../../../components/signature/Signature";
import CategoryAutocomplete from "../../../components/common/CategoryAutocomplete";
import CategoryManagerDialog from "../../../components/common/CategoryManagerDialog";
import TutorialHelpCard from "../../../components/tutorials/TutorialHelpCard";
import ManagementImageThumbnail from "../../../components/common/ManagementImageThumbnail";
import { SERVICE_MANAGEMENT_TUTORIAL_GROUP } from "../../../tutorials/appTutorialCatalog";
import BookingPaymentPreviewDialog, { buildBookingPreviewSummary } from "../../../components/booking/BookingPaymentPreviewDialog";

const emptyForm = {
  name: "",
  category: "",
  duration: 60,
  base_price: 0,
  description: "",
  booking_mode: "one_to_one",
  default_capacity: 1,
  allow_packages: false,
};

const emptyPackageForm = {
  id: null,
  name: "",
  service_id: null,
  session_qty: 5,
  price: 0,
  expires_in: "",
  booking_window_start: "",
  booking_window_end: "",
};

const detectBrowserTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
};

const toDateTimeLocalInput = (value) => {
  if (!value) return "";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (num) => String(num).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

const ServiceManagement = ({ token, supportMode = false }) => {
  const { t, i18n } = useTranslation();
  const { active: signature } = useSignature();

  const [services, setServices] = useState([]);
  const [serviceCategories, setServiceCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [packagesOpen, setPackagesOpen] = useState(false);
  const [packagesLoading, setPackagesLoading] = useState(false);
  const [packages, setPackages] = useState([]);
  const [packageForm, setPackageForm] = useState(emptyPackageForm);
  const [editingPackage, setEditingPackage] = useState(null);
  const [snk, setSnk] = useState({ open: false, key: "" });
  const [imageModal, setImageModal] = useState(false);
  const [imageTarget, setImageTarget] = useState(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [packageHelpOpen, setPackageHelpOpen] = useState(false);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [bookingPreview, setBookingPreview] = useState(null);
  const [previewStale, setPreviewStale] = useState(false);

  const auth = { headers: { Authorization: `Bearer ${token}` } };

  const columns = useMemo(
    () => [
      {
        field: "image_preview",
        headerName: t("manager.service.columns.image", "Image"),
        width: 76,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        align: "center",
        headerAlign: "center",
        renderCell: (params) => (
          <ManagementImageThumbnail
            row={params.row}
            label={params.row.name || "service"}
            onClick={() => openImages(params.row)}
          />
        ),
      },
      { field: "name", headerName: t("manager.service.columns.name"), flex: 1,
        ...(signature && { minWidth: 165 }) },
      {
        field: "category",
        headerName: t("manager.service.columns.category"),
        ...(signature && { minWidth: 140 }),
        flex: 1,
        valueGetter: (params) => params.row.category || "Uncategorized",
      },
      { field: "duration", headerName: t("manager.service.columns.duration"), width: 100 },
      {
        field: "booking_mode",
        headerName: t("manager.service.columns.bookingMode", "Booking type"),
        width: 140,
        valueFormatter: (params) =>
          params.value === "group"
            ? t("manager.service.booking.group", "Group")
            : t("manager.service.booking.oneToOne", "1:1"),
      },
      {
        field: "default_capacity",
        headerName: t("manager.service.columns.capacity", "Capacity"),
        width: 110,
        valueFormatter: (params) =>
          params.row?.booking_mode === "group"
            ? Number(params.value || 1)
            : "-",
      },
      {
        field: "base_price",
        headerName: t("manager.service.columns.price"),
        width: 140,
        valueFormatter: (params) => `$${Number(params.value).toFixed(2)}`,
      },
      {
        field: "actions",
        headerName: t("manager.service.columns.actions"),
        width: 160,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: (params) => (
          <>
            <IconButton
              color="primary"
              onClick={() => openImages(params.row)}
            >
              <PhotoCamera />
            </IconButton>
            <IconButton onClick={() => show(params.row)}>
              <Edit />
            </IconButton>
            <IconButton color="error" onClick={() => handleDelete(params.row.id)}>
              <Delete />
            </IconButton>
          </>
        ),
      },
    ],
    [i18n.language, t, signature]
  );

  const localeText = useMemo(
    () => ({
      noRowsLabel: t("manager.service.table.noRows"),
      footerRowPerPage: t("common.rowsPerPage"),
    }),
    [i18n.language, t]
  );

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ active: "true" });
      if (categoryFilter) {
        params.set("category", categoryFilter);
      }
      const { data } = await api.get(`/booking/services?${params.toString()}`, auth);
      const serviceRows = Array.isArray(data) ? data : [];
      setServices(serviceRows);
      try {
        const { data: categoryPayload } = await api.get(`/booking/service-categories`, auth);
        const categoryRows = Array.isArray(categoryPayload)
          ? categoryPayload.map((name) => ({ name, count: serviceRows.filter((row) => String(row.category || "").trim().toLowerCase() === String(name || "").trim().toLowerCase()).length }))
          : Array.isArray(categoryPayload?.categories)
            ? categoryPayload.categories
            : [];
        setServiceCategories(categoryRows);
      } catch {
        const fallback = Array.from(
          new Map(
            serviceRows
              .map((row) => String(row.category || "").trim())
              .filter(Boolean)
              .map((name) => [name.toLowerCase(), { name, count: serviceRows.filter((row) => String(row.category || "").trim().toLowerCase() === name.toLowerCase()).length }])
          ).values()
        );
        setServiceCategories(fallback);
      }
    } catch (err) {
      console.error("ServiceManagement load error", err);
      setSnk({ open: true, key: "manager.service.messages.loadError" });
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFilter]);

  const show = (row = null) => {
    setEditing(row);
    if (row) {
      setForm({
        ...emptyForm,
        ...row,
        booking_mode: row.booking_mode || "one_to_one",
        default_capacity: Number(row.default_capacity || 1),
        allow_packages: Boolean(row.allow_packages),
      });
    } else {
      setForm(emptyForm);
    }
    setOpen(true);
  };

  const handleCloseDialog = () => {
    setOpen(false);
    setEditing(null);
    setForm(emptyForm);
    setPreviewOpen(false);
    setPreviewError("");
    setBookingPreview(null);
    setPreviewStale(false);
  };

  useEffect(() => {
    if (!open || !bookingPreview) return;
    setPreviewStale(true);
  }, [form, open, bookingPreview]);

  const runPreview = async () => {
    setPreviewLoading(true);
    setPreviewError("");
    try {
      const { data } = await api.post(
        "/api/manager/booking-payment-preview",
        {
          source_type: "service_draft",
          service: {
            name: form.name,
            base_price: form.base_price,
          },
        },
        auth
      );
      setBookingPreview(data);
      setPreviewStale(false);
      setPreviewOpen(true);
    } catch (err) {
      setPreviewError(err?.response?.data?.error || "Unable to preview customer payment.");
      setPreviewOpen(true);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCopyPreview = async () => {
    if (!bookingPreview) return;
    try {
      await navigator.clipboard.writeText(buildBookingPreviewSummary(bookingPreview));
      setSnk({ open: true, key: "Booking payment preview copied." });
    } catch {
      setSnk({ open: true, key: "Unable to copy the booking payment preview." });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t("manager.service.confirmDelete"))) return;
    try {
      await api.delete(`/booking/services/${id}`, auth);
      await load();
      setSnk({ open: true, key: "manager.service.messages.deleted" });
    } catch (err) {
      console.error("ServiceManagement delete error", err);
      setSnk({ open: true, key: "manager.service.messages.deleteFailed" });
    }
  };

  const save = async () => {
    const payload = {
      ...form,
      category: String(form.category || "").trim(),
    };
    try {
      if (editing) {
        await api.put(`/booking/services/${editing.id}`, payload, auth);
        setSnk({ open: true, key: "manager.service.messages.updated" });
      } else {
        await api.post(`/booking/services`, payload, auth);
        setSnk({ open: true, key: "manager.service.messages.added" });
      }
      handleCloseDialog();
      load();
    } catch (err) {
      console.error("ServiceManagement save error", err);
      setSnk({ open: true, key: "manager.service.messages.saveFailed" });
    }
  };

  const renameServiceCategory = async (oldName, newName) => {
    const { data } = await api.patch(
      `/booking/service-categories/${encodeURIComponent(oldName)}`,
      { name: newName },
      auth
    );
    if (categoryFilter === oldName) {
      setCategoryFilter(data?.new_name || newName);
    } else {
      await load();
    }
    setSnk({
      open: true,
      key: `${Number(data?.affected_count || 0)} services moved to ${data?.new_name || newName}.`,
    });
  };

  const removeServiceCategory = async (name) => {
    const { data } = await api.delete(
      `/booking/service-categories/${encodeURIComponent(name)}`,
      auth
    );
    if (categoryFilter === name) {
      setCategoryFilter("");
    } else {
      await load();
    }
    setSnk({
      open: true,
      key: `${Number(data?.affected_count || 0)} services moved to Uncategorized.`,
    });
  };

  const loadPackages = async () => {
    setPackagesLoading(true);
    try {
      const { data } = await api.get(`/booking/packages`, auth);
      setPackages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("ServiceManagement loadPackages error", err);
      setSnk({ open: true, key: "Unable to load packages." });
    } finally {
      setPackagesLoading(false);
    }
  };

  const openPackages = () => {
    setPackagesOpen(true);
    setEditingPackage(null);
    setPackageForm(emptyPackageForm);
    loadPackages();
  };

  const closePackages = () => {
    setPackagesOpen(false);
    setEditingPackage(null);
    setPackageForm(emptyPackageForm);
  };

  const editPackage = (pkg) => {
    setEditingPackage(pkg);
    setPackageForm({
      id: pkg.id,
      name: pkg.name || "",
      service_id: pkg.service_id || pkg.service?.id || "",
      session_qty: Number(pkg.session_qty || 1),
      price: Number(pkg.price || 0),
      expires_in: pkg.expires_in ?? "",
      booking_window_start: toDateTimeLocalInput(pkg.booking_window_start),
      booking_window_end: toDateTimeLocalInput(pkg.booking_window_end),
    });
  };

  const savePackage = async () => {
    const sessionQty = Math.max(1, Number(packageForm.session_qty) || 1);
    const price = Number(packageForm.price) || 0;
    const expiresIn =
      packageForm.expires_in === "" ? null : Number(packageForm.expires_in);
    const bookingWindowStart = packageForm.booking_window_start || null;
    const bookingWindowEnd = packageForm.booking_window_end || null;
    if (!packageForm.service_id) {
      setSnk({ open: true, key: "Select a service for this package." });
      return;
    }
    if (sessionQty < 1 || price < 0) {
      setSnk({ open: true, key: "Package settings need valid values." });
      return;
    }
    if (Number.isFinite(expiresIn) && expiresIn < 1) {
      setSnk({ open: true, key: "Expiry must be 1 day or more." });
      return;
    }
    if (bookingWindowStart && bookingWindowEnd && bookingWindowEnd <= bookingWindowStart) {
      setSnk({ open: true, key: "Booking window end must be after the start." });
      return;
    }
    const payload = {
      name:
        packageForm.name ||
        `${services.find((s) => s.id === packageForm.service_id)?.name || "Package"}`,
      service_id: packageForm.service_id,
      session_qty: sessionQty,
      price,
      expires_in: Number.isFinite(expiresIn) ? expiresIn : null,
      booking_window_start: bookingWindowStart,
      booking_window_end: bookingWindowEnd,
      booking_window_timezone: detectBrowserTimezone() || undefined,
    };
    try {
      if (editingPackage?.id) {
        await api.patch(`/booking/packages/${editingPackage.id}`, payload, auth);
      } else {
        await api.post(`/booking/packages`, payload, auth);
      }
      setSnk({ open: true, key: "Package saved." });
      setEditingPackage(null);
      setPackageForm(emptyPackageForm);
      loadPackages();
    } catch (err) {
      console.error("ServiceManagement savePackage error", err);
      setSnk({ open: true, key: "Package save failed." });
    }
  };

  const deletePackage = async (pkgId) => {
    if (!window.confirm("Delete this package?")) return;
    try {
      await api.delete(`/booking/packages/${pkgId}`, auth);
      setSnk({ open: true, key: "Package deleted." });
      loadPackages();
    } catch (err) {
      console.error("ServiceManagement deletePackage error", err);
      setSnk({ open: true, key: "Package delete failed." });
    }
  };

  const openImages = async (row) => {
    setImageModal(true);
    setImageTarget(null);
    try {
      const { data } = await api.get(`/booking/services/${row.id}`, auth);
      setImageTarget(data);
    } catch (err) {
      console.error("ServiceManagement openImages error", err);
      setSnk({ open: true, key: "manager.service.messages.loadError" });
    }
  };

  const closeImages = () => {
    setImageModal(false);
    setImageTarget(null);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !imageTarget) return;

    const formData = new FormData();
    formData.append("file", file);

    setImageUploading(true);
    try {
      await api.post(
        `/booking/services/${imageTarget.id}/images`,
        formData,
        {
          ...auth,
          headers: {
            ...auth.headers,
            "Content-Type": "multipart/form-data",
          },
        }
      );
      const { data } = await api.get(`/booking/services/${imageTarget.id}`, auth);
      setImageTarget(data);
      setServices((current) =>
        current.map((service) => (service.id === data.id ? data : service))
      );
      setSnk({ open: true, key: "manager.service.messages.updated" });
    } catch (err) {
      console.error("ServiceManagement upload image error", err);
      setSnk({ open: true, key: "manager.service.messages.saveFailed" });
    } finally {
      setImageUploading(false);
      if (event?.target) {
        event.target.value = "";
      }
    }
  };

  const removeImage = async (imageId) => {
    if (!imageTarget) return;
    try {
      await api.delete(`/booking/service-images/${imageId}`, auth);
      const { data } = await api.get(`/booking/services/${imageTarget.id}`, auth);
      setImageTarget(data);
      setServices((current) =>
        current.map((service) => (service.id === data.id ? data : service))
      );
      setSnk({ open: true, key: "manager.service.messages.updated" });
    } catch (err) {
      console.error("ServiceManagement remove image error", err);
      setSnk({ open: true, key: "manager.service.messages.deleteFailed" });
    }
  };

  return (
    <Box p={signature ? { xs: 1.5, sm: 3 } : 3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}
        sx={signature ? { flexWrap: "wrap", gap: 1 } : undefined}>
        <Typography variant="h4">{t("manager.service.title")}</Typography>
        <Button
          variant="outlined"
          startIcon={<InfoOutlined />}
          onClick={() => setHelpOpen(true)}
        >
          {t("manager.service.help", "Help")}
        </Button>
      </Stack>

      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={1.5}
        alignItems={{ xs: "stretch", md: "center" }}
        sx={{ mb: 2 }}
      >
        <Button startIcon={<Add />} variant="contained" onClick={() => show()}>
          {t("manager.service.buttonAdd")}
        </Button>
        <Button variant="outlined" onClick={openPackages}>
          {t("manager.service.buttonPackages", "Packages")}
        </Button>
        <Button variant="outlined" onClick={() => setCategoryManagerOpen(true)}>
          Manage Categories
        </Button>
        <TextField
          select
          size="small"
          label="Category"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          sx={{ minWidth: { xs: "100%", md: 220 }, ml: { md: "auto" } }}
        >
          <MenuItem value="">All categories</MenuItem>
          <MenuItem value="__uncategorized__">Uncategorized</MenuItem>
          {serviceCategories.map((category) => (
            <MenuItem key={category.name} value={category.name}>
              {category.name}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <Paper>
        <DataGrid
          sx={signature ? { "& .MuiDataGrid-cell": { whiteSpace: "nowrap" },
            "& .MuiDataGrid-footerContainer": { flexWrap: "wrap" } } : undefined}
          rows={services}
          loading={loading}
          autoHeight
          disableSelectionOnClick
          pageSizeOptions={[10, 25, 50]}
          paginationModel={{ pageSize: 10, page: 0 }}
          columns={columns}
          localeText={localeText}
          getRowId={(row) => row.id}
        />
      </Paper>

      <Dialog open={open} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editing ? t("manager.service.dialog.editTitle") : t("manager.service.dialog.addTitle")}
        </DialogTitle>
        <DialogContent>
          <TextField
            label={t("manager.service.dialog.name")}
            fullWidth
            margin="dense"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <CategoryAutocomplete
            label={t("manager.service.dialog.category")}
            fullWidth
            margin="dense"
            value={form.category}
            onChange={(value) => setForm({ ...form, category: value })}
            categories={serviceCategories}
          />
          <TextField
            label={t("manager.service.dialog.duration")}
            type="number"
            fullWidth
            margin="dense"
            value={form.duration}
            onChange={(event) =>
              setForm({ ...form, duration: Number(event.target.value) || 0 })
            }
          />
          <TextField
            label={t("manager.service.dialog.basePrice")}
            type="number"
            fullWidth
            margin="dense"
            value={form.base_price}
            onChange={(event) =>
              setForm({ ...form, base_price: Number(event.target.value) || 0 })
            }
          />
          <TextField
            label={t("manager.service.dialog.description")}
            multiline
            rows={3}
            fullWidth
            margin="dense"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />

          <Divider sx={{ my: 2 }} />

          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography variant="subtitle1" fontWeight={600}>
              {t("manager.service.dialog.bookingSettings", "Booking settings")}
            </Typography>
            <Tooltip
              title="Choose how this service is booked and whether packages can be used."
            >
              <IconButton size="small" aria-label="Booking settings info">
                <InfoOutlined fontSize="inherit" />
              </IconButton>
            </Tooltip>
          </Stack>

          <FormControl component="fieldset" sx={{ mt: 1 }}>
            <FormLabel component="legend">
              <Stack direction="row" alignItems="center" spacing={1}>
                <span>{t("manager.service.dialog.bookingType", "Booking type")}</span>
                <Tooltip
                  title="One-to-one is a single client per time slot. Group/Class allows multiple clients up to the slot capacity."
                >
                  <IconButton size="small" aria-label="Booking type info">
                    <InfoOutlined fontSize="inherit" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </FormLabel>
            <RadioGroup
              row
              value={form.booking_mode}
              onChange={(event) =>
                setForm({
                  ...form,
                  booking_mode: event.target.value,
                  default_capacity:
                    event.target.value === "group"
                      ? Math.max(1, Number(form.default_capacity || 1))
                      : 1,
                })
              }
            >
              <FormControlLabel
                value="one_to_one"
                control={<Radio />}
                label={t("manager.service.booking.oneToOne", "One-to-one")}
              />
              <FormControlLabel
                value="group"
                control={<Radio />}
                label={t("manager.service.booking.group", "Group / Class")}
              />
            </RadioGroup>
          </FormControl>

          {form.booking_mode === "group" && (
            <TextField
              label={
                <Stack direction="row" alignItems="center" spacing={1}>
                  <span>{t("manager.service.dialog.defaultCapacity", "Default capacity")}</span>
                  <Tooltip title="Maximum seats available per slot for this group service.">
                    <IconButton size="small" aria-label="Default capacity info">
                      <InfoOutlined fontSize="inherit" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              }
              type="number"
              fullWidth
              margin="dense"
              inputProps={{ min: 1 }}
              value={form.default_capacity}
              onChange={(event) =>
                setForm({
                  ...form,
                  default_capacity: Math.max(1, Number(event.target.value) || 1),
                })
              }
            />
          )}

          <FormControlLabel
            sx={{ mt: 1 }}
            control={
              <Checkbox
                checked={Boolean(form.allow_packages)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setForm({ ...form, allow_packages: checked });
                }}
              />
            }
            label={
              <Stack direction="row" alignItems="center" spacing={1}>
                <span>
                  {t("manager.service.dialog.allowPackages", "Allow package redemption")}
                </span>
                <Tooltip title="Lets clients book this service using a prepaid package balance.">
                  <IconButton size="small" aria-label="Package redemption info">
                    <InfoOutlined fontSize="inherit" />
                  </IconButton>
                </Tooltip>
                <Button
                  size="small"
                  variant="text"
                  onClick={openPackages}
                  sx={{ textTransform: "none", fontWeight: 600 }}
                >
                  {t("manager.service.dialog.managePackages", "Manage packages")}
                </Button>
              </Stack>
            }
          />
          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
            {form.allow_packages
              ? t(
                  "manager.service.dialog.allowPackagesOn",
                  "Clients can redeem prepaid packages for this service."
                )
              : t(
                  "manager.service.dialog.allowPackagesOff",
                  "Clients will pay normally. Packages won’t be usable for this service."
                )}
          </Typography>
          {form.allow_packages && editing?.id && (packagesOpen || packages.length > 0) ? (
            packages.some((pkg) => Number(pkg.service_id) === Number(editing.id)) ? null : (
              <Typography variant="caption" color="warning.main" sx={{ mt: 0.5 }}>
                {t(
                  "manager.service.dialog.packageMissing",
                  "No package template exists for this service yet. Create one in Packages."
                )}
              </Typography>
            )
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>{t("manager.service.dialog.cancel")}</Button>
          {!supportMode && (
            <Button variant="outlined" onClick={runPreview}>
              Preview customer payment
            </Button>
          )}
          <Button onClick={save} variant="contained">
            {editing ? t("manager.service.dialog.update") : t("manager.service.dialog.create")}
          </Button>
        </DialogActions>
      </Dialog>

      {!supportMode && (
        <BookingPaymentPreviewDialog
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          preview={bookingPreview}
          loading={previewLoading}
          error={previewError}
          stale={previewStale}
          staleMessage="The Service changed after this preview. Refresh to see current payment behavior."
          onRefresh={runPreview}
          onCopySummary={handleCopyPreview}
        >
          <Typography variant="body2" color="text.secondary">
            Preview the current unsaved Service price with your tenant’s current booking payment settings. The Service is not saved.
          </Typography>
        </BookingPaymentPreviewDialog>
      )}

      <Dialog open={packagesOpen} onClose={closePackages} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
            <span>{t("manager.service.packages.title", "Package templates")}</span>
            <Button
              size="small"
              variant="text"
              onClick={() => setPackageHelpOpen(true)}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              {t("manager.service.packages.helpButton", "How this works")}
            </Button>
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {t(
                "manager.service.packages.subtitle",
                "Create prepaid packages tied to a specific service. One package per service."
              )}
            </Typography>

            <Stack spacing={1}>
              <TextField
                label={t("manager.service.packages.name", "Package name")}
                fullWidth
                margin="dense"
                value={packageForm.name}
                onChange={(event) =>
                  setPackageForm({ ...packageForm, name: event.target.value })
                }
              />
              <TextField
                select
                label={t("manager.service.packages.service", "Service")}
                fullWidth
                margin="dense"
                value={packageForm.service_id ?? ""}
                onChange={(event) =>
                  setPackageForm({ ...packageForm, service_id: Number(event.target.value) })
                }
              >
                {services.map((svc) => (
                  <MenuItem key={svc.id} value={Number(svc.id)}>
                    {svc.name}
                  </MenuItem>
                ))}
              </TextField>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField
                  label={
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <span>
                        {t("manager.service.packages.sessions", "Sessions in package")}
                      </span>
                      <Tooltip title="Number of credits in the package. Each booking uses 1 credit.">
                        <IconButton size="small" aria-label="Package sessions info">
                          <InfoOutlined fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  }
                  type="number"
                  fullWidth
                  margin="dense"
                  inputProps={{ min: 1 }}
                  value={packageForm.session_qty}
                  onChange={(event) =>
                    setPackageForm({
                      ...packageForm,
                      session_qty: Math.max(1, Number(event.target.value) || 1),
                    })
                  }
                />
                <TextField
                  label={
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <span>{t("manager.service.packages.price", "Package price")}</span>
                      <Tooltip title="Total amount the client pays for the full package.">
                        <IconButton size="small" aria-label="Package price info">
                          <InfoOutlined fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  }
                  type="number"
                  fullWidth
                  margin="dense"
                  value={packageForm.price}
                  onChange={(event) =>
                    setPackageForm({
                      ...packageForm,
                      price: Number(event.target.value) || 0,
                    })
                  }
                />
              </Stack>
              <TextField
                label={
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <span>{t("manager.service.packages.expiry", "Expires in (days)")}</span>
                    <Tooltip title="Credits expire this many days after purchase. Leave blank for no expiry.">
                      <IconButton size="small" aria-label="Package expiry info">
                        <InfoOutlined fontSize="inherit" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                }
                type="number"
                fullWidth
                margin="dense"
                inputProps={{ min: 0 }}
                value={packageForm.expires_in}
                onChange={(event) =>
                  setPackageForm({
                    ...packageForm,
                    expires_in: event.target.value,
                  })
                }
                helperText={t("manager.service.packages.expiryHelp", "Leave blank for no expiration.")}
              />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField
                  label={t("manager.service.packages.bookingWindowStart", "Booking window starts")}
                  type="datetime-local"
                  fullWidth
                  margin="dense"
                  value={packageForm.booking_window_start}
                  onChange={(event) =>
                    setPackageForm({
                      ...packageForm,
                      booking_window_start: event.target.value,
                    })
                  }
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  label={t("manager.service.packages.bookingWindowEnd", "Booking window ends")}
                  type="datetime-local"
                  fullWidth
                  margin="dense"
                  value={packageForm.booking_window_end}
                  onChange={(event) =>
                    setPackageForm({
                      ...packageForm,
                      booking_window_end: event.target.value,
                    })
                  }
                  InputLabelProps={{ shrink: true }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {t(
                  "manager.service.packages.bookingWindowHelp",
                  "Optional. Clients can buy the package anytime, but credits can only be redeemed for bookings inside this window. Times use your current timezone when editing."
                )}
              </Typography>
            </Stack>

            <Button variant="contained" onClick={savePackage}>
              {editingPackage ? t("manager.service.packages.update", "Update package") : t("manager.service.packages.create", "Create package")}
            </Button>

            <Divider />

            {packagesLoading ? (
              <Stack direction="row" alignItems="center" spacing={1}>
                <CircularProgress size={18} />
                <Typography variant="body2" color="text.secondary">
                  {t("manager.service.packages.loading", "Loading packages...")}
                </Typography>
              </Stack>
            ) : (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>{t("manager.service.packages.table.name", "Package")}</TableCell>
                    <TableCell>{t("manager.service.packages.table.service", "Service")}</TableCell>
                    <TableCell>{t("manager.service.packages.table.sessions", "Sessions")}</TableCell>
                    <TableCell>{t("manager.service.packages.table.price", "Price")}</TableCell>
                    <TableCell>{t("manager.service.packages.table.expires", "Expires")}</TableCell>
                    <TableCell>{t("manager.service.packages.table.bookingWindow", "Booking window")}</TableCell>
                    <TableCell align="right">{t("manager.service.packages.table.actions", "Actions")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {packages.map((pkg) => (
                    <TableRow key={pkg.id}>
                      <TableCell>{pkg.name}</TableCell>
                      <TableCell>{pkg.service?.name || pkg.service_id}</TableCell>
                      <TableCell>{pkg.session_qty}</TableCell>
                      <TableCell>{Number(pkg.price || 0).toFixed(2)}</TableCell>
                      <TableCell>{pkg.expires_in ? `${pkg.expires_in} days` : "No expiry"}</TableCell>
                      <TableCell>
                        {pkg.booking_window_start || pkg.booking_window_end
                          ? `${toDateTimeLocalInput(pkg.booking_window_start) || "Any time"} -> ${toDateTimeLocalInput(pkg.booking_window_end) || "Open-ended"}`
                          : "Any booking date"}
                      </TableCell>
                      <TableCell align="right">
                        <IconButton onClick={() => editPackage(pkg)}>
                          <Edit />
                        </IconButton>
                        <IconButton color="error" onClick={() => deletePackage(pkg.id)}>
                          <DeleteOutline />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                  {packages.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7}>
                        <Typography variant="body2" color="text.secondary" align="center">
                          {t("manager.service.packages.empty", "No packages yet.")}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closePackages}>
            {t("manager.service.packages.close", "Close")}
          </Button>
        </DialogActions>
      </Dialog>

      <Drawer
        anchor="right"
        open={packageHelpOpen}
        onClose={() => setPackageHelpOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: "100%", sm: 420 },
            maxWidth: "100%",
            p: 3,
          },
        }}
      >
        <Stack spacing={2.5}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
            <Typography variant="h6" fontWeight={800}>
              {t("manager.service.packages.helpTitle", "Package help")}
            </Typography>
            <Button onClick={() => setPackageHelpOpen(false)}>
              {t("common.close", "Close")}
            </Button>
          </Stack>

          <Typography variant="body2" color="text.secondary">
            {t(
              "manager.service.packages.helpIntro",
              "Use packages when a client pays in advance and then books future appointments from that prepaid balance."
            )}
          </Typography>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 1 }}>
            <Stack spacing={1}>
              <Typography variant="subtitle1" fontWeight={700}>
                {t("manager.service.packages.helpExampleTitle", "Live example")}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpExampleBody",
                  "An instructor runs 4-hour sessions and wants one student to reserve 8 sessions in April."
                )}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpExampleDuration",
                  "Service duration: 240 minutes"
                )}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpExampleSessions",
                  "Sessions in package: 8"
                )}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpExampleWindow",
                  "Booking window: April 1 to April 30"
                )}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t(
                  "manager.service.packages.helpExampleResult",
                  "After purchase, the client can book up to 8 separate 4-hour appointments inside that window. Each booking uses 1 credit."
                )}
              </Typography>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 1 }}>
            <Stack spacing={1}>
              <Typography variant="subtitle1" fontWeight={700}>
                {t("manager.service.packages.helpGroupTitle", "If 5 students each need a spot")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t(
                  "manager.service.packages.helpGroupBody",
                  "Packages are tracked per client. If 5 different students each need their own prepaid balance, each student needs their own package purchase or manager grant."
                )}
              </Typography>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 1 }}>
            <Stack spacing={1}>
              <Typography variant="subtitle1" fontWeight={700}>
                {t("manager.service.packages.helpRulesTitle", "Important rules")}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpRule1",
                  "Package price is the full prepaid amount, not the price per session."
                )}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpRule2",
                  "Each future appointment consumes 1 session credit."
                )}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpRule3",
                  "Booking window limits when the credits can be used, not when the package can be bought."
                )}
              </Typography>
              <Typography variant="body2">
                {t(
                  "manager.service.packages.helpRule4",
                  "Expires in days is separate from the booking window. You can leave expiry blank if the booking window is enough."
                )}
              </Typography>
            </Stack>
          </Paper>
        </Stack>
      </Drawer>

      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{t("manager.service.help.title", "Service setup help")}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <TutorialHelpCard
              tutorialGroup={SERVICE_MANAGEMENT_TUTORIAL_GROUP}
              title="Quick tutorial"
              body="Watch the service-setup walkthrough while you define booking type, pricing, and client-facing service details."
              watchLabel="Watch tutorial"
              moreLabel="More walkthroughs"
              youtubeLabel="Watch on YouTube"
              closeLabel={t("manager.service.help.close", "Close")}
              compact
            />

            <Typography variant="body2" color="text.secondary">
              {t(
                "manager.service.help.subtitle",
                "Use services for appointments, classes, and workshops. Keep each service clear and easy to book."
              )}
            </Typography>

            <Accordion defaultExpanded>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="subtitle1">
                  {t("manager.service.help.quickStart", "Quick start")}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={1}>
                  <Typography variant="body2">
                    {t(
                      "manager.service.help.quickStart.step1",
                      "1) Add a service name and category your clients understand."
                    )}
                  </Typography>
                  <Typography variant="body2">
                    {t(
                      "manager.service.help.quickStart.step2",
                      "2) Set the duration and base price shown in booking."
                    )}
                  </Typography>
                  <Typography variant="body2">
                    {t(
                      "manager.service.help.quickStart.step3",
                      "3) Choose booking type and save."
                    )}
                  </Typography>
                </Stack>
              </AccordionDetails>
            </Accordion>

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="subtitle1">
                  {t("manager.service.help.bookingType", "Booking type")}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={1}>
                  <Typography variant="body2">
                    {t(
                      "manager.service.help.bookingType.oneToOne",
                      "One-to-one: one client per time slot."
                    )}
                  </Typography>
                  <Typography variant="body2">
                    {t(
                      "manager.service.help.bookingType.group",
                      "Group/Class: multiple clients can book the same slot up to capacity."
                    )}
                  </Typography>
                </Stack>
              </AccordionDetails>
            </Accordion>

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="subtitle1">
                  {t("manager.service.help.capacity", "Default capacity")}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2">
                  {t(
                    "manager.service.help.capacity.text",
                    "For group services, set how many seats are available per time slot."
                  )}
                </Typography>
              </AccordionDetails>
            </Accordion>

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="subtitle1">
                  {t("manager.service.help.packages", "Allow package redemption")}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={1}>
                  <Typography variant="body2">
                    {t(
                      "manager.service.help.packages.desc",
                      "Lets clients book using a prepaid package balance instead of paying each time."
                    )}
                  </Typography>
                  <Typography variant="body2">
                    {t(
                      "manager.service.help.packages.example",
                      "Example: A “5 facials for $400” package gives 5 credits. Each booking uses 1 credit."
                    )}
                  </Typography>
                </Stack>
              </AccordionDetails>
            </Accordion>

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="subtitle1">
                  {t("manager.service.help.images", "Images & description")}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2">
                  {t(
                    "manager.service.help.images.text",
                    "Add 1–3 images and a short description so clients know what to expect."
                  )}
                </Typography>
              </AccordionDetails>
            </Accordion>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHelpOpen(false)}>
            {t("manager.service.help.close", "Close")}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={imageModal} onClose={closeImages} maxWidth="md" fullWidth>
        <DialogTitle>{t("manager.service.images.title", "Service images")}</DialogTitle>
        <DialogContent dividers>
          {!imageTarget ? (
            <Box py={4} textAlign="center">
              <CircularProgress />
            </Box>
          ) : (
            <Stack spacing={2}>
              <Typography variant="subtitle1" fontWeight={700}>
                {imageTarget.name}
              </Typography>
              <Stack direction="row" spacing={2} alignItems="center">
                <Button
                  variant="outlined"
                  component="label"
                  startIcon={<CloudUpload />}
                  disabled={imageUploading}
                >
                  {t("manager.service.images.upload", "Upload image")}
                  <input hidden type="file" accept="image/*" onChange={handleFileUpload} />
                </Button>
                {imageUploading && (
                  <Typography variant="body2">
                    {t("manager.service.images.uploading", "Uploading…")}
                  </Typography>
                )}
              </Stack>

              <Stack direction="row" spacing={2} flexWrap="wrap">
                {(imageTarget.images || []).map((img) => (
                  <Paper key={img.id} sx={{ p: 1, width: 160 }} variant="outlined">
                    <Box
                      sx={{
                        position: "relative",
                        pb: "100%",
                        borderRadius: 1,
                        overflow: "hidden",
                        mb: 1,
                      }}
                    >
                      <Box
                        component="img"
                        src={img.url_public || img.url}
                        alt={img.filename}
                        sx={{
                          position: "absolute",
                          inset: 0,
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    </Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" noWrap flex={1}>
                        {img.filename}
                      </Typography>
                      <IconButton size="small" onClick={() => removeImage(img.id)}>
                        <DeleteOutline fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Paper>
                ))}
                {(imageTarget.images || []).length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    {t("manager.service.images.empty", "No images yet")}
                  </Typography>
                )}
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeImages}>{t("manager.service.images.close", "Close")}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snk.open}
        autoHideDuration={3000}
        message={snk.key ? t(snk.key) : ""}
        onClose={() => setSnk((prev) => ({ ...prev, open: false }))}
      />
      <CategoryManagerDialog
        open={categoryManagerOpen}
        title="Manage Service Categories"
        categories={serviceCategories}
        loading={loading}
        itemLabelSingular="service"
        itemLabelPlural="services"
        onClose={() => setCategoryManagerOpen(false)}
        onRename={renameServiceCategory}
        onRemove={removeServiceCategory}
      />
    </Box>
  );
};

export default ServiceManagement;
