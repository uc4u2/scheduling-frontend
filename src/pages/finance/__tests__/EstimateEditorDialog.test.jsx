import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";

import EstimateEditorDialog from "../EstimateEditorDialog";

const mockPreviewFinanceTransaction = jest.fn();
const mockEnqueueSnackbar = jest.fn();
const mockUpdateEstimate = jest.fn();
const mockCreateEstimate = jest.fn();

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
  createEstimate: (...args) => mockCreateEstimate(...args),
  createManagerClient: jest.fn(),
  previewFinanceTransaction: (...args) => mockPreviewFinanceTransaction(...args),
  updateEstimate: (...args) => mockUpdateEstimate(...args),
}));

jest.mock("../ClientLookupField", () => (props) => (
  <input
    aria-label={props.label}
    value={props.value || ""}
    onChange={(event) => props.onChange(event.target.value)}
  />
));
jest.mock("../ClientQuickCreateDialog", () => () => null);
jest.mock("../components/FinanceAuditTimeline", () => () => null);
jest.mock("../../../components/ui/ThemedDateField", () => (props) => (
  <input aria-label={props.label} value={props.value || ""} onChange={props.onChange} />
));
jest.mock("../../../utils/currency", () => ({
  getActiveCurrency: () => "CAD",
  getCurrencyOptions: () => [
    { code: "CAD", label: "CAD - Canadian Dollar" },
    { code: "USD", label: "USD - US Dollar" },
  ],
  normalizeCurrency: (value) => value || "CAD",
  subscribeToActiveCurrency: () => () => {},
}));

function renderDialog(props = {}) {
  return render(
    <ThemeProvider theme={createTheme()}>
      <EstimateEditorDialog
        open
        onClose={() => {}}
        onSaved={() => {}}
        clients={[{ id: 7, name: "Client 7" }]}
        templates={[]}
        taxContext={{
          display_currency: "CAD",
          tax_country_code: "CA",
          tax_region_code: "QC",
          prices_include_tax: false,
          default_tax_rate: 14.975,
        }}
        initialDraft={{
          client_id: "7",
          title: "Preview estimate",
        }}
        {...props}
      />
    </ThemeProvider>
  );
}

describe("EstimateEditorDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateEstimate.mockResolvedValue({ id: 12, currency: "CAD" });
    mockUpdateEstimate.mockResolvedValue({ id: 11, currency: "CAD" });
    mockPreviewFinanceTransaction.mockResolvedValue({
      currency: "CAD",
      customer_view: {
        subtotal: "100.00",
        discount_total: "0.00",
        tax_total: "14.98",
        total: "114.98",
        amount_paid: "0.00",
        balance_due: "114.98",
      },
      tax: {
        label: "GST + QST",
        default_rate: "14.975",
        prices_include_tax: false,
        components: [
          { code: "GST", rate: "5" },
          { code: "QST", rate: "9.975" },
        ],
        jurisdiction: { country: "CA", region: "QC" },
        source: "sales_tax_jurisdiction_catalog",
      },
      payment_link_preview: {
        available: false,
        stripe_currency: "cad",
        amount_to_collect: "114.98",
        stripe_automatic_tax_applied: false,
        message: "Schedulaa has already calculated tax. Stripe would collect the stored Finance total.",
      },
      line_items: [{ description: "Line item", quantity: "1", unit_price: "100.00", taxable: true, gross: "100.00" }],
      source: { type: "draft", status: "draft" },
    });
  });

  test("previews unsaved estimate totals and marks the preview stale after edits", async () => {
    renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Preview taxes and total" }));
    await waitFor(() => expect(mockPreviewFinanceTransaction).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Preview customer total")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Estimate title"), { target: { value: "Updated title" } });

    expect(screen.getByText(/The Estimate changed after this preview/i)).toBeInTheDocument();
  });

  test("keeps the banner, unsaved preview, and save payload on the selected Estimate currency", async () => {
    renderDialog({
      estimate: {
        id: 11,
        client_id: 7,
        estimate_number: "EST-000001",
        title: "Historical estimate",
        issue_date: "2026-09-11",
        currency: "USD",
        tax_context: {
          display_currency: "USD",
          tax_country_code: "CA",
          tax_region_code: "ON",
          prices_include_tax: false,
          default_tax_rate: 13,
        },
        line_items: [
          { id: 1, description: "Service", quantity: 1, unit_price: 100, taxable: true, tax_rate: 13 },
        ],
      },
    });

    expect(screen.getByText("USD", { selector: "strong" })).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByLabelText("Currency"));
    fireEvent.click(await screen.findByRole("option", { name: "CAD - Canadian Dollar" }));
    expect(screen.getByText("CAD", { selector: "strong" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Preview taxes and total" }));
    await waitFor(() => expect(mockPreviewFinanceTransaction).toHaveBeenCalled());
    expect(mockPreviewFinanceTransaction.mock.calls.at(-1)[0]).toEqual(
      expect.objectContaining({ source_type: "draft", currency: "CAD" })
    );

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: /Preview customer total/i })
      ).not.toBeInTheDocument();
    });
    fireEvent.click(await screen.findByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mockUpdateEstimate).toHaveBeenCalled());
    expect(mockUpdateEstimate).toHaveBeenCalledWith(
      11,
      expect.objectContaining({ currency: "CAD" })
    );
  });

  test("shows a 2,000-character counter and blocks an oversized line-item description", async () => {
    renderDialog();

    const description = screen.getByLabelText("Description");
    expect(description).toHaveAttribute("maxlength", "2000");
    expect(description.tagName).toBe("TEXTAREA");

    fireEvent.change(description, { target: { value: "Website design" } });
    expect(screen.getByText("14 / 2,000 characters")).toBeInTheDocument();

    fireEvent.change(description, { target: { value: "x".repeat(2001) } });
    fireEvent.click(screen.getByRole("button", { name: "Create estimate" }));

    expect(
      (await screen.findAllByText("Line-item descriptions must be 2,000 characters or fewer.")).length
    ).toBeGreaterThan(0);
    expect(mockCreateEstimate).not.toHaveBeenCalled();
  });
});
