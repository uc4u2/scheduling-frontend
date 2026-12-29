import { Settings } from "luxon";
import { managerAppointmentTimes, managerWallTimeChoices, managerEndTimeChoices } from "./managerAppointmentTime";

it.each(["America/Toronto", "Europe/London", "Asia/Tokyo"])("uses stored UTC instants in the provider zone from %s", browserZone => {
  const previous = Settings.defaultZone;
  try {
    Settings.defaultZone = browserZone;
    const times = managerAppointmentTimes({
      date_utc: "2027-01-05", start_time_utc: "01:30", end_time_utc: "02:30",
      appointment_timezone: "America/Los_Angeles"
    });
    expect(times.start.toFormat("yyyy-MM-dd HH:mm")).toBe("2027-01-04 17:30");
    expect(times.end.toFormat("yyyy-MM-dd HH:mm")).toBe("2027-01-04 18:30");
    expect(times.start.toUTC().toISO()).toBe("2027-01-05T01:30:00.000Z");
  } finally { Settings.defaultZone = previous; }
});

it("distinguishes both offered fall-back instants and preserves the selected second occurrence", () => {
  const choices = managerWallTimeChoices("2025-11-02", "01:30", "America/Vancouver");
  expect(choices.map(choice => choice.toUTC().toISO())).toEqual([
    "2025-11-02T08:30:00.000Z", "2025-11-02T09:30:00.000Z"
  ]);
  const times = managerAppointmentTimes({
    appointment_timezone: "America/Vancouver",
    start_iso_local: "2025-11-02T01:30:00-08:00", end_iso_local: "2025-11-02T02:30:00-08:00"
  });
  expect(times.start.toUTC().toISO()).toBe("2025-11-02T09:30:00.000Z");
  expect(managerEndTimeChoices("2025-11-02", "01:30", "01:30", "America/Vancouver", choices[0])
    .map(choice => choice.toUTC().toISO())).toEqual(["2025-11-02T09:30:00.000Z"]);
});

it("rejects a nonexistent spring-forward wall time and handles a midnight end", () => {
  expect(managerWallTimeChoices("2025-03-09", "02:30", "America/Vancouver")).toEqual([]);
  const start = managerWallTimeChoices("2027-01-04", "23:30", "America/Vancouver")[0];
  const ends = managerEndTimeChoices("2027-01-04", "23:30", "00:30", "America/Vancouver", start);
  expect(ends[0].toUTC().toISO()).toBe("2027-01-05T07:30:00.000Z");
});

// The 2025 fixtures above retain the transition tests. Vancouver's current
// rules have no repeated or skipped hour on these 2027 dates.
it.each(["2027-01-12", "2027-03-14", "2027-07-04", "2027-11-07"])("aligns the manager list and edit choices with Vancouver on %s", day => {
  const zone = "America/Vancouver";
  const times = managerAppointmentTimes({
    appointment_timezone: zone, start_iso_local: day + "T17:00:00Z", end_iso_local: day + "T18:00:00Z",
  });
  expect(times.start.toFormat("HH:mm")).toBe("10:00");
  expect(times.end.toFormat("HH:mm")).toBe("11:00");
  expect(managerWallTimeChoices(day, "10:00", zone).map(choice => choice.toUTC().toISO()))
    .toEqual([day + "T17:00:00.000Z"]);
  expect(managerWallTimeChoices(day, "01:30", zone)).toHaveLength(1);
  expect(managerWallTimeChoices(day, "02:30", zone)).toHaveLength(1);
});

it("preserves both Toronto occurrences and rejects a skipped wall time", () => {
  expect(managerWallTimeChoices("2027-03-14", "02:30", "America/Toronto")).toEqual([]);
  expect(managerWallTimeChoices("2027-11-07", "01:30", "America/Toronto").map(choice => choice.toUTC().toISO()))
    .toEqual(["2027-11-07T05:30:00.000Z", "2027-11-07T06:30:00.000Z"]);
});
