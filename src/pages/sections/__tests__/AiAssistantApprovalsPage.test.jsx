import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AiAssistantApprovalsPage from "../AiAssistantApprovalsPage";

const mockOperations = jest.fn();
const mockDecide = jest.fn();
const mockOperation = jest.fn();

jest.mock("react-i18next", () => {
  const t = (key, fallback) => fallback || key;
  return { useTranslation: () => ({ t }) };
});

jest.mock("../../../utils/api", () => ({
  tenantAssistant: {
    operations: (...args) => mockOperations(...args),
    operation: (...args) => mockOperation(...args),
    decideOperation: (...args) => mockDecide(...args),
  },
}));

const pending = (overrides) => ({
  id: "op_1",
  tool_name: "bookings_refund",
  state: "pending_approval",
  preview: {
    action: "Refund booking payment",
    service_refund_cents: 4000,
    effect: "Refunds only up to the captured amount.",
    nested: { reason: "client requested" },
  },
  target: { type: "booking", id: "15" },
  result: {},
  ...overrides,
});

describe("AiAssistantApprovalsPage", () => {
  beforeEach(() => {
    mockOperations.mockReset();
    mockDecide.mockReset();
  });

  test("shows the reviewed effect and links the booking", async () => {
    mockOperations.mockResolvedValue({ items: [pending()] });
    render(<AiAssistantApprovalsPage />);
    expect(await screen.findByText(/Refunds only up to the captured amount/i)).toBeTruthy();
    expect(screen.getByText(/nested reason: client requested/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /booking #15/i }).getAttribute("href")).toBe("/manager/payments");
  });

  test("posts ownership confirmation without storing it in the page address", async () => {
    mockOperations.mockResolvedValue({
      items: [
        pending({
          id: "op_owner",
          tool_name: "ownership_transfer",
          preview: { action: "Transfer primary ownership", requires_transfer_confirmation: true, effect: "Password is not saved." },
          target: { type: "employee", id: "9" },
        }),
      ],
    });
    mockDecide.mockResolvedValue({ id: "op_owner", state: "succeeded", preview: { action: "Transfer primary ownership" }, result: {} });
    render(<AiAssistantApprovalsPage />);
    const approve = await screen.findByRole("button", { name: "Approve" });
    expect(approve.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Type TRANSFER/i), { target: { value: "TRANSFER" } });
    fireEvent.change(screen.getByLabelText(/Current password/i), { target: { value: "correct-horse" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(mockDecide).toHaveBeenCalledWith("op_owner", {
      decision: "approve",
      execution_input: { confirmation: "TRANSFER", current_password: "correct-horse" },
    }));
    expect(window.location.href).not.toContain("correct-horse");
    expect(await screen.findByText(/Schedulaa finished that action/i)).toBeTruthy();
  });

  test("distinguishes finished, failed, rejected, and unconfirmed results", async () => {
    mockOperations.mockResolvedValue({
      items: [
        pending({ id: "ok", state: "succeeded", preview: { action: "Email invoice" }, result: { checkout_url: "https://pay.example.test/hosted" } }),
        pending({ id: "bad", state: "failed", error_code: "stale_invoice", preview: { action: "Refund invoice" } }),
        pending({ id: "no", state: "rejected", preview: { action: "Cancel appointment" } }),
        pending({ id: "maybe", state: "ambiguous", preview: { action: "Buy shipping label" } }),
        pending({ id: "plain", state: "succeeded", preview: { action: "Ignore insecure link" }, result: { url: "http://evil.example/link", checkout_url: "http://evil.example/pay" } }),
      ],
    });
    render(<AiAssistantApprovalsPage />);
    expect(await screen.findByRole("link", { name: /checkout page/i })).toBeTruthy();
    expect(screen.getByText("stale_invoice")).toBeTruthy();
    expect(screen.getByText(/You declined this request/i)).toBeTruthy();
    expect(screen.getByText(/could not confirm/i)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "http://evil.example/link" })).toBeNull();
  });

  test("links employee permission and company-profile approvals to their working manager views", async () => {
    mockOperations.mockResolvedValue({
      items: [
        pending({ id: "employee", tool_name: "employees_update_permissions", target: { type: "employee_permissions", id: "19" }, preview: { action: "Update employee permissions", handoffs: { profile_image: "/manager/employee-profiles?employee_id=19" } } }),
        pending({ id: "company", tool_name: "company_profile_update", target: { type: "company_profile", id: "4" }, preview: { action: "Update Company Profile", handoffs: { logo_upload: "/manager/dashboard?view=settings" } } }),
      ],
    });
    render(<AiAssistantApprovalsPage />);
    expect((await screen.findByRole("link", { name: /employee_permissions #19/i })).getAttribute("href")).toBe("/manager/employee-profiles?employee_id=19");
    expect(screen.getByRole("link", { name: /company_profile #4/i }).getAttribute("href")).toBe("/manager/dashboard?view=settings");
    expect(screen.getByRole("link", { name: /Open logo upload/i }).getAttribute("href")).toBe("/manager/dashboard?view=settings");
  });
});


test("employee approvals show exact remaining times and exclude manager actions", async () => {
  const interval = (start_time, end_time) => ({ date: "2027-01-08", start_time, end_time });
  const action = pending({
    id: "partial", tool_name: "employee_availability_close",
    preview: {
      action: "close", timezone: "America/Toronto",
      changes: [{ slot_id: 7, before: interval("09:00", "17:00"),
        after: [interval("09:00", "14:00"), interval("16:00", "17:00")] }],
      skipped: [{ slot_id: 8, before: interval("17:00", "18:00"), reason: "appointment" }],
    },
  });
  mockOperations.mockResolvedValue({ items: [pending(), action] });
  mockDecide.mockResolvedValue({ ...action, state: "succeeded", result: { changed_slots: 1 } });
  render(<AiAssistantApprovalsPage employeeOnly />);
  expect(await screen.findByText("America/Toronto")).toBeVisible();
  expect(screen.getByText(/9:00 AM – 2:00 PM/)).toBeVisible();
  expect(screen.getByText(/4:00 PM – 5:00 PM/)).toBeVisible();
  expect(screen.getByText(/5:00 PM – 6:00 PM.*appointment/i)).toBeVisible();
  expect(screen.queryByText(/Refund booking payment/i)).toBeNull();
  expect(screen.queryByRole("link", { name: /booking #15/i })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(mockDecide).toHaveBeenCalledWith("partial", { decision: "approve" }));
  expect(await screen.findByText(/Changed slots.*1/)).toBeVisible();
});

test("manager approvals show the effective access before and after a personal decision", async () => {
  mockOperations.mockResolvedValue({ items: [pending({
    tool_name: "employees_update_permissions",
    target: { type: "employee_permissions", id: "8" },
    preview: { action: "Update availability", employee: "Alex", effect: "Editing still allows single-slot removal.",
      changes: [{ label: "Close availability", before: "Inherit", after: "Deny",
        source_before: "business", source_after: "denied", effective_before: true, effective_after: false }] },
  })] });
  render(<AiAssistantApprovalsPage />);
  expect(await screen.findByText("Alex")).toBeVisible();
  expect(screen.getByText(/Inherit.*Allow/)).toBeVisible();
  expect(screen.getByText(/Deny.*Off/)).toBeVisible();
  expect(screen.getByText(/Editing still allows/)).toBeVisible();
});


test("deep links fetch only the named operation and refresh status without duplicate messages", async () => {
  window.history.replaceState({}, "", "/employee/ai-assistant-approvals?operation=ta_op_123");
  const action = pending({
    id: "ta_op_123", tool_name: "employee_availability_open",
    preview: {
      action: "open", timezone: "America/Toronto", skipped: [],
      changes: [{ before: null, after: [
        { start_utc: "2027-01-08T14:00:00Z", end_utc: "2027-01-08T17:00:00Z" },
        { start_utc: "2027-01-08T18:00:00Z", end_utc: "2027-01-08T22:00:00Z" },
      ] }],
      summary: { before_minutes: 0, after_minutes: 420,
        gaps: [{ start_utc: "2027-01-08T17:00:00Z", end_utc: "2027-01-08T18:00:00Z" }] },
    },
  });
  mockOperations.mockClear();
  mockOperation.mockResolvedValueOnce(action).mockResolvedValueOnce({ ...action, state: "rejected" });
  try {
    render(<AiAssistantApprovalsPage employeeOnly />);
    expect(await screen.findByText(/0 min → 7 hr/)).toBeVisible();
    expect(screen.getByText(/Gap.*12:00 PM – 1:00 PM/)).toBeVisible();
    expect(mockOperation).toHaveBeenCalledWith("ta_op_123");
    expect(mockOperations).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Refresh status" }));
    expect(await screen.findByText(/You declined this request/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  } finally {
    window.history.replaceState({}, "", "/");
  }
});

test("stale booking changes are explained once and do not show raw errors", async () => {
  mockOperations.mockResolvedValue({ items: [pending({ state: "failed", error_code: "stale_availability" })] });
  render(<AiAssistantApprovalsPage />);
  expect(await screen.findByText(/calendar changed.*fresh preview/)).toBeVisible();
  expect(screen.queryByText("stale_availability")).toBeNull();
});

test("workforce approval requires every page and sends the displayed review digest", async () => {
  const shifts = Array.from({ length: 41 }, (_, i) => "Maya Chen · February " + (i + 1));
  mockOperations.mockResolvedValue({ items: [pending({
    tool_name: "shifts_apply", review_hash: "reviewed-plan", preview: { action: "Assign shifts", count: 41, shifts },
  })] });
  mockDecide.mockResolvedValue({ id: "op_1", state: "succeeded" });
  render(<AiAssistantApprovalsPage />);
  const approve = await screen.findByRole("button", { name: "Approve" });
  expect(approve.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(approve.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText(shifts[40])).toBeTruthy();
  expect(approve.disabled).toBe(false);
  fireEvent.click(approve);
  await waitFor(() => expect(mockDecide).toHaveBeenCalledWith("op_1", {
    decision: "approve", execution_input: { review_hash: "reviewed-plan" },
  }));
});

test("an incomplete assignment preview cannot be approved", async () => {
  mockOperations.mockResolvedValue({ items: [pending({
    tool_name: "shifts_assign", review_hash: "plan", preview: { total: 4, employees: ["Maya"], dates: ["2027-01-11"] },
  })] });
  render(<AiAssistantApprovalsPage />);
  expect((await screen.findByRole("button", { name: "Approve" })).disabled).toBe(true);
  expect(screen.getByText(/Incomplete preview/)).toBeTruthy();
});
