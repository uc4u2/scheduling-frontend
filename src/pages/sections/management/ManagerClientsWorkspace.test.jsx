import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import ManagerClientsWorkspace, { sanitizeBookingDisplayNote } from "./ManagerClientsWorkspace";
import api from "../../../utils/api";

jest.setTimeout(60000);

const mockNavigate = jest.fn();
const mockSnackbar = jest.fn();
const mockBeginKioskHandoff = jest.fn();
var mockFinanceApi;

jest.mock("notistack", () => ({
  useSnackbar: () => ({ enqueueSnackbar: mockSnackbar }),
}));

jest.mock("react-router-dom", () => {
  const mockReact = require("react");
  return {
    __esModule: true,
    Link: mockReact.forwardRef(({ children, to, ...props }, ref) => <a ref={ref} href={to} {...props}>{children}</a>),
    useNavigate: () => mockNavigate,
    useLocation: () => ({ search: "", pathname: "/manager/clients/42" }),
    useParams: () => ({ clientId: "42" }),
  };
}, { virtual: true });

jest.mock("../../../components/ui/ManagementFrame", () => ({
  __esModule: true,
  default: ({ children, title }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

jest.mock("../../../components/ui/SectionCard", () => ({
  __esModule: true,
  default: ({ title, description, children }) => (
    <section>
      {title ? <h2>{title}</h2> : null}
      {description ? <p>{description}</p> : null}
      {children}
    </section>
  ),
}));

jest.mock("../../finance/components/FinanceMetricCard", () => ({
  __esModule: true,
  default: ({ label, value, helper }) => (
    <div>
      <div>{label}</div>
      <div>{value}</div>
      <div>{helper}</div>
    </div>
  ),
}));

jest.mock("../../finance/components/FinancePagination", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../../finance/ClientQuickCreateDialog", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("./ClientBookingAccessDialog", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../../../utils/timezone", () => ({
  getUserTimezone: () => "America/Toronto",
}));

jest.mock("../../../utils/datetime", () => ({
  formatDateTimeInTz: (value) => `formatted:${value}`,
}));

jest.mock("../../../utils/api", () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

jest.mock("../../../utils/kioskHandoff", () => ({
  beginKioskCustomerHandoff: (...args) => mockBeginKioskHandoff(...args),
}));

jest.mock("../../finance/financeApi", () => {
  mockFinanceApi = {
    listManagerClient360: jest.fn(),
    getManagerClient360: jest.fn(),
    listManagerClient360FieldPhotos: jest.fn(),
    getManagerClient360PhotoShareLink: jest.fn(),
    listManagerClient360Documents: jest.fn(),
    listManagerClient360DocumentRequests: jest.fn(),
    listManagerClient360EmailTemplates: jest.fn(),
    sendManagerClient360CardUpdateRequest: jest.fn(),
    archiveFinanceClient: jest.fn(),
    blockManagerClient360Bookings: jest.fn(),
    cancelManagerClient360DocumentRequest: jest.fn(),
    createManagerClient360EmailTemplate: jest.fn(),
    createManagerClient360Document: jest.fn(),
    createManagerClient360DocumentRequest: jest.fn(),
    createManagerClient360Note: jest.fn(),
    createManagerClient360PhotoShareLink: jest.fn(),
    createManagerClient360SessionNote: jest.fn(),
    deleteManagerClient360EmailTemplate: jest.fn(),
    deleteManagerClient360Document: jest.fn(),
    deleteManagerClient360FieldPhoto: jest.fn(),
    getManagerClient360ReviewRequestDraft: jest.fn(),
    revokeManagerClient360PhotoShareLink: jest.fn(),
    sendManagerClient360PhotoShareLinkEmail: jest.fn(),
    sendManagerClient360Email: jest.fn(),
    setManagerClient360EmailTemplateDefault: jest.fn(),
    unblockManagerClient360Bookings: jest.fn(),
    uploadManagerClient360PhotoFromDevice: jest.fn(),
    updateFinanceClient: jest.fn(),
    updateManagerClient360EmailTemplate: jest.fn(),
  };
  return mockFinanceApi;
});

jest.mock("react-transition-group", () => {
  const React = require("react");
  return {
    __esModule: true,
    Transition: ({ children, in: inProp = true }) =>
      typeof children === "function" ? children(inProp ? "entered" : "exited") : children,
    TransitionGroup: ({ children }) => <>{children}</>,
    CSSTransition: ({ children }) => <>{children}</>,
  };
});

jest.mock("recharts", () => {
  const React = require("react");
  const passthrough = ({ children }) => <div>{children}</div>;
  const leaf = ({ children }) => <>{children || null}</>;
  return {
    __esModule: true,
    ResponsiveContainer: passthrough,
    BarChart: passthrough,
    LineChart: passthrough,
    PieChart: passthrough,
    CartesianGrid: leaf,
    XAxis: leaf,
    YAxis: leaf,
    Tooltip: leaf,
    Legend: leaf,
    Bar: leaf,
    Line: leaf,
    Pie: leaf,
    Cell: leaf,
  };
});

const detailPayload = {
  client: {
    id: 42,
    first_name: "Yousef",
    last_name: "Jalali",
    email: "yousef@example.com",
    phone: "555-0100",
    status: "active",
    notes: "Prefers text reminders.",
    company_name: "Sale Co",
    booking_access: {
      blocked: false,
      reason_label: "",
      note: "",
    },
  },
  summary: {
    appointments: 5,
    upcoming_appointments: 1,
    unpaid_balance: 125,
    open_invoice_count: 2,
    open_work_order_count: 1,
    no_show_count: 1,
    cancelled_count: 2,
    next_appointment: null,
    last_appointment: "2026-07-30T10:00:00Z",
    ltv: 980,
    gross: 980,
    has_card_on_file: true,
  },
  auth: {
    has_login: true,
    auth_email: "portal@example.com",
    membership_id: "M-42",
  },
  card_on_file: {
    brand: "Visa",
    last4: "4242",
    status_label: "Verified",
    exp_month: 9,
    exp_year: 2027,
    verified_at: "2026-07-30T14:00:00Z",
    consent_accepted_at: "2026-07-30T13:30:00Z",
    expired: false,
    update_required: false,
  },
  action_readiness: {
    collect_payment: { state: "recommended", appointment_id: 201, reason: "Collect remaining balance." },
    create_invoice: { state: "ready", appointment_id: 301, reason: "Invoice can be created." },
    create_estimate: { state: "ready", reason: "Estimate available." },
    send_payment_link: { state: "ready", payment_url: "https://pay.example.com/invoice" },
    send_follow_up: { state: "ready", reason: "Follow-up can be sent." },
    mark_paid_offline: { state: "ready", appointment_id: 201, reason: "Mark offline if needed." },
    request_google_review: { state: "ready", reason: "Client is eligible." },
  },
  bookings: {
    upcoming: [
      {
        id: 201,
        service: "Upcoming service",
        provider: "Schedulaa",
        status: "booked",
        payment_status: "pending",
        base_amount: 100,
        currency: "CAD",
        start_iso: "2026-08-05T14:00:00Z",
        notes: "[setup_intent_id=seti_123]",
        offline_correction_recovery_scope: "client-360-correction-201",
        payment_operations: [{
          id: "payment-operation:81",
          balance_transaction_id: 81,
          tip_transaction_id: 82,
          transaction_ids: [81, 82],
          kind: "offline_booking_payment",
          provider: "offline",
          status: "captured",
          currency: "CAD",
          total_cents: 7500,
          base_cents: 6500,
          extra_cents: 0,
          tip_cents: 1000,
          payment_method: "terminal",
          recorded_at: "2026-10-11T15:00:00Z",
          correction_eligible: true,
          corrected: false,
          correction: null,
        }],
      },
    ],
    past: [
      {
        id: 301,
        service: "Recent service",
        provider: "Schedulaa",
        status: "completed",
        payment_status: "pending",
        start_iso: "2026-07-28T14:00:00Z",
        notes: "[setup_intent_id=seti_123] Client prefers morning",
      },
      {
        id: 302,
        service: "Older service",
        provider: "Schedulaa",
        status: "completed",
        payment_status: "paid",
        start_iso: "2026-07-20T14:00:00Z",
        notes: "[review_email_sent:2026-07-29] [bring warm towel]",
      },
    ],
  },
  finance: {
    quote_requests: [],
    estimates: [],
    invoices: [],
  },
  work_orders: [],
  notes: [],
  session_history: [],
  timeline: [],
};

function renderWorkspace(payload = detailPayload) {
  mockFinanceApi.listManagerClient360.mockResolvedValue({
    items: [],
    pagination: { total: 0, page: 1, per_page: 25 },
  });
  mockFinanceApi.getManagerClient360.mockResolvedValue(payload);
  mockFinanceApi.listManagerClient360FieldPhotos.mockResolvedValue({
    items: [],
    summary: { total: 0, employee_uploaded: 0, manager_uploaded: 0, ready: 0, processing: 0 },
    entitlement: { addon_active: true, upload_enabled: true, read_only: false, max_image_mb: 10, max_image_bytes: 10 * 1024 * 1024 },
  });
  mockFinanceApi.getManagerClient360PhotoShareLink.mockResolvedValue({});
  mockFinanceApi.listManagerClient360Documents.mockResolvedValue({ documents: [] });
  mockFinanceApi.listManagerClient360DocumentRequests.mockResolvedValue({ requests: [] });
  mockFinanceApi.listManagerClient360EmailTemplates.mockResolvedValue({ templates: [] });
  mockFinanceApi.sendManagerClient360CardUpdateRequest.mockResolvedValue({ email: { sent_new: true } });

  return render(
    <ManagerClientsWorkspace />
  );
}

describe("sanitizeBookingDisplayNote", () => {
  test("removes known system markers but preserves human notes", () => {
    expect(sanitizeBookingDisplayNote("[setup_intent_id=abc] Client prefers morning")).toBe("Client prefers morning");
    expect(sanitizeBookingDisplayNote("[review_email_sent:2026-07-30] [bring warm towel]")).toBe("[bring warm towel]");
    expect(sanitizeBookingDisplayNote("[bring warm towel]")).toBe("[bring warm towel]");
    expect(sanitizeBookingDisplayNote("[setup_intent_id=abc]")).toBe("");
  });
});

describe("ManagerClientsWorkspace", () => {
  beforeAll(() => {
    global.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });

  beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    api.get.mockImplementation((url) => {
      if (url === "/api/manager/bookings/201/offline-payments/context") {
        return Promise.resolve({
          data: {
            appointment_id: 201,
            recovery_scope: "client-360-scope-201",
            currency_contract: {
              status: "resolved",
              currency: "CAD",
              source: "payment_transaction",
              historical_locked: true,
              evidence_currencies: ["CAD"],
              message: "Verified booking currency.",
            },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
  });

  test("separates client communications from genuine notes and prepares a draft without sending", async () => {
    const email = {
      id: "example", client_id: 42, recipient: detailPayload.client.email, subject: "Example question",
      can_follow_up: true, status: "accepted", completeness: "complete",
    };
    api.get.mockImplementation(async (url) => ({
      data: url.endsWith("/example") ? email : { items: [email], total: 1, filters: {} },
    }));
    renderWorkspace({
      ...detailPayload,
      correspondence_enabled: true,
      notes: [
        { id: 1, note: "Client email queued:\nSubject: Linked audit", correspondence_id: "example" },
        { id: 2, note: "Client email attempt:\nSubject: Historical attempt\nDelivery status: disabled" },
        { id: 3, note: "Manager note about email preferences" },
      ],
      timeline: [
        { event_type: "note_added", title: "Linked audit", ref_id: 1 },
        { event_type: "note_added", title: "Historical audit", ref_id: 2 },
        { event_type: "note_added", title: "Genuine note added", ref_id: 3 },
      ],
    });
    fireEvent.click(await screen.findByRole("button", { name: /Communication History/ }));
    expect(await screen.findByText("Historical attempt")).toBeInTheDocument();
    expect(screen.queryByText("Linked audit")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Notes & Session Notes/ }));
    expect(await screen.findByText("Manager note about email preferences")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Timeline/ }));
    expect(await screen.findByText("Genuine note added")).toBeInTheDocument();
    expect(screen.queryByText("Historical audit")).not.toBeInTheDocument();
    fireEvent.click(await screen.findByText("Example question"));
    fireEvent.click(await screen.findByText("Prepare follow-up"));
    const dialog = await screen.findByRole("dialog", { name: "Send email" });
    expect(within(dialog).getByLabelText("Subject")).toHaveValue("Re: Example question");
    expect(within(dialog).getByLabelText("Message")).toHaveValue("");
    expect(mockFinanceApi.sendManagerClient360Email).not.toHaveBeenCalled();
  });

  test("consolidates overview and removes duplicated summary blocks", async () => {
    renderWorkspace();

    expect(await screen.findByText("Client 360")).toBeInTheDocument();
    expect(await screen.findByText("Yousef Jalali")).toBeInTheDocument();
    expect(screen.getAllByText("Next appointment")).toHaveLength(1);
    expect(screen.getAllByText("Outstanding balance")).toHaveLength(1);
    expect(screen.queryByText("Linked summary")).not.toBeInTheDocument();
    expect(screen.queryByText("Visit & payment snapshot")).not.toBeInTheDocument();
    expect(screen.queryByText("Client flags & alerts")).not.toBeInTheDocument();
    expect(screen.queryByText("No next booking")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /request card update/i })).toBeInTheDocument();
  });

  test("shows compact primary actions, moved actions in menu, and billing readiness collapsed by default", async () => {
    renderWorkspace();

    await screen.findByText("Yousef Jalali");
    const quickActionsToggle = screen.getByRole("button", { name: /Quick Actions/i });
    if (quickActionsToggle.getAttribute("aria-expanded") !== "true") {
      fireEvent.click(quickActionsToggle);
    }
    expect(screen.getByRole("link", { name: /^Book service for client$/i })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Collect payment$/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /^Create invoice$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /More actions/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Create estimate$/i })).not.toBeInTheDocument();

    const billingToggle = screen.getByRole("button", { name: /Billing readiness/i });
    expect(billingToggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(billingToggle);
    expect(await screen.findByText("Payment link")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /More actions/i }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Open manager bookings")).toBeInTheDocument();
    expect(within(menu).getByText("Create estimate")).toBeInTheDocument();
    expect(within(menu).getByText("Create work order")).toBeInTheDocument();
    expect(within(menu).getByText("Send follow-up")).toBeInTheDocument();
    expect(within(menu).getByText("Request Google review")).toBeInTheDocument();
    expect(within(menu).getByText("Open Finance")).toBeInTheDocument();
    expect(screen.queryByText("Follow-up workflow")).not.toBeInTheDocument();
  });

  test("keeps upcoming open, recent collapsed by default, and hides internal booking markers", async () => {
    renderWorkspace();

    await screen.findByText("Yousef Jalali");
    const bookingsToggle = screen.getByRole("button", { name: /Bookings & Checkout/i });
    if (bookingsToggle.getAttribute("aria-expanded") !== "true") {
      fireEvent.click(bookingsToggle);
    }
    await screen.findByText("Upcoming service");
    const recentToggle = screen.getByRole("button", { name: /Recent bookings · 2/i });
    expect(recentToggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(recentToggle);
    expect(await screen.findByText("Recent service")).toBeInTheDocument();
    expect(screen.getByText("Client prefers morning")).toBeInTheDocument();
    expect(screen.getByText("[bring warm towel]")).toBeInTheDocument();
    expect(screen.queryByText(/setup_intent_id/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/review_email_sent/i)).not.toBeInTheDocument();
  });

  test("opens the shared currency-bound form from Client 360 quick and booking actions", async () => {
    const view = renderWorkspace();
    await screen.findByText("Yousef Jalali");
    const quickActionsToggle = screen.getByRole("button", { name: /Quick Actions/i });
    if (quickActionsToggle.getAttribute("aria-expanded") !== "true") fireEvent.click(quickActionsToggle);
    fireEvent.click(screen.getByRole("button", { name: /More actions/i }));
    fireEvent.click(within(await screen.findByRole("menu")).getByText("Record offline payment"));
    let offlineDialog = await screen.findByRole("dialog", { name: "Record offline payment received" });
    expect(within(offlineDialog).getByDisplayValue("CAD")).toBeDisabled();
    view.unmount();

    renderWorkspace();
    await screen.findByText("Yousef Jalali");
    const bookingsToggle = screen.getByRole("button", { name: /Bookings & Checkout/i });
    if (bookingsToggle.getAttribute("aria-expanded") !== "true") fireEvent.click(bookingsToggle);
    const rowButtons = await screen.findAllByRole("button", { name: "Record offline payment" });
    fireEvent.click(rowButtons[0]);
    offlineDialog = await screen.findByRole("dialog", { name: "Record offline payment received" });
    expect(within(offlineDialog).getByDisplayValue("CAD")).toBeDisabled();
  });

  test("opens the same form from the Client 360 collect-payment dialog", async () => {
    renderWorkspace();
    await screen.findByText("Yousef Jalali");
    const quickActionsToggle = screen.getByRole("button", { name: /Quick Actions/i });
    if (quickActionsToggle.getAttribute("aria-expanded") !== "true") fireEvent.click(quickActionsToggle);
    fireEvent.click(screen.getAllByRole("button", { name: /^Collect payment$/i })[0]);
    const collectDialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    expect(within(collectDialog).getByText("Payment history")).toBeInTheDocument();
    expect(within(collectDialog).getByRole("button", { name: "Correct erroneous entry" })).toBeInTheDocument();
    fireEvent.click(within(collectDialog).getByRole("button", { name: "Record payment" }));
    const offlineDialog = await screen.findByRole("dialog", { name: "Record offline payment received" });
    expect(within(offlineDialog).getByDisplayValue("CAD")).toBeDisabled();
  });

  test("starts the shared Kiosk handoff with the reviewed Client 360 amount", async () => {
    api.post.mockResolvedValueOnce({ data: { token: "client-360-kiosk-token" } });
    renderWorkspace();
    await screen.findByText("Yousef Jalali");
    const quickActionsToggle = screen.getByRole("button", { name: /Quick Actions/i });
    if (quickActionsToggle.getAttribute("aria-expanded") !== "true") fireEvent.click(quickActionsToggle);
    fireEvent.click(screen.getAllByRole("button", { name: /^Collect payment$/i })[0]);
    const collectDialog = await screen.findByRole("dialog", { name: "Collect Payment" });
    fireEvent.click(within(collectDialog).getByRole("button", { name: "Start kiosk checkout" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      "/api/manager/bookings/201/kiosk-token",
      { base_amount_cents: 10000, extra_amount_cents: 0 },
    ));
    expect(mockBeginKioskHandoff).toHaveBeenCalledWith({
      token: "client-360-kiosk-token",
      appointmentId: 201,
    });
  });
});
