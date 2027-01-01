import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AiAssistantApprovalsPage from "../AiAssistantApprovalsPage";

const mockOperations = jest.fn();
const mockDecide = jest.fn();
const mockShifts = jest.fn();
const mockOperation = jest.fn();

jest.mock("react-i18next", () => {
  const t = (key, fallback) => fallback || key;
  return { useTranslation: () => ({ t }) };
});

jest.mock("../../../utils/api", () => ({
  tenantAssistant: {
    operations: (...args) => mockOperations(...args),
    decideShifts: (...args) => mockShifts(...args),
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
    expect(screen.getByText(/Nested · Reason · client requested/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open booking/i }).getAttribute("href")).toBe("/manager/payments");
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
    expect(screen.getByText(/The invoice changed/)).toBeTruthy();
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
    expect((await screen.findByRole("link", { name: /Open employee permissions/i })).getAttribute("href")).toBe("/manager/employee-profiles?employee_id=19");
    expect(screen.getByRole("link", { name: /Open business settings/i }).getAttribute("href")).toBe("/manager/dashboard?view=settings");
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
  expect(screen.queryByRole("link", { name: /Open booking/i })).toBeNull();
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

test("explains a stale design approval and keeps the failed request out of the retry path", async () => {
  mockOperations.mockResolvedValue({ items: [pending({ state: "failed", error_code: "stale_website", tool_name: "website_save_draft" })] });
  render(<AiAssistantApprovalsPage />);
  expect(await screen.findByText(/website draft changed.*read the latest draft/)).toBeVisible();
  expect(screen.queryByText("stale_website")).toBeNull();
  expect(screen.queryByRole("button", { name: "Approve once" })).toBeNull();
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


function shiftRequest(id, count) {
  return pending({
    id, connector: "Grok", tool_name: "shifts_assign", target: { type: "shift_assignment", id: null },
    review_hash: "digest-" + id, expires_at: "2099-01-01T00:00:00Z",
    preview: {
      action: "Assign shifts", total: count,
      entries: Array.from({ length: count }, (_, i) => ({
        employee: "Maya Chen", employee_id: 192, department: "Sales", date: "2027-01-" + (10 + i),
        start_time: "09:00", end_time: i === 0 ? "15:00" : "17:00", timezone: "America/Toronto", minutes: i === 0 ? 360 : 480,
      })),
    },
  });
}

test("separate requests require explicit selection and send only reviewed rows", async () => {
  mockShifts.mockReset();
  mockOperations.mockResolvedValueOnce({ items: [shiftRequest("first", 2), shiftRequest("second", 1)], pending_count: 2 })
    .mockResolvedValue({ items: [], pending_count: 0 });
  mockShifts.mockResolvedValue({ count: 1 });
  render(<AiAssistantApprovalsPage />);
  const approve = await screen.findByRole("button", { name: "Approve selected shifts" });
  expect(approve.disabled).toBe(true);
  expect(screen.queryByText(/shift_assignment|#null|digest-/)).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: "Request 1" }));
  fireEvent.click(screen.getByRole("checkbox", { name: /Select Maya Chen.*Jan 11/ }));
  expect(screen.getByText(/1 shift · 1 employee · 6 hr scheduled/)).toBeVisible();
  fireEvent.click(approve);
  fireEvent.click(approve);
  expect(await screen.findByText("1 shift assigned.")).toBeVisible();
  expect(mockShifts).toHaveBeenCalledTimes(1);
  expect(mockShifts).toHaveBeenCalledWith({ decision: "approve", operations: [{ id: "first", review_hash: "digest-first", indices: [0] }] });
  fireEvent.click(screen.getByRole("tab", { name: "Completed" }));
  await waitFor(() => expect(mockOperations).toHaveBeenLastCalledWith({ params: { tab: "completed", offset: 0 } }));
});

test("a weekly request supports deselecting all, individual selection and rejection", async () => {
  mockOperations.mockResolvedValueOnce({ items: [shiftRequest("week", 4)] }).mockResolvedValue({ items: [] });
  mockShifts.mockResolvedValue({ count: 4 });
  render(<AiAssistantApprovalsPage />);
  expect(await screen.findByText(/4 shifts · 1 employee · 30 hr scheduled/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Deselect all" }));
  expect(screen.getByRole("button", { name: "Reject selected shifts" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Select all" }));
  fireEvent.click(screen.getByRole("button", { name: "Reject selected shifts" }));
  expect(await screen.findByText("4 shifts rejected.")).toBeVisible();
});

test("expired requests cannot be submitted", async () => {
  mockOperations.mockResolvedValue({ items: [{ ...shiftRequest("expired", 1), expires_at: "2020-01-01T00:00:00Z" }] });
  render(<AiAssistantApprovalsPage />);
  expect(await screen.findByText(/This request expired/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /Approve selected/ })).toBeNull();
});


test("a swap shows both participants and preserves the individual approval workflow", async () => {
  mockOperations.mockResolvedValue({ items: [pending({
    tool_name: "shift_swap_review", target: { type: "shift_swap", id: "77" },
    preview: { action: "Review swap", decision: "approved",
      shifts: ["Maya (#9) → Daniel (#12) · 2027-01-12 09:00:00 – 2027-01-12 16:00:00 · America/Toronto"] },
  })] });
  render(<AiAssistantApprovalsPage />);
  expect(await screen.findByText(/Maya → Daniel/)).toBeVisible();
  expect(screen.queryByText(/Incomplete preview/)).toBeNull();
  expect(screen.queryByText(/#9|#12/)).toBeNull();
  expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
});


test("a customer email requires a reviewed recipient and exact message", async () => {
  const item = pending({ tool_name: "client_email_send", target: { type: "customer_communication", id: "8" },
    review_hash: "customer-proof", preview: { action: "Send a customer email", customer: "Avery Chen",
      recipient_email: "avery@example.test", subject: "Your visit", body: "Thank you for visiting." } });
  mockOperations.mockResolvedValue({ items: [item] });
  mockDecide.mockResolvedValue({ ...item, state: "succeeded", result: { delivery_status: "queued" } });
  render(<AiAssistantApprovalsPage />);
  const approve = await screen.findByRole("button", { name: "Approve" });
  expect(approve).toBeDisabled();
  expect(screen.getByText("To avery@example.test")).toBeVisible();
  expect(screen.getByText("Thank you for visiting.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /I reviewed the recipient/ }));
  fireEvent.click(approve);
  await waitFor(() => expect(mockDecide).toHaveBeenCalledWith("op_1", {
    decision: "approve", execution_input: { review_hash: "customer-proof" },
  }));
});


test("ongoing permission requires the exact review and a separate acknowledgment", async () => {
  const item = pending({ tool_name: "client_notes_add", target: { type: "customer_communication", id: "8" },
    review_hash: "note-proof", preview: { action: "Add a note", customer: "Avery Chen", note: "Call next week." },
    automatic_option: { tool: "client_notes_add", assistant_name: "Grok", label: "Internal notes",
      description: "Add short notes to customer records.", version: "v1" } });
  mockOperations.mockResolvedValue({ items: [item] });
  mockDecide.mockResolvedValue({ ...item, state: "succeeded", result: { persistent_authorization: true } });
  render(<AiAssistantApprovalsPage />);
  const allow = await screen.findByRole("button", { name: /Always allow this assistant/ });
  expect(allow).toBeDisabled();
  expect(screen.getByRole("button", { name: "Approve once" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /I reviewed the internal note/ }));
  fireEvent.click(allow);
  expect(screen.getByRole("dialog")).toHaveTextContent("Grok");
  const confirm = screen.getByRole("button", { name: "Approve and always allow" });
  expect(confirm).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: /future changes/ }));
  fireEvent.click(confirm);
  await waitFor(() => expect(mockDecide).toHaveBeenCalledWith("op_1", {
    decision: "approve", execution_input: { review_hash: "note-proof" },
    always_allow: true, acknowledged: true, policy_version: "v1",
  }));
  expect(await screen.findByText(/Always allow is now active/)).toBeVisible();
});


test("persistent shift approval requires all rows and submits the whole reviewed operation", async () => {
  const item = { ...shiftRequest("first", 2), automatic_option: {
    tool: "shifts_assign", label: "Assign shifts", description: "Assign selected shifts.", assistant_name: "Grok", version: "v1",
  } };
  mockOperations.mockResolvedValue({ items: [item] });
  mockDecide.mockResolvedValue({ ...item, state: "succeeded", result: { persistent_authorization: true } });
  render(<AiAssistantApprovalsPage />);
  const allow = await screen.findByRole("button", { name: /Always allow this assistant/ });
  const row = screen.getByRole("checkbox", { name: /Select Maya Chen.*Jan 11/ });
  fireEvent.click(row);
  expect(allow).toBeDisabled();
  fireEvent.click(row);
  fireEvent.click(allow);
  fireEvent.click(screen.getByRole("checkbox", { name: /future changes/ }));
  fireEvent.click(screen.getByRole("button", { name: "Approve and always allow" }));
  await waitFor(() => expect(mockDecide).toHaveBeenCalledWith("first", {
    decision: "approve", execution_input: { review_hash: "digest-first" },
    always_allow: true, acknowledged: true, policy_version: "v1",
  }));
});


test("website approval shows the change and requires the manager to review the exact version", async () => {
  mockOperations.mockResolvedValue({ items: [pending({
    tool_name: "website_save_global_draft", target: { type: "website" },
    preview: { action: "Save private website settings", changes: { colors: { primary: "#112233" } } },
    review_hash: "website-proof",
  })] });
  mockDecide.mockResolvedValue({ id: "op_1", state: "succeeded", result: {} });
  render(<AiAssistantApprovalsPage />);
  const approve = await screen.findByRole("button", { name: /Approve/ });
  expect(approve.disabled).toBe(true);
  expect(screen.getByText(/#112233/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "I reviewed these changes" }));
  fireEvent.click(approve);
  await waitFor(() => expect(mockDecide).toHaveBeenCalledWith("op_1", {
    decision: "approve", execution_input: { review_hash: "website-proof" },
  }));
});

test("site draft review displays original copy and destinations for every page", async () => {
  mockOperations.mockResolvedValue({ items: [pending({
    tool_name: "website_stage_site", target: { type: "website" }, review_hash: "site-proof",
    preview: { action: "Prepare private website drafts", pages: [
      { action: "New hidden page", title: "Studio", slug: "studio", sections: [
        { section: "cta", body: "Suite #12", primaryCta: { label: "Visit", href: "/contact" } },
      ] },
      { action: "Prepare edits", title: "Home", slug: "home", sections: [
        { before: { heading: "Welcome" }, after: { heading: "Studio opening" } },
      ] },
    ] },
  })] });
  render(<AiAssistantApprovalsPage />);
  expect(await screen.findByText(/Suite #12/)).toBeInTheDocument();
  expect(screen.getByText(/\/contact/)).toBeInTheDocument();
  expect(screen.getByText(/Studio opening/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Approve/ })).toBeDisabled();
});
