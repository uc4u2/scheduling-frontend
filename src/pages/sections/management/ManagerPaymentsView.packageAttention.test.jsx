import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ManagerPaymentsView from "./ManagerPaymentsView";
import ManagerPackagePaymentAttention from "../../../components/manager/PackagePaymentAttention";
import { api } from "../../../utils/api";

jest.mock("../../../utils/api", () => ({ api: { get: jest.fn() }, isStripeOnboardingIncomplete: jest.fn(() => false) }));
jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: "/manager/payments-hub", search: "" }) }), { virtual: true });
jest.mock("../../finance/FinanceInvoiceDetailDialog", () => () => null);

const row = { checkout_reference: "fixture-pending", payment_reference: "pi_package_fixture", client_id: 9,
  package_ids: [14], payment_at: "2026-12-20T14:00:00Z", payment_date_source: "observed",
  amount_cents: 2000, currency: "CAD", refunded_cents: 0, payment_status: "paid",
  fulfillment_status: "unfulfilled", attention_status: "requires_attention" };

let attention;
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  attention = { items: [row], attention_count: 1 };
  api.get.mockImplementation(url => Promise.resolve({ data: url.endsWith("/package-attention") ? attention : [] }));
});

test("manager payment attention is separate from ordinary payment rows and disappears on recovery", async () => {
  render(<ManagerPaymentsView />);
  expect(await screen.findByText("Payment received — Booking requires attention")).toBeInTheDocument();
  expect(screen.getByText("Client #9 · Package #14")).toBeInTheDocument();
  expect(screen.getByText("Payment reference: pi_package_fixture")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Refund$/i })).not.toBeInTheDocument();
  attention = { items: [], attention_count: 0 };
  fireEvent.click(screen.getByRole("button", { name: "Refresh status" }));
  await waitFor(() => expect(screen.queryByText("Payment received — Booking requires attention")).not.toBeInTheDocument());
});

test("overview alert is actionable and does not alert during ordinary processing", async () => {
  attention = { items: [{ ...row, attention_status: "processing", fulfillment_status: "processing" }], attention_count: 0 };
  const onReview = jest.fn();
  render(<ManagerPackagePaymentAttention compact onReview={onReview} />);
  await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/manager/payments-and-refunds/package-attention"));
  expect(screen.queryByRole("button", { name: "Review payments" })).not.toBeInTheDocument();
  attention = { items: [row], attention_count: 1 };
  fireEvent(window, new Event("focus"));
  fireEvent.click(await screen.findByRole("button", { name: "Review payments" }));
  expect(onReview).toHaveBeenCalledTimes(1);
});

test("ordinary checkout with unresolved capacity is visible separately and clears on reconciliation", async () => {
  attention = { items: [], attention_count: 0, capacity_items: [{
    checkout_reference: "capacity-fixture", session_reference: "cs_fixture", status: "provider_outcome_unverified",
  }] };
  render(<ManagerPaymentsView />);
  expect(await screen.findByText("Checkout capacity requires verification")).toBeInTheDocument();
  expect(screen.getByText("Session reference: cs_fixture")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Refund$/i })).not.toBeInTheDocument();
  attention = { items: [], attention_count: 0 };
  fireEvent.click(screen.getByRole("button", { name: "Refresh status" }));
  await waitFor(() => expect(screen.queryByText("Checkout capacity requires verification")).not.toBeInTheDocument());
});
