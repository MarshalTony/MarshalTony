import { describe, expect, it } from "vitest";
import { absentStreak, attendanceLine, inTerm, kampalaTime, kampalaToday, summarise, weekdayOf } from "@/lib/register";

describe("daily register helpers", () => {
  it("summarises: late counts as present", () => {
    const s = summarise({ PRESENT: 50, LATE: 4, ABSENT: 3, EXCUSED: 1 });
    expect(s).toEqual({ present: 54, late: 4, absent: 3, excused: 1, days: 58, pct: 93 });
    expect(summarise({}).pct).toBeNull();
  });
  it("report card line", () => {
    expect(attendanceLine(summarise({ PRESENT: 50, LATE: 4, ABSENT: 3, EXCUSED: 1 }))).toBe("Days present: 54 of 58 (93%) — absent 3, late 4, excused 1");
    expect(attendanceLine(summarise({ PRESENT: 20 }))).toBe("Days present: 20 of 20 (100%)");
    expect(attendanceLine(summarise({}))).toBeNull();
  });
  it("absent streak counts back from the newest day", () => {
    expect(absentStreak(["ABSENT", "ABSENT", "ABSENT", "PRESENT", "ABSENT"])).toBe(3);
    expect(absentStreak(["PRESENT", "ABSENT"])).toBe(0);
    expect(absentStreak(["ABSENT", "EXCUSED", "ABSENT"])).toBe(1);
  });
  it("dates in Uganda (UTC+3)", () => {
    expect(kampalaToday(new Date("2026-12-01T22:30:00Z"))).toBe("2026-12-02");
    expect(kampalaTime(new Date("2026-12-02T05:05:00Z"))).toBe("08:05");
    expect(weekdayOf("2026-12-02")).toBe("Wednesday");
    const term = { startDate: new Date("2026-09-14"), endDate: new Date("2026-11-27") };
    expect(inTerm("2026-11-27", term)).toBe(true);
    expect(inTerm("2026-12-02", term)).toBe(false);
    expect(inTerm("2026-12-02", null)).toBe(true);
  });
});
