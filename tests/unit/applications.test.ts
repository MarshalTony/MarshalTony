import { describe, expect, it } from "vitest";
import { ageOnEntry, appStatusLabel, applicationsAccepting, entryYearFor, fmtInterview, formatReference, isEntryClass, kampalaDateTime } from "@/lib/applications";

describe("online applications", () => {
  it("reference numbers", () => {
    expect(formatReference(2027, 153)).toBe("APP-2027-0153");
  });
  it("open only while switched on and not past the closing date", () => {
    const close = new Date("2026-12-20T00:00:00Z");
    expect(applicationsAccepting({ applicationsOpen: false, applicationsCloseOn: null }, "2026-12-02")).toBe(false);
    expect(applicationsAccepting({ applicationsOpen: true, applicationsCloseOn: null }, "2026-12-02")).toBe(true);
    expect(applicationsAccepting({ applicationsOpen: true, applicationsCloseOn: close }, "2026-12-20")).toBe(true);
    expect(applicationsAccepting({ applicationsOpen: true, applicationsCloseOn: close }, "2026-12-21")).toBe(false);
  });
  it("entry year defaults to next year", () => {
    expect(entryYearFor(null, new Date("2026-12-02"))).toBe(2027);
    expect(entryYearFor(2026, new Date("2026-12-02"))).toBe(2026);
  });
  it("interview time is Uganda time", () => {
    const d = kampalaDateTime("2026-12-05", "10:30");
    expect(d.toISOString()).toBe("2026-12-05T07:30:00.000Z");
    expect(fmtInterview(d)).toBe("Sat, 5 Dec 2026, 10:30");
  });
  it("age on 1 January of the entry year", () => {
    expect(ageOnEntry(new Date("2014-03-10"), 2027)).toBe(12);
    expect(ageOnEntry(new Date("2014-01-01"), 2027)).toBe(13);
  });
  it("entry classes and labels", () => {
    expect(isEntryClass("S1")).toBe(true);
    expect(isEntryClass("S2")).toBe(false);
    expect(appStatusLabel("INVITED")).toBe("Invited for interview");
  });
});
