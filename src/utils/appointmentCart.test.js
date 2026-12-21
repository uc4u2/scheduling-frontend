import { activeServiceSelections, mergeAppointment, sameAppointment, selectionRemaining } from "./appointmentCart";
const service = { id: 1, name: "Synthetic service", duration: 60, base_price: 50, allow_packages: true };
const artist = { id: 2, name: "Synthetic provider" };
const slot = { date: "2027-11-07", start_time: "01:30", end_time: "02:30", start_utc: "2027-11-07T05:30:00Z", availability_id: 5, timezone: "America/Toronto" };
const now = Date.parse("2027-01-01T10:00:00Z");
test("early selection retains its deadline and Checkout identity, including add-ons and package context", () => {
  const [item] = mergeAppointment([], service, artist, slot, { minutes: 10, now });
  const saved = { ...item, client_package_id: 7, addons: [{id: 8, base_price: 10}], addon_ids: [8] };
  const result = mergeAppointment([saved], service, artist, slot, { minutes: 20, now: now + 180000 });
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({ hold_started_at: item.hold_started_at, hold_duration_minutes: 10, client_package_id: 7, addon_ids: [8] });
  expect(selectionRemaining(result[0], 20, now + 180000)).toBe(420000);
});
test("independent deadlines and repeated DST occurrences remain distinct", () => {
  const a = mergeAppointment([], service, artist, slot, { minutes: 10, now });
  const nextSlot = { ...slot, start_utc: "2027-11-07T06:30:00Z", availability_id: 6 };
  const both = mergeAppointment(a, service, artist, nextSlot, { minutes: 10, now: now + 180000 });
  expect(both).toHaveLength(2);
  expect(sameAppointment(both[0], both[1])).toBe(false);
  expect(activeServiceSelections(both, 10, now + 600000)).toEqual([both[1]]);
  expect(selectionRemaining(both[1], 10, now + 600000)).toBe(180000);
});
test("legacy lines continue to use the current company duration and incompatible basket is preserved", () => {
  const legacy = {hold_started_at: new Date(now).toISOString()};
  expect(selectionRemaining(legacy, 3, now)).toBe(180000);
  expect(() => mergeAppointment([{type: "package", id: "package-1"}], service, artist, slot)).toThrow(/clear your current basket/);
});
