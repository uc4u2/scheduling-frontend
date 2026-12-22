const {
  resolveSeatsLeft,
  slotIsAvailable,
  slotSeatsLabel,
  slotIsFullGroup,
} = require('../bookingSlots');

describe('bookingSlots helpers', () => {
  it('returns no seats for a full group slot', () => {
    const slot = { mode: 'group', capacity: 10, booked_count: 10 };
    expect(resolveSeatsLeft(slot)).toBe(0);
    expect(slotIsAvailable(slot)).toBe(false);
    expect(slotIsFullGroup(slot)).toBe(true);
  });

  it('returns seats left for partially filled group slot', () => {
    const slot = { mode: 'group', capacity: 10, booked_count: 9 };
    expect(resolveSeatsLeft(slot)).toBe(1);
    expect(slotIsAvailable(slot)).toBe(true);
    expect(slotSeatsLabel(slot)).toBe(' • 1 left');
  });

  it('treats booked one-to-one slots as unavailable', () => {
    const slot = { mode: 'one_to_one', booked: true };
    expect(slotIsAvailable(slot)).toBe(false);
    expect(slotSeatsLabel(slot)).toBe('');
  });

  it('treats shift-origin slots as unavailable', () => {
    const slot = { mode: 'group', origin: 'shift', capacity: 5, booked_count: 0 };
    expect(slotIsAvailable(slot)).toBe(false);
  });

  it('prefers seats_left field when provided', () => {
    const slot = { mode: 'group', seats_left: 3, capacity: 10, booked_count: 2 };
    expect(resolveSeatsLeft(slot)).toBe(3);
    expect(slotSeatsLabel(slot)).toBe(' • 3 left');
  });
});

test("bundled Vancouver rules no longer fall back in 2027", () => {
  const { bookingLocalDateTime, slotOccurrenceLabel } = require("../bookingSlots");
  for (const month of ["01", "03", "07", "11"]) {
    const utc = `2027-${month}-04T17:00:00Z`;
    expect(bookingLocalDateTime(utc, "America/Vancouver").toFormat("yyyy-MM-dd HH:mm")).toBe(`2027-${month}-04 10:00`);
  }
  expect(bookingLocalDateTime("2025-01-04T18:00:00Z", "America/Vancouver").toFormat("HH:mm")).toBe("10:00");
  expect(slotOccurrenceLabel("2027-11-07T08:30:00Z", "America/Vancouver")).toBe("");
  expect(slotOccurrenceLabel("2027-11-07T08:30:00Z", "America/Los_Angeles")).toBe(" (UTC-07:00)");
  expect(slotOccurrenceLabel("2027-11-07T09:30:00Z", "America/Los_Angeles")).toBe(" (UTC-08:00)");
});

test.each([
  ["America/Toronto", [15,15,14,14]],
  ["America/Los_Angeles", [18,18,17,17]],
  ["America/New_York", [15,15,14,14]],
  ["America/Edmonton", [16,16,16,16]],
])("bundled 2026f controls for %s", (zone, hours) => {
  const { bookingLocalDateTime } = require("../bookingSlots");
  ["01", "03", "07", "11"].forEach((month, index) => {
    expect(bookingLocalDateTime(`2027-${month}-04T${hours[index]}:00:00Z`,zone).toFormat("HH:mm")).toBe("10:00");
  });
});
