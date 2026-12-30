import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import FinanceInvoiceDetailDialog from "../FinanceInvoiceDetailDialog";

jest.setTimeout(15000);

const mockEnqueueSnackbar = jest.fn();
const mockGetFinanceInvoice = jest.fn();
const mockUpdateFinanceInvoice = jest.fn();
const mockSendFinanceInvoiceEmail = jest.fn();
const mockPreviewFinanceTransaction = jest.fn();
const mockListManagerClient360Documents = jest.fn();
const mockListManagerClient360EmailTemplates = jest.fn();
const mockGetFinanceDocumentSettings = jest.fn();
const mockListBillingRecipients = jest.fn();
const mockGetFinanceInvoiceDeliveryCapabilities = jest.fn();

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

jest.mock("../../../utils/api", () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock("react-router-dom", () => ({ Link: "a" }), { virtual: true });
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key, options) => options?.defaultValue || _key,
  }),
}));

jest.mock("notistack", () => ({
  useSnackbar: () => ({ enqueueSnackbar: mockEnqueueSnackbar }),
}));

jest.mock("../financeApi", () => ({
  createBillingRecipient: jest.fn(),
  createSimilarFinanceInvoice: jest.fn(),
  createFinanceInvoicePaymentLink: jest.fn(),
  createManagerClient360EmailTemplate: jest.fn(),
  deleteManagerClient360Document: jest.fn(),
  deleteManagerClient360EmailTemplate: jest.fn(),
  downloadFinanceInvoicePdf: jest.fn(),
  getFinanceDocumentSettings: (...args) => mockGetFinanceDocumentSettings(...args),
  getFinanceInvoiceDeliveryCapabilities: (...args) => mockGetFinanceInvoiceDeliveryCapabilities(...args),
  getFinanceInvoice: (...args) => mockGetFinanceInvoice(...args),
  getFinanceInvoicePrintHtml: jest.fn(),
  listManagerClient360EmailTemplates: (...args) => mockListManagerClient360EmailTemplates(...args),
  listManagerClient360Documents: (...args) => mockListManagerClient360Documents(...args),
  listBillingRecipients: (...args) => mockListBillingRecipients(...args),
  previewFinanceTransaction: (...args) => mockPreviewFinanceTransaction(...args),
  sendFinanceInvoiceEmail: (...args) => mockSendFinanceInvoiceEmail(...args),
  setManagerClient360EmailTemplateDefault: jest.fn(),
  setFinanceClientDefaultBillingRecipient: jest.fn(),
  updateFinanceDocumentSettings: jest.fn(),
  updateFinanceInvoice: (...args) => mockUpdateFinanceInvoice(...args),
  updateManagerClient360EmailTemplate: jest.fn(),
  uploadManagerClient360DocumentFromDevice: jest.fn(),
}));

jest.mock("../components/FinanceStatusChip", () => () => <div />);
jest.mock("../components/FinanceAuditTimeline", () => () => <div />);
jest.mock("../components/FinanceEmailTemplatePicker", () => () => <div />);
jest.mock("../components/FinanceEmailTemplateManagerDialog", () => () => null);
jest.mock("../FinanceInvoiceOfflinePaymentDialog", () => () => null);
jest.mock("../FinanceInvoiceRefundDialog", () => () => null);
jest.mock("../components/ClientDocumentAttachmentPanel", () => () => <div />);

const buildInvoice = () => ({
  id: 43,
  invoice_number: "INV-000014",
  status: "pending",
  payment_status: "pending",
  currency: "CAD",
  issue_date: "2026-07-16",
  due_date: "2026-07-18",
  total: 2,
  billing_recipient: { email: "vaje33.3@gmail.com" },
  billing_address_json: { email: "vaje33.3@gmail.com" },
  client: { id: 49, email: "vaje33.3@gmail.com", display_name: "UCsam" },
  custom_fields_json: {},
  company_name: "schedulaa",
  finance_document_settings: {},
  payment_summary: {
    remaining_balance: 2,
    online_payment_present: false,
    total_recorded_paid_amount: 0,
    online_paid_amount: 0,
    offline_paid_amount: 0,
    payment_origin: "unpaid",
    offline_payments: [],
  },
  refund_summary: {
    refunds: [],
    remaining_refundable_amount: 0,
  },
  payment_link_ready: true,
  hosted_invoice_url: "https://example.com/pay/43",
});

