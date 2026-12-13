import { describe, expect, it } from "vitest";
import { cardDate } from "@/lib/card-date";

describe("cardDate", () => {
  it("prints day, short month and year", () => {
    expect(cardDate(new Date("2026-11-27T00:00:00Z"))).toBe("27 Nov 2026");
    expect(cardDate(new Date("2027-02-03T00:00:00Z"))).toBe("3 Feb 2027");
  });
  it("prints a dash when there is no date", () => {
    expect(cardDate(null)).toBe("—");
    expect(cardDate(undefined)).toBe("—");
    expect(cardDate(new Date("nope"))).toBe("—");
  });
});
