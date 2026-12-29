import React, { useEffect, useMemo, useState } from "react";
import { financeToolbar, documentFilters } from "./components/FinanceDocumentLayout";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import LinkOutlinedIcon from "@mui/icons-material/LinkOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import UnarchiveOutlinedIcon from "@mui/icons-material/UnarchiveOutlined";
import { useTranslation } from "react-i18next";
import { useSnackbar } from "notistack";
import ExpenseQuickAddDialog from "./ExpenseQuickAddDialog";
import FinanceReceiptInboxCreateExpenseDialog from "./FinanceReceiptInboxCreateExpenseDialog";
import FinanceReceiptInboxLinkExpenseDialog from "./FinanceReceiptInboxLinkExpenseDialog";
import ThemedDateField from "../../components/ui/ThemedDateField";
import {
  createExpenseCategory,
  bulkUpdateExpenseReviewStatus,
  deleteExpense,
  generateRecurringExpenseDrafts,
  getFinanceTaxContext,
  listReceiptInbox,
  listExpenseCategories,
  listExpenses,
  listManagerClients,
  updateReceiptInboxItem,
  updateExpense,
  previewRecurringExpenses,
  uploadReceiptInbox,
} from "./financeApi";
import FinanceEmptyState from "./components/FinanceEmptyState";
import FinanceAuditTimeline from "./components/FinanceAuditTimeline";
import FinancePagination from "./components/FinancePagination";

const formatMoney = (value, currency = "USD") =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatDateInput = (value) => {
  try {
    return new Date(value).toISOString().slice(0, 10);
  } catch (_err) {
    return "";
  }
};