describe("FinanceInvoiceDetailDialog", () => {
  beforeEach(() => {
    mockEnqueueSnackbar.mockReset();
    mockGetFinanceInvoice.mockReset();
    mockUpdateFinanceInvoice.mockReset();
    mockSendFinanceInvoiceEmail.mockReset();
    mockListManagerClient360Documents.mockReset();
    mockListManagerClient360EmailTemplates.mockReset();
    mockGetFinanceDocumentSettings.mockReset();
    mockListBillingRecipients.mockReset();
    mockGetFinanceInvoiceDeliveryCapabilities.mockReset();
    mockPreviewFinanceTransaction.mockReset();

    mockGetFinanceInvoice.mockResolvedValue({ invoice: buildInvoice() });
    mockUpdateFinanceInvoice.mockResolvedValue({ invoice: buildInvoice() });
    mockSendFinanceInvoiceEmail.mockResolvedValue({
      invoice: buildInvoice(),
      email_delivery: { delivery_status: "queued", queued: true, reused: false },
    });
    mockListManagerClient360Documents.mockResolvedValue({ documents: [] });
    mockListManagerClient360EmailTemplates.mockResolvedValue({ templates: [] });
    mockGetFinanceDocumentSettings.mockResolvedValue({});
    mockListBillingRecipients.mockResolvedValue({ items: [] });
    mockGetFinanceInvoiceDeliveryCapabilities.mockResolvedValue({
      review_cta: {
        eligible: true,
        help_text: "Adds a secondary Google review button to this invoice email. It does not send a separate review email.",
      },
    });
    mockPreviewFinanceTransaction.mockResolvedValue({
      currency: "CAD",
      customer_view: {
        subtotal: "2.00",
        discount_total: "0.00",
        tax_total: "0.00",
        total: "2.00",
        amount_paid: "0.00",
        balance_due: "2.00",
      },
      tax: {
        label: "Tax",
        default_rate: "0",
        prices_include_tax: false,
        components: [],
        jurisdiction: { country: "CA", region: "ON" },
        source: "sales_tax_jurisdiction_catalog",
      },
      payment_link_preview: {
        available: true,
        stripe_currency: "cad",
        amount_to_collect: "2.00",
        amount_to_collect_cents: 200,
        stripe_automatic_tax_applied: false,
        message: "Schedulaa has already calculated tax. Stripe would collect the stored Finance total.",
      },
      line_items: [],
      source: { type: "invoice", status: "pending" },
    });
  });

  test("denies delivery using the invoice capability and keeps existing links accessible", async () => {
    mockGetFinanceInvoice.mockResolvedValue({ invoice: { ...buildInvoice(), can_deliver_invoice: false } });
    render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);

    await screen.findByText("Finance Invoice Detail");
    expect(await screen.findByRole("button", { name: "Save & Send" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send invoice" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Copy payment link" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Open payment page" })).toBeEnabled();
    expect(mockGetFinanceInvoiceDeliveryCapabilities).not.toHaveBeenCalled();
  });

  test("Save & Send saves first, opens the existing dialog, and does not auto-send", async () => {
    render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);

    await screen.findByText("Finance Invoice Detail");
    const saveAndSendButton = await screen.findByRole("button", { name: "Save & Send" });
    await waitFor(() => expect(saveAndSendButton).toBeEnabled());
    fireEvent.click(saveAndSendButton);

    await waitFor(() => expect(mockUpdateFinanceInvoice).toHaveBeenCalledTimes(1));
    expect(mockSendFinanceInvoiceEmail).not.toHaveBeenCalled();

    const attachPdf = await screen.findByLabelText("Attach invoice PDF");
    const includePayment = await screen.findByLabelText("Include online payment link");
    expect(attachPdf).toBeChecked();
    expect(includePayment).toBeChecked();
    expect(await screen.findByLabelText("Include Google review request")).not.toBeChecked();
    expect(mockSendFinanceInvoiceEmail).not.toHaveBeenCalled();
  });

  test("save failure does not open the send dialog", async () => {
    mockUpdateFinanceInvoice.mockRejectedValueOnce(new Error("Unable to save invoice."));

    render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);

    await screen.findByText("Finance Invoice Detail");
    const saveAndSendButton = await screen.findByRole("button", { name: "Save & Send" });
    await waitFor(() => expect(saveAndSendButton).toBeEnabled());
    fireEvent.click(saveAndSendButton);

    await waitFor(() => expect(mockUpdateFinanceInvoice).toHaveBeenCalledTimes(1));
    expect(screen.queryByLabelText("Attach invoice PDF")).not.toBeInTheDocument();
    expect(mockSendFinanceInvoiceEmail).not.toHaveBeenCalled();
  });

  test("review checkbox loads capability, sends include_review_cta, and resets off on reopen", async () => {
    const view = render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);

    await screen.findByText("Finance Invoice Detail");
    const saveAndSendButton = await screen.findByRole("button", { name: "Save & Send" });
    await waitFor(() => expect(saveAndSendButton).toBeEnabled());
    fireEvent.click(saveAndSendButton);

    await waitFor(() => expect(mockUpdateFinanceInvoice).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockGetFinanceInvoiceDeliveryCapabilities).toHaveBeenCalledWith(43));
    const reviewCheckbox = await screen.findByLabelText("Include Google review request");
    expect(reviewCheckbox).toBeEnabled();
    expect(reviewCheckbox).not.toBeChecked();

    fireEvent.click(reviewCheckbox);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(mockSendFinanceInvoiceEmail).toHaveBeenCalledTimes(1));
    expect(mockSendFinanceInvoiceEmail).toHaveBeenCalledWith(
      43,
      expect.objectContaining({
        include_review_cta: true,
      })
    );
    expect(mockSendFinanceInvoiceEmail.mock.calls[0][1].review_url).toBeUndefined();

    view.unmount();
    render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);
    await screen.findByText("Finance Invoice Detail");
    const reopenedSaveAndSend = await screen.findByRole("button", { name: "Save & Send" });
    await waitFor(() => expect(reopenedSaveAndSend).toBeEnabled());
    fireEvent.click(reopenedSaveAndSend);
    const reopenedCheckbox = await screen.findByLabelText("Include Google review request");
    expect(reopenedCheckbox).not.toBeChecked();
  });

  test("review checkbox stays disabled when backend blocks it", async () => {
    mockGetFinanceInvoiceDeliveryCapabilities.mockResolvedValueOnce({
      review_cta: {
        eligible: false,
        blocked_reason: "tenant_setting_disabled",
        help_text: "Enable invoice review requests in Settings > Reviews & Tips.",
      },
    });

    render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);

    await screen.findByText("Finance Invoice Detail");
    fireEvent.click(await screen.findByRole("button", { name: "Save & Send" }));
    const reviewCheckbox = await screen.findByLabelText("Include Google review request");
    expect(reviewCheckbox).toBeDisabled();
    expect(await screen.findByText(/Enable invoice review requests in Settings > Reviews & Tips/i)).toBeInTheDocument();
  });

  test("stale capability response cannot override a newly opened send dialog", async () => {
    const first = deferred();
    const second = deferred();
    mockGetFinanceInvoiceDeliveryCapabilities
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);

    await screen.findByText("Finance Invoice Detail");
    const saveAndSendButton = await screen.findByRole("button", { name: "Save & Send" });
    await waitFor(() => expect(saveAndSendButton).toBeEnabled());
    fireEvent.click(saveAndSendButton);
    await waitFor(() => expect(mockUpdateFinanceInvoice).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockGetFinanceInvoiceDeliveryCapabilities).toHaveBeenCalledWith(43));

    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByLabelText("Include Google review request")).not.toBeInTheDocument());
    const reopenedSaveAndSend = await screen.findByRole("button", { name: "Save & Send" });
    await waitFor(() => expect(reopenedSaveAndSend).toBeEnabled());
    fireEvent.click(reopenedSaveAndSend);
    await waitFor(() => expect(mockUpdateFinanceInvoice).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockGetFinanceInvoiceDeliveryCapabilities).toHaveBeenCalledTimes(2));

    second.resolve({
      review_cta: {
        eligible: false,
        help_text: "This invoice is void.",
      },
    });
    await screen.findByText(/This invoice is void/i);
    const reviewCheckbox = await screen.findByLabelText("Include Google review request");
    expect(reviewCheckbox).toBeDisabled();

    first.resolve({
      review_cta: {
        eligible: true,
        help_text: "Adds a secondary Google review button to this invoice email. It does not send a separate review email.",
      },
    });

    await waitFor(() => expect(reviewCheckbox).toBeDisabled());
    expect(screen.queryByText(/secondary Google review button/i)).not.toBeInTheDocument();
  });

  test("opens the invoice preview dialog", async () => {
    render(<FinanceInvoiceDetailDialog open invoiceId={43} onClose={() => {}} onSaved={() => {}} />);

    await screen.findByText("Finance Invoice Detail");
    fireEvent.click(await screen.findByRole("button", { name: "Preview payment amount" }));

    await waitFor(() => expect(mockPreviewFinanceTransaction).toHaveBeenCalledWith({ source_type: "invoice", source_id: 43 }));
    expect(await screen.findByText("Preview customer total")).toBeInTheDocument();
    expect(screen.getAllByText(/Stripe would collect/i).length).toBeGreaterThan(0);
  });
});
