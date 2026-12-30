import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import SentEmails, { EmailHistoryButton, SentEmailAccess } from "./SentEmails";
import { emailFeedback } from "./emailStatus";
import api from "../../utils/api";

jest.mock("../../pages/finance/ClientLookupField", () => ({ value, onChange }) => (
  <input aria-label="Customer" value={value} onChange={(event) => onChange(event.target.value)} />
));
jest.mock("../../utils/api", () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock("react-router-dom", () => ({
  Link: require("react").forwardRef(({ to, ...props }, ref) => <a href={to} ref={ref} {...props} />),
}), { virtual: true });

const path = "/api/manager/communications/sent";
const email = {
  id: "entry-a",
  subject: "Following up",
  client_id: 42,
  client_name: "Sample Client",
  recipient: "client@example.test",
  sender_name: "Sample Manager",
  category: "client",
  status: "accepted",
  origin: "manual",
  completeness: "complete",
  created_at: "2026-04-01T10:00:00Z",
};
const list = { items: [email], total: 21, filters: {}, can_manage_settings: true };
const detail = {
  ...email, text: "<img src=x> Hello", can_follow_up: true, can_resend: true,
  events: [{ status: "accepted", at: email.created_at }],
};
const settings = {
  enabled: false, verified: true, can_manage: true, revision: 8,
  recipient: "manager@example.test", categories: [],
  available_categories: [{ key: "invoice", label: "Invoices" }],
};
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.resetAllMocks();
  api.get.mockImplementation(async (url) => ({
    data: url === path ? list : url === path + "/settings" ? settings : detail,
  }));
});

test.each([false, true])("scopes search, pagination and follow-up in both themes (Signature %s)", async (signatureWorkspace) => {
  const onFollowUp = jest.fn();
  render(<ThemeProvider theme={createTheme({ signatureWorkspace })}>
    <SentEmails clientId={42} onFollowUp={onFollowUp} />
  </ThemeProvider>);
  await screen.findByText(email.subject);
  expect(screen.queryByText("Business copies & retention")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search emails"), { target: { value: "sample" } });
  await waitFor(() => expect(api.get).toHaveBeenLastCalledWith(path, expect.objectContaining({
    params: { page: 1, page_size: 20, client_id: 42, q: "sample" },
  })));
  click("Go to page 2");
  await waitFor(() => expect(api.get).toHaveBeenLastCalledWith(path, expect.objectContaining({
    params: { page: 2, page_size: 20, client_id: 42, q: "sample" },
  })));
  fireEvent.click(await screen.findByText(email.subject));
  expect(await screen.findByText(detail.text)).toBeInTheDocument();
  expect(document.querySelector("img")).toBeNull();
  click("Prepare follow-up");
  expect(onFollowUp).toHaveBeenCalledWith(detail);
  expect(api.post).not.toHaveBeenCalled();
});

test("resend requires confirmation and preserves the same key for an uncertain retry", async () => {
  api.post.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce({ data: { status: "queued" } });
  render(<SentEmails />);
  fireEvent.click(await screen.findByText(email.subject));
  fireEvent.click(await screen.findByText("Resend"));
  expect(api.post).not.toHaveBeenCalled();
  click("Confirm resend");
  expect(await screen.findByText(/Unable to confirm/)).toBeInTheDocument();
  const key = api.post.mock.calls[0][2].headers["Idempotency-Key"];
  expect(key).toBeTruthy();
  click("Confirm resend");
  expect(await screen.findByText("Resend queued.")).toBeInTheDocument();
  expect(api.post).toHaveBeenLastCalledWith(path + "/entry-a/resend", { confirm: true }, { headers: { "Idempotency-Key": key } });
});

test.each(["invoice", "estimate"])("limits %s history and downloads only permitted original PDFs", async (category) => {
  api.get.mockResolvedValueOnce({ data: list }).mockResolvedValueOnce({
    data: { ...detail, category, can_resend: false, can_follow_up: false, attachments: [
      { name: "invoice.pdf", downloadable: true, size: 30 },
      { name: "private.pdf", downloadable: false },
    ] },
  }).mockResolvedValueOnce({ data: new Blob(["sample"]) });
  URL.createObjectURL = jest.fn(() => "blob:example");
  URL.revokeObjectURL = jest.fn();
  const download = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<EmailHistoryButton entityType={category} entityId={9} />);
  click("Communication History");
  fireEvent.click(await screen.findByText(email.subject));
  expect(api.get).toHaveBeenCalledWith(path, expect.objectContaining({
    params: { entity_type: category, entity_id: 9, page: 1, page_size: 20 },
  }));
  expect(await screen.findByText("private.pdf")).toBeInTheDocument();
  expect(screen.queryByText("Resend")).not.toBeInTheDocument();
  expect(screen.queryByText("Prepare follow-up")).not.toBeInTheDocument();
  click("Download invoice.pdf");
  await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
  expect(api.get).toHaveBeenLastCalledWith(path + "/entry-a/attachments/0", { responseType: "blob" });
  expect(download.mock.instances[0].download).toBe("original-" + category + ".pdf");
  download.mockRestore();
});

