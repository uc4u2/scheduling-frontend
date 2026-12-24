import { availabilityFeedback, postEmployeeAvailabilityAction } from "./availabilityFeedback";

test("reports the actual changed and protected slot counts", () => {
  expect(availabilityFeedback({ deleted: 12, skipped_booked: 2, skipped_manager_created: 3 }))
    .toBe("Availability slots closed: 12. Slots with existing appointments skipped: 2. Manager-created slots protected: 3.");
});

test("a denied bulk request is not retried through another endpoint", async () => {
  const api = { post: jest.fn().mockRejectedValue({ response: { status: 403 } }) };
  await expect(postEmployeeAvailabilityAction(api, "close-day", { date: "2026-12-24" })).rejects.toEqual({ response: { status: 403 } });
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post).toHaveBeenCalledWith("/api/employee/availability/close-day", { date: "2026-12-24" });
});

test("does not report success when no slots were closed", () => {
  expect(availabilityFeedback({ deleted: 0, skipped_manager_created: 1 }))
    .toBe("No availability slots were closed. Manager-created slots protected: 1.");
  expect(availabilityFeedback({ deleted: 0 })).toBe("No availability slots were closed.");
});

test("accepts a translation function and does not rely on omitted counts", () => {
  const translate = jest.fn((key) => key);
  expect(availabilityFeedback({ deleted: 1 }, translate)).toBe("availabilityFeedback.closed");
  expect(translate).toHaveBeenCalledWith("availabilityFeedback.closed", expect.objectContaining({ count: 1 }));
  expect(translate).toHaveBeenCalledTimes(1);
});
