import { describe, expect, it } from "vitest";
import { lireIcs } from "./ics";

const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:1
DTSTART:20261218T130000Z
DTEND:20261218T170000Z
SUMMARY:DS de maths
LOCATION:Salle B12
END:VEVENT
BEGIN:VEVENT
UID:2
DTSTART;TZID=Europe/Paris:20261207T080000
DTEND;TZID=Europe/Paris:20261207T100000
RRULE:FREQ=WEEKLY;BYDAY=MO,FR
SUMMARY:Histoire-g\\, éo
END:VEVENT
BEGIN:VEVENT
UID:3
DTSTART;VALUE=DATE:20261225
DTEND;VALUE=DATE:20261226
SUMMARY:Noël
END:VEVENT
END:VCALENDAR`;

describe("iCal", () => {
  it("lit les évènements du jour, récurrences comprises", () => {
    const jour = new Date(2026, 11, 18);
    const lendemain = new Date(2026, 11, 19);
    const evs = lireIcs(ics, jour, lendemain);
    expect(evs.map((e) => e.titre)).toEqual(["Histoire-g, éo", "DS de maths"]);
    expect(evs[1].lieu).toBe("Salle B12");
    expect(evs[0].debut.getHours()).toBe(8);
  });

  it("gère les journées entières", () => {
    const evs = lireIcs(ics, new Date(2026, 11, 25), new Date(2026, 11, 26));
    expect(evs.find((e) => e.titre === "Noël")?.journee).toBe(true);
  });
});