test("business copies default off and save only category, enablement and revision", async () => {
  api.put.mockResolvedValue({ data: settings });
  render(<SentEmails />);
  fireEvent.click(await screen.findByText("Business copies & retention"));
  const dialog = await screen.findByRole("dialog");
  const toggle = await within(dialog).findByLabelText("Send business copies");
  expect(within(dialog).queryByRole("tab", { name: "Email retention" })).not.toBeInTheDocument();
  expect(toggle).not.toBeChecked();
  expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(within(dialog).getByText("Save settings")).toBeDisabled();
  fireEvent.click(within(dialog).getByLabelText("Invoices"));
  click("Save settings");
  expect(api.put).toHaveBeenCalledWith(path + "/settings", { enabled: true, categories: ["invoice"], revision: 8 });
});

test.each([[null, 3], [7, null]])("retention changes from %s to %s require separate confirmation", async (previous, next) => {
  api.get.mockResolvedValueOnce({ data: list }).mockResolvedValueOnce({
    data: { ...settings, retention_years: previous, retention_options: [1, 3, 5, 7] },
  });
  api.put.mockResolvedValue({ data: settings });
  render(<SentEmails />);
  fireEvent.click(await screen.findByText("Business copies & retention"));
  fireEvent.click(await screen.findByRole("tab", { name: "Email retention" }));
  expect(screen.getByText(/Existing history keeps/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Review retention" })).toBeDisabled();
  fireEvent.mouseDown(screen.getByLabelText("Retention for future emails"));
  fireEvent.click(await screen.findByRole("option", { name: next ? "3 years" : "Keep until a policy is chosen" }));
  click("Review retention");
  expect(api.put).not.toHaveBeenCalled();
  click("Confirm retention");
  expect(api.put).toHaveBeenCalledWith(path + "/settings", { retention_years: next, revision: 8, confirm: true });
});

test("retention requires a verified primary manager", async () => {
  api.get.mockResolvedValueOnce({ data: list }).mockResolvedValueOnce({
    data: { ...settings, verified: false, retention_years: null, retention_options: [1, 3, 5, 7] },
  });
  render(<SentEmails />);
  fireEvent.click(await screen.findByText("Business copies & retention"));
  fireEvent.click(await screen.findByRole("tab", { name: "Email retention" }));
  expect(screen.getByRole("button", { name: "Review retention" })).toBeDisabled();
  expect(screen.getByText(/Sign in again/)).toBeInTheDocument();
});

test("hides scoped history for non-manager workspaces", () => {
  render(<SentEmailAccess.Provider value={false}><EmailHistoryButton clientId={42} /></SentEmailAccess.Provider>);
  expect(screen.queryByText("Communication History")).not.toBeInTheDocument();
  expect(api.get).not.toHaveBeenCalled();
});

test("a disabled archive displays the unavailable state", async () => {
  api.get.mockRejectedValueOnce({ response: { status: 404, data: { error: "archive_disabled" } } });
  render(<SentEmails />);
  expect(await screen.findByText("Email history is unavailable.")).toBeInTheDocument();
  expect(screen.queryByText("Business copies & retention")).not.toBeInTheDocument();
});

test("denied access does not display archive controls or rows", async () => {
  api.get.mockRejectedValueOnce({ response: { status: 403 } });
  render(<SentEmails />);
  expect(await screen.findByText(/do not have access/)).toBeInTheDocument();
  expect(screen.queryByText("Business copies & retention")).not.toBeInTheDocument();
  expect(screen.queryByText(email.subject)).not.toBeInTheDocument();
});

test.each([
  ["queued", "Email queued."],
  ["processed", "Email accepted by the email provider."],
  ["disabled", "Email delivery is disabled."],
  ["failed_to_queue", "Email failed."],
  ["unknown", "Email delivery status is unavailable."],
])("describes %s without overstating delivery", (delivery_status, message) => {
  expect(emailFeedback({ delivery_status }).message).toBe(message);
});