export default function ExpensesPage({ createNonce, shortcutState = null, onNavigate }) {
  const { t } = useTranslation();
  const { enqueueSnackbar } = useSnackbar();
  const tExpenses = React.useCallback(
    (key, fallback, options = {}) => t(`manager.finance.expenses.${key}`, { defaultValue: fallback, ...options }),
    [t]
  );
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [clients, setClients] = useState([]);
  const [taxContext, setTaxContext] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [missingReceipt, setMissingReceipt] = useState("");
  const [expenseKind, setExpenseKind] = useState("");
  const [reviewFilter, setReviewFilter] = useState("");
  const [readinessFilter, setReadinessFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [expenseAuditOpen, setExpenseAuditOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: "", slug: "", parent_group: "operations" });
  const [recurringThroughDate, setRecurringThroughDate] = useState(formatDateInput(new Date()));
  const [recurringPreview, setRecurringPreview] = useState(null);
  const [recurringLoading, setRecurringLoading] = useState(false);
  const [recurringGenerating, setRecurringGenerating] = useState(false);
  const [recurringDialogOpen, setRecurringDialogOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [receiptInboxItems, setReceiptInboxItems] = useState([]);
  const [receiptInboxPagination, setReceiptInboxPagination] = useState(null);
  const [receiptInboxStatus, setReceiptInboxStatus] = useState("unlinked");
  const [receiptInboxPage, setReceiptInboxPage] = useState(1);
  const [receiptInboxPerPage, setReceiptInboxPerPage] = useState(10);
  const [receiptInboxCounts, setReceiptInboxCounts] = useState({ unlinked: 0, linked: 0, archived: 0 });
  const [receiptInboxLoading, setReceiptInboxLoading] = useState(false);
  const [receiptInboxActionLoading, setReceiptInboxActionLoading] = useState(false);
  const [linkReceiptTarget, setLinkReceiptTarget] = useState(null);
  const [createExpenseReceiptTarget, setCreateExpenseReceiptTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    setReceiptInboxLoading(true);
    setError("");
    try {
      const effectiveReviewFilter = expenseKind === "generated_drafts" ? (reviewFilter || "draft") : reviewFilter;
      const [
        expenses,
        cats,
        managerClients,
        recurring,
        financeTaxContext,
        receiptList,
        receiptUnlinked,
        receiptLinked,
        receiptArchived,
      ] = await Promise.all([
        listExpenses({
          category_id: categoryId || undefined,
          q: search || undefined,
          missing_receipt: missingReceipt || undefined,
          expense_kind:
            expenseKind === "generated_drafts"
              ? "generated_recurring"
              : expenseKind || undefined,
          review_status: effectiveReviewFilter || undefined,
          readiness: readinessFilter || undefined,
          start_date: dateFrom || undefined,
          end_date: dateTo || undefined,
          page,
          per_page: perPage,
        }),
        listExpenseCategories(),
        listManagerClients(),
        previewRecurringExpenses({ through_date: recurringThroughDate }),
        getFinanceTaxContext(),
        listReceiptInbox({
          status: receiptInboxStatus,
          page: receiptInboxPage,
          per_page: receiptInboxPerPage,
        }),
        listReceiptInbox({ status: "unlinked", page: 1, per_page: 1 }),
        listReceiptInbox({ status: "linked", page: 1, per_page: 1 }),
        listReceiptInbox({ status: "archived", page: 1, per_page: 1 }),
      ]);
      setItems(Array.isArray(expenses?.items) ? expenses.items : Array.isArray(expenses) ? expenses : []);
      setPagination(expenses?.pagination || null);
      setCategories(Array.isArray(cats?.items) ? cats.items : Array.isArray(cats) ? cats : []);
      setClients(managerClients);
      setRecurringPreview(recurring || null);
      setTaxContext(financeTaxContext?.tax_context || null);
      setReceiptInboxItems(Array.isArray(receiptList?.items) ? receiptList.items : []);
      setReceiptInboxPagination(receiptList?.pagination || null);
      setReceiptInboxCounts({
        unlinked: Number(receiptUnlinked?.pagination?.total || 0),
        linked: Number(receiptLinked?.pagination?.total || 0),
        archived: Number(receiptArchived?.pagination?.total || 0),
      });
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || tExpenses("errors.loadFailed", "Unable to load expenses."));
    } finally {
      setLoading(false);
      setReceiptInboxLoading(false);
    }
  };

  useEffect(() => {
    load();
    // Search and date filters stay manual via Enter/Refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, missingReceipt, expenseKind, reviewFilter, readinessFilter, page, perPage, recurringThroughDate, receiptInboxStatus, receiptInboxPage, receiptInboxPerPage]);

  useEffect(() => {
    setSelectedIds([]);
  }, [items]);

  useEffect(() => {
    if (createNonce) {
      setEditing(null);
      setDialogOpen(true);
    }
  }, [createNonce]);

  useEffect(() => {
    if (!shortcutState) return;
    setPage(1);
    setReceiptInboxPage(1);
    setSearch("");
    setDateFrom("");
    setDateTo("");
    setCategoryId("");
    setMissingReceipt("");
    setExpenseKind(shortcutState.expenseKind || "");
    setReviewFilter(shortcutState.reviewStatus || "");
    setReadinessFilter(shortcutState.readiness || "");
    if (shortcutState.receiptInboxStatus) {
      setReceiptInboxStatus(shortcutState.receiptInboxStatus);
    }
  }, [shortcutState]);

  const saveCategory = async () => {
    if (!newCategory.name || !newCategory.slug) {
      enqueueSnackbar(tExpenses("snackbar.categoryNameSlugRequired", "Expense category name and slug are required."), { variant: "error" });
      return;
    }
    try {
      await createExpenseCategory(newCategory);
      enqueueSnackbar(tExpenses("snackbar.categoryCreated", "Expense category created."), { variant: "success" });
      setCategoryDialogOpen(false);
      setNewCategory({ name: "", slug: "", parent_group: "operations" });
      await load();
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || tExpenses("errors.createCategoryFailed", "Unable to create expense category."), { variant: "error" });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteExpense(deleteTarget.id);
      enqueueSnackbar(tExpenses("snackbar.expenseDeleted", "Expense deleted."), { variant: "success" });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      enqueueSnackbar(err?.response?.data?.error || err?.message || tExpenses("errors.deleteFailed", "Unable to delete expense."), { variant: "error" });
    }
  };

  const refreshRecurringPreview = async ({ openDialog = false, throughDate = recurringThroughDate } = {}) => {
    setRecurringLoading(true);
    try {
      const payload = await previewRecurringExpenses({ through_date: throughDate });
      setRecurringPreview(payload || null);
      if (openDialog) setRecurringDialogOpen(true);
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error || err?.message || tExpenses("errors.loadRecurringFailed", "Unable to preview recurring expenses."),
        { variant: "error" }
      );
    } finally {
      setRecurringLoading(false);
    }
  };

  const generateRecurringDrafts = async ({ throughDate = recurringThroughDate, focusGenerated = false } = {}) => {
    setRecurringGenerating(true);
    try {
      const payload = await generateRecurringExpenseDrafts({
        through_date: throughDate,
        dry_run: false,
      });
      enqueueSnackbar(
        tExpenses("snackbar.recurringGenerated", "{{count}} recurring draft expense(s) generated.", {
          count: payload?.generated_count || 0,
        }),
        { variant: "success" }
      );
      setRecurringPreview(payload || null);
      setRecurringDialogOpen(true);
      if (focusGenerated) {
        setExpenseKind("generated_drafts");
        setReviewFilter("draft");
        setReadinessFilter("");
        setPage(1);
      }
      await load();
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error || err?.message || tExpenses("errors.generateRecurringFailed", "Unable to generate recurring expenses."),
        { variant: "error" }
      );
    } finally {
      setRecurringGenerating(false);
    }
  };

  const nextDueRow = Array.isArray(recurringPreview?.next_due) ? recurringPreview.next_due[0] : null;
  const selectableItems = useMemo(
    () => items.filter((item) => !item.is_recurring_template),
    [items]
  );
  const allSelectableIds = useMemo(() => selectableItems.map((item) => item.id), [selectableItems]);
  const allSelected = allSelectableIds.length > 0 && allSelectableIds.every((id) => selectedIds.includes(id));

  const toggleSelected = (expenseId) => {
    setSelectedIds((prev) => (prev.includes(expenseId) ? prev.filter((id) => id !== expenseId) : [...prev, expenseId]));
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) => (allSelected ? prev.filter((id) => !allSelectableIds.includes(id)) : Array.from(new Set([...prev, ...allSelectableIds]))));
  };

  const applyReviewStatus = async (expenseId, reviewStatus) => {
    try {
      await updateExpense(expenseId, { review_status: reviewStatus });
      enqueueSnackbar(
        tExpenses("snackbar.reviewStatusUpdated", "Expense review status updated."),
        { variant: "success" }
      );
      await load();
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error || err?.message || tExpenses("errors.reviewStatusFailed", "Unable to update expense review status."),
        { variant: "error" }
      );
    }
  };

  const applyBulkReviewStatus = async (reviewStatus) => {
    if (!selectedIds.length) return;
    try {
      const payload = await bulkUpdateExpenseReviewStatus({
        expense_ids: selectedIds,
        review_status: reviewStatus,
      });
      enqueueSnackbar(
        tExpenses("snackbar.bulkReviewStatusUpdated", "{{count}} expense(s) updated.", {
          count: payload?.updated_count || 0,
        }),
        { variant: "success" }
      );
      setSelectedIds([]);
      await load();
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error || err?.message || tExpenses("errors.bulkReviewStatusFailed", "Unable to update selected expenses."),
        { variant: "error" }
      );
    }
  };

  const previewTemplateDue = async (item) => {
    const throughDate = item?.recurring_next_due_date || recurringThroughDate;
    if (item?.recurring_next_due_date) setRecurringThroughDate(item.recurring_next_due_date);
    await refreshRecurringPreview({ openDialog: true, throughDate });
  };

  const generateTemplateDue = async (item) => {
    const throughDate = item?.recurring_next_due_date || recurringThroughDate;
    if (item?.recurring_next_due_date) {
      setRecurringThroughDate(item.recurring_next_due_date);
    }
    await generateRecurringDrafts({ throughDate, focusGenerated: true });
  };

  const viewGeneratedDrafts = () => {
    setExpenseKind("generated_drafts");
    setReviewFilter("draft");
    setReadinessFilter("");
    setMissingReceipt("");
    setPage(1);
  };

  const uploadReceiptFiles = async (files, note = "") => {
    if (!files?.length) return;
    setReceiptInboxActionLoading(true);
    try {
      for (const file of files) {
        await uploadReceiptInbox(file, note);
      }
      enqueueSnackbar(
        tExpenses("receiptInbox.snackbar.uploaded", "{{count}} receipt(s) uploaded to the inbox.", { count: files.length }),
        { variant: "success" }
      );
      setReceiptInboxStatus("unlinked");
      setReceiptInboxPage(1);
      await load();
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.message || err?.response?.data?.error || err?.message || tExpenses("receiptInbox.errors.uploadFailed", "Unable to upload receipt to the inbox."),
        { variant: "error" }
      );
    } finally {
      setReceiptInboxActionLoading(false);
    }
  };

  const handleReceiptInboxFileInput = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    await uploadReceiptFiles(files);
  };

  const patchReceiptInboxStatus = async (receipt, nextStatus) => {
    setReceiptInboxActionLoading(true);
    try {
      await updateReceiptInboxItem(receipt.id, { status: nextStatus });
      enqueueSnackbar(tExpenses("receiptInbox.snackbar.statusUpdated", "Receipt inbox item updated."), { variant: "success" });
      await load();
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error || err?.message || tExpenses("receiptInbox.errors.statusUpdateFailed", "Unable to update receipt inbox item."),
        { variant: "error" }
      );
    } finally {
      setReceiptInboxActionLoading(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Stack spacing={1.5}>
        <Box sx={documentFilters}>
          <TextField
            size="small"
            label={tExpenses("toolbar.searchExpenses", "Search expenses")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") load();
            }}
          />
          <FormControl size="small">
            <InputLabel>{tExpenses("toolbar.expenseCategory", "Expense Category")}</InputLabel>
            <Select label={tExpenses("toolbar.expenseCategory", "Expense Category")} value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
              <MenuItem value="">{tExpenses("toolbar.allExpenseCategories", "All expense categories")}</MenuItem>
              {categories.map((category) => (
                <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel>{tExpenses("toolbar.receiptStatus", "Receipt status")}</InputLabel>
            <Select label={tExpenses("toolbar.receiptStatus", "Receipt status")} value={missingReceipt} onChange={(e) => { setMissingReceipt(e.target.value); setPage(1); }}>
              <MenuItem value="">{tExpenses("toolbar.allExpenses", "All expenses")}</MenuItem>
              <MenuItem value="true">{tExpenses("toolbar.missingReceipts", "Missing receipts")}</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel>{tExpenses("toolbar.sourceType", "Source / type")}</InputLabel>
            <Select
              label={tExpenses("toolbar.sourceType", "Source / type")}
              value={expenseKind}
              onChange={(e) => {
                const value = e.target.value;
                setExpenseKind(value);
                if (value === "generated_drafts" && !reviewFilter) {
                  setReviewFilter("draft");
                }
                setPage(1);
              }}
            >
              <MenuItem value="">{tExpenses("toolbar.sourceTypeOptions.all", "All expenses")}</MenuItem>
              <MenuItem value="actual">{tExpenses("toolbar.sourceTypeOptions.actual", "Actual expenses")}</MenuItem>
              <MenuItem value="templates">{tExpenses("toolbar.sourceTypeOptions.templates", "Recurring templates")}</MenuItem>
              <MenuItem value="generated_drafts">{tExpenses("toolbar.sourceTypeOptions.generatedDrafts", "Generated recurring drafts")}</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel>{tExpenses("toolbar.reviewFilter", "Review state")}</InputLabel>
            <Select
              label={tExpenses("toolbar.reviewFilter", "Review state")}
              value={reviewFilter}
              onChange={(e) => { setReviewFilter(e.target.value); setPage(1); }}
            >
              <MenuItem value="">{tExpenses("toolbar.reviewFilterOptions.all", "All review states")}</MenuItem>
              <MenuItem value="draft">{tExpenses("toolbar.reviewFilterOptions.draft", "Draft / needs review")}</MenuItem>
              <MenuItem value="reviewed">{tExpenses("toolbar.reviewFilterOptions.reviewed", "Reviewed / ready for accountant")}</MenuItem>
              <MenuItem value="excluded">{tExpenses("toolbar.reviewFilterOptions.excluded", "Excluded")}</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel>{tExpenses("toolbar.readinessFilter", "Readiness")}</InputLabel>
            <Select
              label={tExpenses("toolbar.readinessFilter", "Readiness")}
              value={readinessFilter}
              onChange={(e) => { setReadinessFilter(e.target.value); setPage(1); }}
            >
              <MenuItem value="">{tExpenses("toolbar.readinessFilterOptions.all", "All readiness states")}</MenuItem>
              <MenuItem value="needs_receipt">{tExpenses("toolbar.readinessFilterOptions.needsReceipt", "Needs receipt")}</MenuItem>
              <MenuItem value="needs_category">{tExpenses("toolbar.readinessFilterOptions.needsCategory", "Needs category")}</MenuItem>
              <MenuItem value="ready_for_accountant">{tExpenses("toolbar.readinessFilterOptions.readyForAccountant", "Ready for accountant")}</MenuItem>
            </Select>
          </FormControl>
        </Box>
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={1.5} justifyContent="space-between">
          <Box sx={financeToolbar}>
            <ThemedDateField size="small" label={tExpenses("toolbar.from", "From")} value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
            <ThemedDateField size="small" label={tExpenses("toolbar.to", "To")} value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
            <Button variant="outlined" onClick={load}>{tExpenses("toolbar.refresh", "Refresh")}</Button>
            </Box>
          <Box sx={financeToolbar}>
            <Button variant="outlined" onClick={() => setExpenseAuditOpen(true)}>{tExpenses("toolbar.activityLog", "Activity log")}</Button>
            <Button variant="outlined" onClick={() => setCategoryDialogOpen(true)}>{tExpenses("toolbar.addExpenseCategory", "Add Expense Category")}</Button>
            <Button variant="contained" onClick={() => { setEditing(null); setDialogOpen(true); }}>{tExpenses("toolbar.addExpense", "Add Expense")}</Button>
          </Box>
        </Stack>
      </Stack>

      <Alert severity="info">{tExpenses("receiptInfo", "Upload receipts directly to each expense and keep links or notes only as a fallback.")}</Alert>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ xs: "stretch", md: "center" }}>
            <Stack spacing={0.5}>
              <Typography variant="subtitle1" fontWeight={700}>
                {tExpenses("receiptInbox.title", "Receipt inbox")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {tExpenses(
                  "receiptInbox.description",
                  "Capture receipts now, then link them to an expense or create a draft expense later. Unlinked receipts show up as a month-end attention item."
                )}
              </Typography>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <Button
                component="label"
                variant="outlined"
                startIcon={<UploadFileOutlinedIcon />}
                disabled={receiptInboxActionLoading}
              >
                {tExpenses("receiptInbox.upload", "Upload receipt")}
                <input hidden type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.heif" multiple onChange={handleReceiptInboxFileInput} />
              </Button>
              <Button
                component="label"
                variant="contained"
                startIcon={<PhotoCameraOutlinedIcon />}
                disabled={receiptInboxActionLoading}
              >
                {tExpenses("receiptInbox.takePhoto", "Take receipt photo")}
                <input hidden type="file" accept="image/*" capture="environment" multiple onChange={handleReceiptInboxFileInput} />
              </Button>
            </Stack>
          </Stack>
          <Alert severity="info">
            {tExpenses(
              "receiptInbox.mobileHelper",
              "On mobile, use Take receipt photo for a fast camera-first capture. Receipt Inbox keeps the file safe until you are ready to link or create an expense."
            )}
          </Alert>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1} alignItems={{ xs: "stretch", md: "center" }}>
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>{tExpenses("receiptInbox.statusFilter", "Inbox status")}</InputLabel>
              <Select
                label={tExpenses("receiptInbox.statusFilter", "Inbox status")}
                value={receiptInboxStatus}
                onChange={(e) => {
                  setReceiptInboxStatus(e.target.value);
                  setReceiptInboxPage(1);
                }}
              >
                <MenuItem value="unlinked">{tExpenses("receiptInbox.statusOptions.unlinked", "Unlinked receipts")}</MenuItem>
                <MenuItem value="linked">{tExpenses("receiptInbox.statusOptions.linked", "Linked receipts")}</MenuItem>
                <MenuItem value="archived">{tExpenses("receiptInbox.statusOptions.archived", "Archived receipts")}</MenuItem>
              </Select>
            </FormControl>
            <Chip variant="outlined" color={receiptInboxCounts.unlinked > 0 ? "warning" : "default"} label={tExpenses("receiptInbox.counts.unlinked", "{{count}} unlinked", { count: receiptInboxCounts.unlinked })} />
            <Chip variant="outlined" label={tExpenses("receiptInbox.counts.linked", "{{count}} linked", { count: receiptInboxCounts.linked })} />
            <Chip variant="outlined" label={tExpenses("receiptInbox.counts.archived", "{{count}} archived", { count: receiptInboxCounts.archived })} />
          </Stack>
          {receiptInboxLoading ? (
            <Stack alignItems="center" sx={{ py: 4 }}><CircularProgress size={28} /></Stack>
          ) : receiptInboxItems.length === 0 ? (
            <Box sx={{ py: 1 }}>
              <Typography variant="body2" color="text.secondary">
                {tExpenses("receiptInbox.empty", "No receipt inbox items match this filter yet.")}
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.25}>
              {receiptInboxItems.map((receipt) => (
                <Paper key={receipt.id} variant="outlined" sx={{ p: 1.5, borderRadius: 1.25 }}>
                  <Stack spacing={1.25}>
                    <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} justifyContent="space-between" alignItems={{ xs: "stretch", md: "flex-start" }}>
                      <Stack spacing={0.5}>
                        <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap flexWrap="wrap">
                          <Typography fontWeight={700}>{receipt.file_name || tExpenses("receiptInbox.receiptFallback", "Receipt")}</Typography>
                          <Chip
                            size="small"
                            color={receipt.status === "unlinked" ? "warning" : receipt.status === "linked" ? "success" : "default"}
                            variant="outlined"
                            label={
                              receipt.status === "linked"
                                ? tExpenses("receiptInbox.status.linked", "Linked")
                                : receipt.status === "archived"
                                  ? tExpenses("receiptInbox.status.archived", "Archived")
                                  : tExpenses("receiptInbox.status.unlinked", "Unlinked")
                            }
                          />
                        </Stack>
                        <Typography variant="body2" color="text.secondary">
                          {[
                            receipt.content_type,
                            receipt.size ? tExpenses("receiptInbox.size", "{{size}} bytes", { size: receipt.size }) : null,
                            receipt.created_at,
                          ].filter(Boolean).join(" • ")}
                        </Typography>
                        {receipt.note ? (
                          <Typography variant="body2" color="text.secondary">{receipt.note}</Typography>
                        ) : null}
                        {receipt.linked_expense ? (
                          <Typography variant="body2" color="text.secondary">
                            {tExpenses(
                              "receiptInbox.linkedExpenseSummary",
                              "Linked to {{title}} on {{date}} • {{vendor}}",
                              {
                                title: receipt.linked_expense.title || tExpenses("receiptInbox.expenseFallback", "Expense"),
                                date: receipt.linked_expense.expense_date || "—",
                                vendor: receipt.linked_expense.vendor_name || "—",
                              }
                            )}
                          </Typography>
                        ) : (
                          <Typography variant="body2" color="warning.main">
                            {tExpenses("receiptInbox.unlinkedWarning", "This receipt is not linked to an expense yet and will show up at month-end.")}
                          </Typography>
                        )}
                      </Stack>
                      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
                        {receipt.url ? (
                          <Button
                            size="small"
                            variant="outlined"
                            href={receipt.url}
                            target="_blank"
                            rel="noreferrer"
                            startIcon={<OpenInNewOutlinedIcon />}
                          >
                            {tExpenses("receiptInbox.open", "Open")}
                          </Button>
                        ) : null}
                        {!receipt.linked_expense_id ? (
                          <>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<LinkOutlinedIcon />}
                              onClick={() => setLinkReceiptTarget(receipt)}
                            >
                              {tExpenses("receiptInbox.linkToExpense", "Link to expense")}
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              startIcon={<ReceiptLongOutlinedIcon />}
                              onClick={() => setCreateExpenseReceiptTarget(receipt)}
                            >
                              {tExpenses("receiptInbox.createExpense", "Create expense")}
                            </Button>
                          </>
                        ) : null}
                        {receipt.status !== "archived" ? (
                          <Button
                            size="small"
                            color="warning"
                            variant="outlined"
                            startIcon={<ArchiveOutlinedIcon />}
                            onClick={() => patchReceiptInboxStatus(receipt, "archived")}
                          >
                            {tExpenses("receiptInbox.archive", "Archive")}
                          </Button>
                        ) : (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<UnarchiveOutlinedIcon />}
                            onClick={() => patchReceiptInboxStatus(receipt, receipt.linked_expense_id ? "linked" : "unlinked")}
                          >
                            {tExpenses("receiptInbox.restore", "Restore")}
                          </Button>
                        )}
                      </Stack>
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
          <FinancePagination
            pagination={receiptInboxPagination}
            page={receiptInboxPage}
            perPage={receiptInboxPerPage}
            onPageChange={setReceiptInboxPage}
            onPerPageChange={(next) => {
              setReceiptInboxPerPage(next);
              setReceiptInboxPage(1);
            }}
          />
        </Stack>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ xs: "stretch", md: "center" }}>
            <Stack spacing={0.5}>
              <Typography variant="subtitle1" fontWeight={700}>
                {tExpenses("recurringPanel.title", "Recurring expense templates")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {tExpenses(
                  "recurringPanel.description",
                  "Preview due recurring expenses, then generate draft rows for review when you are ready."
                )}
              </Typography>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ xs: "stretch", sm: "center" }}>
              <ThemedDateField
                size="small"
                label={tExpenses("recurringPanel.throughDate", "Through date")}
                value={recurringThroughDate}
                onChange={(e) => setRecurringThroughDate(e.target.value)}
              />
              <Button variant="outlined" onClick={() => refreshRecurringPreview({ openDialog: true })} disabled={recurringLoading}>
                {recurringLoading ? tExpenses("recurringPanel.previewing", "Previewing...") : tExpenses("recurringPanel.preview", "Preview due")}
              </Button>
              <Button variant="contained" onClick={() => generateRecurringDrafts({ focusGenerated: true })} disabled={recurringGenerating}>
                {recurringGenerating ? tExpenses("recurringPanel.generating", "Generating...") : tExpenses("recurringPanel.generate", "Generate due drafts")}
              </Button>
            </Stack>
          </Stack>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
            <Chip
              color="default"
              variant="outlined"
              label={tExpenses("recurringPanel.templateCount", "{{count}} template(s)", {
                count: recurringPreview?.total_template_count || 0,
              })}
            />
            <Chip
              color={(recurringPreview?.due_draft_count || 0) > 0 ? "warning" : "default"}
              variant="outlined"
              label={tExpenses("recurringPanel.dueDraftCount", "{{count}} draft expense(s) due", {
                count: recurringPreview?.due_draft_count || 0,
              })}
            />
            <Chip
              color={(recurringPreview?.generated_count || 0) > 0 ? "primary" : "default"}
              variant="outlined"
              label={tExpenses("recurringPanel.generatedDraftCount", "{{count}} generated draft expense(s)", {
                count: recurringPreview?.generated_count || 0,
              })}
            />
            {nextDueRow?.next_due_date ? (
              <Chip
                color="info"
                variant="outlined"
                label={tExpenses("recurringPanel.nextDue", "Next due: {{title}} on {{date}}", {
                  title: nextDueRow.template_title || tExpenses("recurringPanel.templateFallback", "Template"),
                  date: nextDueRow.next_due_date,
                })}
              />
            ) : null}
            <Button size="small" variant="text" onClick={viewGeneratedDrafts}>
              {tExpenses("recurringPanel.viewGeneratedDrafts", "View draft recurring expenses")}
            </Button>
          </Stack>
        </Stack>
      </Paper>
      {error ? <Alert severity="error">{error}</Alert> : null}

      {selectedIds.length ? (
        <Alert
          severity="info"
          action={
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <Button size="small" variant="outlined" onClick={() => applyBulkReviewStatus("reviewed")}>
                {tExpenses("bulkActions.markReviewed", "Mark reviewed")}
              </Button>
              <Button size="small" variant="outlined" onClick={() => applyBulkReviewStatus("draft")}>
                {tExpenses("bulkActions.markDraft", "Mark draft")}
              </Button>
              <Button size="small" color="warning" variant="outlined" onClick={() => applyBulkReviewStatus("excluded")}>
                {tExpenses("bulkActions.exclude", "Exclude")}
              </Button>
            </Stack>
          }
        >
          {tExpenses("bulkActions.selectedCount", "{{count}} expense(s) selected", { count: selectedIds.length })}
        </Alert>
      ) : null}

      {loading ? (
        <Stack alignItems="center" sx={{ py: 8 }}><CircularProgress /></Stack>
      ) : items.length === 0 ? (
        <FinanceEmptyState
          title={tExpenses("empty.title", "No expenses yet")}
          description={tExpenses("empty.description", "Add business expenses here so your daily money-out tracking stays in one place.")}
          actionLabel={tExpenses("empty.action", "Add expense")}
          onAction={() => { setEditing(null); setDialogOpen(true); }}
        />
      ) : (
        <Paper variant="outlined" sx={{ overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={allSelected}
                    indeterminate={selectedIds.length > 0 && !allSelected}
                    onChange={toggleSelectAll}
                    inputProps={{ "aria-label": tExpenses("table.selectAll", "Select all expenses") }}
                  />
                </TableCell>
                <TableCell>{tExpenses("table.headers.date", "Date")}</TableCell>
                <TableCell>{tExpenses("table.headers.title", "Title")}</TableCell>
                <TableCell>{tExpenses("table.headers.vendor", "Vendor")}</TableCell>
                <TableCell>{tExpenses("table.headers.expenseCategory", "Expense Category")}</TableCell>
                <TableCell>{tExpenses("table.headers.amount", "Amount")}</TableCell>
                <TableCell>{tExpenses("table.headers.tax", "Tax")}</TableCell>
                <TableCell>{tExpenses("table.headers.total", "Total")}</TableCell>
                <TableCell>{tExpenses("table.headers.receipts", "Receipts")}</TableCell>
                <TableCell>{tExpenses("table.headers.client", "Client")}</TableCell>
                <TableCell align="right">{tExpenses("table.headers.actions", "Actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => {
                const receiptCount = Array.isArray(item.receipt_files) ? item.receipt_files.length : 0;
                const total = Number(item.amount || 0) + Number(item.tax_amount || 0);
                const isTemplate = Boolean(item.is_recurring_template);
                const reviewStatus = item.review_status || "reviewed";
                const readiness = item.readiness || "";
                const isDueTemplate = Boolean(isTemplate && item.recurring_next_due_date && item.recurring_next_due_date <= recurringThroughDate);
                return (
                  <TableRow key={item.id} hover>
                    <TableCell padding="checkbox">
                      <Checkbox
                        disabled={isTemplate}
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelected(item.id)}
                        inputProps={{ "aria-label": tExpenses("table.selectRow", "Select expense") }}
                      />
                    </TableCell>
                    <TableCell>{item.expense_date || "-"}</TableCell>
                    <TableCell>
                      <Typography fontWeight={700}>{item.title}</Typography>
                      <Stack direction="row" spacing={0.75} sx={{ mt: 0.75, flexWrap: "wrap" }}>
                        {isTemplate ? (
                          <Chip size="small" variant="outlined" label={tExpenses("table.template", "Template")} />
                        ) : null}
                        {reviewStatus === "draft" ? (
                          <Chip size="small" color="warning" variant="outlined" label={tExpenses("table.draft", "Draft")} />
                        ) : null}
                        {reviewStatus === "excluded" ? (
                          <Chip size="small" color="default" variant="outlined" label={tExpenses("table.excluded", "Excluded")} />
                        ) : null}
                        {item.source_recurring_expense_id ? (
                          <Chip size="small" color="info" variant="outlined" label={tExpenses("table.generatedRecurring", "Generated recurring")} />
                        ) : null}
                        {readiness === "needs_receipt" ? (
                          <Chip size="small" color="error" variant="outlined" label={tExpenses("table.needsReceipt", "Needs receipt")} />
                        ) : null}
                        {readiness === "needs_category" ? (
                          <Chip size="small" color="warning" variant="outlined" label={tExpenses("table.needsCategory", "Needs category")} />
                        ) : null}
                        {readiness === "ready_for_accountant" ? (
                          <Chip size="small" color="success" variant="outlined" label={tExpenses("table.readyForAccountant", "Ready for accountant")} />
                        ) : null}
                      </Stack>
                      {item.source_recurring_expense?.title ? (
                        <Typography variant="body2" color="text.secondary">
                          {tExpenses("table.generatedFrom", "From template: {{title}}", { title: item.source_recurring_expense.title })}
                        </Typography>
                      ) : null}
                      {item.note ? <Typography variant="body2" color="text.secondary">{item.note}</Typography> : null}
                    </TableCell>
                    <TableCell>{item.vendor_name || "-"}</TableCell>
                    <TableCell>
                      <Typography variant="body2">{item.category_name || tExpenses("table.uncategorized", "Uncategorized")}</Typography>
                      <Typography variant="body2" color="text.secondary">{item.category_parent_group || ""}</Typography>
                    </TableCell>
                    <TableCell>{formatMoney(item.amount, item.currency)}</TableCell>
                    <TableCell>{formatMoney(item.tax_amount, item.currency)}</TableCell>
                    <TableCell>{formatMoney(total, item.currency)}</TableCell>
                    <TableCell>{receiptCount ? tExpenses("table.savedReceiptCount", "{{count}} saved", { count: receiptCount }) : tExpenses("table.missingReceipt", "Missing receipt")}</TableCell>
                    <TableCell>
                      <Typography variant="body2">{item.client_name || "-"}</Typography>
                      <Typography variant="body2" color="text.secondary">{item.client_email || ""}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction={{ xs: "column", lg: "row" }} spacing={1} justifyContent="flex-end">
                        <Button size="small" onClick={() => { setEditing(item); setDialogOpen(true); }}>
                          {isTemplate ? tExpenses("table.editTemplate", "Edit template") : tExpenses("table.edit", "Edit")}
                        </Button>
                        {isTemplate ? (
                          <>
                            <Button size="small" variant="outlined" onClick={() => previewTemplateDue(item)}>
                              {tExpenses("table.previewDue", "Preview due")}
                            </Button>
                            {isDueTemplate ? (
                              <Button size="small" variant="outlined" onClick={() => generateTemplateDue(item)}>
                                {tExpenses("table.generateDrafts", "Generate due drafts")}
                              </Button>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {reviewStatus === "draft" ? (
                              <Button size="small" variant="outlined" onClick={() => applyReviewStatus(item.id, "reviewed")}>
                                {tExpenses("table.markReviewed", "Mark reviewed")}
                              </Button>
                            ) : null}
                            {reviewStatus === "reviewed" ? (
                              <Button size="small" variant="outlined" onClick={() => applyReviewStatus(item.id, "draft")}>
                                {tExpenses("table.markDraft", "Mark draft")}
                              </Button>
                            ) : null}
                            {reviewStatus === "excluded" ? (
                              <>
                                <Button size="small" variant="outlined" onClick={() => applyReviewStatus(item.id, "draft")}>
                                  {tExpenses("table.restoreDraft", "Restore draft")}
                                </Button>
                                <Button size="small" variant="outlined" onClick={() => applyReviewStatus(item.id, "reviewed")}>
                                  {tExpenses("table.restoreReviewed", "Restore reviewed")}
                                </Button>
                              </>
                            ) : null}
                            {reviewStatus !== "excluded" ? (
                              <Button size="small" color="warning" variant="outlined" onClick={() => applyReviewStatus(item.id, "excluded")}>
                                {tExpenses("table.exclude", "Exclude")}
                              </Button>
                            ) : null}
                          </>
                        )}
                        <Button size="small" color="error" onClick={() => setDeleteTarget(item)}>{tExpenses("table.delete", "Delete")}</Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Paper>
      )}

      <FinancePagination
        pagination={pagination}
        page={page}
        perPage={perPage}
        onPageChange={setPage}
        onPerPageChange={(next) => {
          setPerPage(next);
          setPage(1);
        }}
      />

      <ExpenseQuickAddDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={async () => {
          enqueueSnackbar(editing ? tExpenses("snackbar.expenseUpdated", "Expense updated.") : tExpenses("snackbar.expenseAdded", "Expense added."), { variant: "success" });
          await load();
        }}
        onNavigate={onNavigate}
        expense={editing}
        categories={categories.filter((category) => category.is_active !== false)}
        clients={clients}
        taxContext={taxContext}
      />

      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>{tExpenses("deleteDialog.title", "Delete expense")}</DialogTitle>
        <DialogContent dividers>
          <Typography>{tExpenses("deleteDialog.description", "Delete this expense record? This action cannot be undone.")}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>{tExpenses("common.cancel", "Cancel")}</Button>
          <Button color="error" variant="contained" onClick={confirmDelete}>{tExpenses("common.delete", "Delete")}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={categoryDialogOpen} onClose={() => setCategoryDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{tExpenses("categoryDialog.title", "Add Expense Category")}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <Tooltip title={tExpenses("categoryDialog.tooltip", "Used for expense reports and accountant exports.")}>
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ width: "fit-content" }}>
                <Typography variant="caption" color="text.secondary">{tExpenses("categoryDialog.categories", "Expense categories")}</Typography>
                <InfoOutlinedIcon sx={{ fontSize: 16, color: "text.secondary" }} />
              </Stack>
            </Tooltip>
            <Grid container spacing={2}>
              <Grid item xs={12}><TextField fullWidth label={tExpenses("categoryDialog.name", "Expense category name")} value={newCategory.name} onChange={(e) => setNewCategory((prev) => ({ ...prev, name: e.target.value }))} /></Grid>
              <Grid item xs={12}><TextField fullWidth label={tExpenses("categoryDialog.slug", "Slug")} value={newCategory.slug} onChange={(e) => setNewCategory((prev) => ({ ...prev, slug: e.target.value }))} helperText={tExpenses("categoryDialog.slugHelp", "Use lowercase words with dashes.")} /></Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>{tExpenses("categoryDialog.expenseGroup", "Expense group")}</InputLabel>
                <Select label={tExpenses("categoryDialog.expenseGroup", "Expense group")} value={newCategory.parent_group} onChange={(e) => setNewCategory((prev) => ({ ...prev, parent_group: e.target.value }))}>
                  <MenuItem value="utilities_telecom">{tExpenses("groups.utilitiesTelecom", "Utilities & Telecom")}</MenuItem>
                  <MenuItem value="travel_meals">{tExpenses("groups.travelMeals", "Travel & Meals")}</MenuItem>
                  <MenuItem value="office_admin">{tExpenses("groups.officeAdmin", "Office & Admin")}</MenuItem>
                  <MenuItem value="operations">{tExpenses("groups.operations", "Operations")}</MenuItem>
                  <MenuItem value="marketing">{tExpenses("groups.marketing", "Marketing")}</MenuItem>
                  <MenuItem value="facilities">{tExpenses("groups.facilities", "Facilities")}</MenuItem>
                  <MenuItem value="professional_services">{tExpenses("groups.professionalServices", "Professional Services")}</MenuItem>
                  <MenuItem value="misc">{tExpenses("groups.misc", "Misc")}</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCategoryDialogOpen(false)}>{tExpenses("common.cancel", "Cancel")}</Button>
          <Button variant="contained" onClick={saveCategory}>{tExpenses("categoryDialog.create", "Create expense category")}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={recurringDialogOpen} onClose={() => setRecurringDialogOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>{tExpenses("recurringDialog.title", "Recurring expense preview")}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Alert severity="info">
              {tExpenses(
                "recurringDialog.helper",
                "Generated recurring expenses are created as drafts and stay out of actual totals until you review them."
              )}
            </Alert>
            <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
              <Chip label={tExpenses("recurringDialog.templatesChecked", "{{count}} template(s) checked", { count: recurringPreview?.templates_checked || 0 })} variant="outlined" />
              <Chip label={tExpenses("recurringDialog.generatedCount", "{{count}} row(s) ready or generated", { count: recurringPreview?.generated_count || 0 })} variant="outlined" color="primary" />
              <Chip label={tExpenses("recurringDialog.skippedCount", "{{count}} skipped", { count: recurringPreview?.skipped?.length || 0 })} variant="outlined" />
            </Stack>

            {Array.isArray(recurringPreview?.generated) && recurringPreview.generated.length ? (
              <Paper variant="outlined" sx={{ overflowX: "auto" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>{tExpenses("recurringDialog.headers.template", "Template")}</TableCell>
                      <TableCell>{tExpenses("recurringDialog.headers.period", "Period")}</TableCell>
                      <TableCell>{tExpenses("recurringDialog.headers.dueDate", "Due date")}</TableCell>
                      <TableCell>{tExpenses("recurringDialog.headers.amount", "Amount")}</TableCell>
                      <TableCell>{tExpenses("recurringDialog.headers.mode", "Mode")}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recurringPreview.generated.map((row, index) => (
                      <TableRow key={`${row.id || row.template_id || "generated"}-${row.recurring_period_key || row.period_key || index}`}>
                        <TableCell>{row.source_recurring_expense?.title || row.template_title || row.title || "-"}</TableCell>
                        <TableCell>{row.recurring_period_key || row.period_key || "-"}</TableCell>
                        <TableCell>{row.expense_date || row.due_date || "-"}</TableCell>
                        <TableCell>{formatMoney((Number(row.amount || 0) + Number(row.tax_amount || 0)), row.currency)}</TableCell>
                        <TableCell>{row.review_status || row.auto_create_mode || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Paper>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {tExpenses("recurringDialog.noGenerated", "No recurring draft expenses are ready for this date range.")}
              </Typography>
            )}

            {Array.isArray(recurringPreview?.skipped) && recurringPreview.skipped.length ? (
              <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Typography variant="subtitle2" gutterBottom>
                  {tExpenses("recurringDialog.skippedTitle", "Skipped templates")}
                </Typography>
                <Stack spacing={0.75}>
                  {recurringPreview.skipped.map((row, index) => (
                    <Typography key={`${row.template_id || "skipped"}-${row.period_key || index}`} variant="body2" color="text.secondary">
                      {(row.template_title || row.title || tExpenses("recurringDialog.templateFallback", "Template"))}: {row.reason || "-"}
                    </Typography>
                  ))}
                </Stack>
              </Paper>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRecurringDialogOpen(false)}>{tExpenses("common.cancel", "Cancel")}</Button>
        </DialogActions>
      </Dialog>

      <FinanceReceiptInboxLinkExpenseDialog
        open={Boolean(linkReceiptTarget)}
        receipt={linkReceiptTarget}
        onClose={() => setLinkReceiptTarget(null)}
        onSaved={async () => {
          setLinkReceiptTarget(null);
          enqueueSnackbar(tExpenses("receiptInbox.snackbar.linked", "Receipt linked to expense."), { variant: "success" });
          await load();
        }}
      />
      <FinanceAuditTimeline
        open={expenseAuditOpen}
        onClose={() => setExpenseAuditOpen(false)}
        entityType="expense"
        title={tExpenses("audit.title", "Expense activity")}
        emptyText={tExpenses("audit.empty", "No expense audit records yet.")}
      />

      <FinanceReceiptInboxCreateExpenseDialog
        open={Boolean(createExpenseReceiptTarget)}
        receipt={createExpenseReceiptTarget}
        categories={categories.filter((category) => category.is_active !== false)}
        taxContext={taxContext}
        onClose={() => setCreateExpenseReceiptTarget(null)}
        onSaved={async () => {
          setCreateExpenseReceiptTarget(null);
          await load();
        }}
      />
    </Stack>
  );
}
