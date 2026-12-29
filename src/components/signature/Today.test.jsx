import { summarizeToday } from "./Today";

const snapshot = {
  workspace: "employee", company_id: 6, employee_id: 9, timezone: "America/Toronto",
  date: "2027-03-14", as_of: "2027-03-14T07:30:00Z", shifts: [],
  appointments: [
    { id: 2, provider_id: 9, status: "booked", start: "2027-03-14T08:00:00Z", end: "2027-03-14T09:00:00Z" },
    { id: 1, provider_id: 9, status: "booked", start: "2027-03-14T06:30:00Z", end: "2027-03-14T08:00:00Z" },
    { id: 3, provider_id: 9, status: "completed", start: "2027-03-14T05:00:00Z", end: "2027-03-14T06:00:00Z" },
  ],
};

it("orders real instants across a DST change and distinguishes future from ongoing", () => {
  const today = summarizeToday(snapshot, "6:9", "employee");
  expect(today.visits.map(x => x.id)).toEqual([3, 1, 2]);
  expect(today.current.map(x => x.id)).toEqual([1]);
  expect(today.upcoming.map(x => x.id)).toEqual([2]);
  expect(today.now.hour).toBe(3);
});

it("treats end as exclusive and supports simultaneous visits", () => {
  const today = summarizeToday({ ...snapshot, as_of: "2027-03-14T08:00:00Z",
    appointments: [...snapshot.appointments, { ...snapshot.appointments[0], id: 4 }] }, "6:9", "employee");
  expect(today.current.map(x => x.id)).toEqual([2, 4]);
  expect(today.upcoming).toEqual([]);
});

it.each([null, { ...snapshot, company_id: 8 }, { ...snapshot, employee_id: 7 },
  { ...snapshot, shifts: null }, { ...snapshot, appointments: null }, { ...snapshot, date: "2027-03-13" },
  { ...snapshot, appointments: [{ ...snapshot.appointments[0], provider_id: 10 }] },
  { ...snapshot, appointments: [{ ...snapshot.appointments[0], end: "2027-03-14T01:00:00Z" }] }])(
  "rejects unavailable, mismatched or malformed data", data => {
    expect(summarizeToday(data, "6:9", "employee")).toBeNull();
  });
