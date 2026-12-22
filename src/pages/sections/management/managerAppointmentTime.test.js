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
  const choices = managerWallTimeChoices("2027-11-07", "01:30", "America/Vancouver");
  expect(choices.map(choice => choice.toUTC().toISO())).toEqual([
    "2027-11-07T08:30:00.000Z", "2027-11-07T09:30:00.000Z"
  ]);
  const times = managerAppointmentTimes({
    appointment_timezone: "America/Vancouver",
    start_iso_local: "2027-11-07T01:30:00-08:00", end_iso_local: "2027-11-07T02:30:00-08:00"
  });
  expect(times.start.toUTC().toISO()).toBe("2027-11-07T09:30:00.000Z");
  expect(managerEndTimeChoices("2027-11-07", "01:30", "01:30", "America/Vancouver", choices[0])
    .map(choice => choice.toUTC().toISO())).toEqual(["2027-11-07T09:30:00.000Z"]);
});

it("rejects a nonexistent spring-forward wall time and handles a midnight end", () => {
  expect(managerWallTimeChoices("2027-03-14", "02:30", "America/Vancouver")).toEqual([]);
  const start = managerWallTimeChoices("2027-01-04", "23:30", "America/Vancouver")[0];
  const ends = managerEndTimeChoices("2027-01-04", "23:30", "00:30", "America/Vancouver", start);
  expect(ends[0].toUTC().toISO()).toBe("2027-01-05T08:30:00.000Z");
});
