import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import api from "../../utils/api";
import usePendingApprovalCount, { notifyApprovalChange } from "./usePendingApprovalCount";
import ManagerNotificationBadge, { ApprovalNotice } from "./ManagerNotificationBadge";

jest.mock("../../utils/api", () => ({ get: jest.fn() }));

const user = { id: 4, company_id: 7 };
const result = count => ({ data: { pending_approval_count: count } });
const Harness = ({ account = user, enabled = true }) => {
  const count = usePendingApprovalCount({ user: account, enabled });
  return <ManagerNotificationBadge count={count}>AI Assistant</ManagerNotificationBadge>;
};
const wait = async (ms = 0) => {
  await act(async () => { jest.advanceTimersByTime(ms); });
};

beforeEach(() => {
  jest.useFakeTimers();
  api.get.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("a single visible poller refreshes and caps only the displayed count", async () => {
  api.get.mockResolvedValueOnce(result(3)).mockResolvedValueOnce(result(102)).mockResolvedValueOnce(result(0));
  const view = render(<Harness />);
  await wait();
  expect(api.get).toHaveBeenCalledWith("/api/tenant-assistant/pending-count", expect.objectContaining({ signal: expect.anything() }));
  expect(screen.getByText("3")).toBeVisible();
  await wait(60000);
  expect(screen.getByText("99+")).toBeVisible();
  act(() => notifyApprovalChange());
  await wait();
  expect(screen.queryByText("99+")).not.toBeInTheDocument();
  expect(api.get).toHaveBeenCalledTimes(3);
  view.unmount();
  await wait(300000);
  expect(api.get).toHaveBeenCalledTimes(3);
});

test("hidden tabs pause polling, visibility restores it and transient errors back off", async () => {
  const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true);
  api.get.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(result(2));
  render(<Harness />);
  await wait(60000);
  expect(api.get).not.toHaveBeenCalled();
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  await wait();
  await wait(119999);
  expect(api.get).toHaveBeenCalledTimes(1);
  await wait(1);
  expect(screen.getByText("2")).toBeVisible();
  hidden.mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  await wait(300000);
  expect(api.get).toHaveBeenCalledTimes(2);
});

test.each([403, 404])("denied or unavailable endpoints clear stale counts and stop polling (%i)", async status => {
  api.get.mockResolvedValueOnce(result(2)).mockRejectedValueOnce({ response: { status } });
  render(<Harness />);
  await wait();
  await wait(60000);
  expect(screen.queryByText("2")).not.toBeInTheDocument();
  await wait(300000);
  expect(api.get).toHaveBeenCalledTimes(2);
});

test("ignores old account data, coalesces concurrent refreshes and stops after access is revoked", async () => {
  let release;
  api.get.mockReturnValueOnce(new Promise(resolve => { release = resolve; })).mockResolvedValue(result(8));
  const view = render(<Harness />);
  act(() => { notifyApprovalChange(); notifyApprovalChange(); });
  expect(api.get).toHaveBeenCalledTimes(1);
  view.rerender(<Harness account={{ id: 5, company_id: 9 }} />);
  await wait();
  expect(api.get.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => { release(result(4)); });
  expect(screen.getByText("8")).toBeVisible();
  expect(screen.queryByText("4")).not.toBeInTheDocument();
  view.rerender(<Harness enabled={false} />);
  await wait(60000);
  expect(screen.queryByText("8")).not.toBeInTheDocument();
  expect(api.get).toHaveBeenCalledTimes(2);
});

test("only a new increase announces a review link", () => {
  const view = render(<ApprovalNotice count={2} />);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  view.rerender(<ApprovalNotice count={4} />);
  expect(screen.getByText("4 requests need your approval")).toBeVisible();
  expect(screen.getByRole("link", { name: "Review requests" })).toHaveAttribute("href", "/manager/ai-assistant-approvals");
  view.rerender(<ApprovalNotice count={4} />);
  expect(screen.getAllByRole("link")).toHaveLength(1);
});
