import { describe, expect, it } from "vitest";
import { cardDate, cardNeed, cancelledLabel, cardValidUntil, isExpired, levelRange, staffCardValidUntil, type CardRow } from "@/lib/id-card";

describe("ID card validity", () => {
  const d = new Date(Date.UTC(2026, 11, 1));
  it("runs to the end of S4 for O-Level and S6 for A-Level", () => {
    expect(cardDate(cardValidUntil("S1", "O_LEVEL", d))).toBe("31/12/2029");
    expect(cardDate(cardValidUntil("S3", "O_LEVEL", d))).toBe("31/12/2027");
    expect(cardDate(cardValidUntil("S4", "O_LEVEL", d))).toBe("31/12/2026");
    expect(cardDate(cardValidUntil("S5", "A_LEVEL", d))).toBe("31/12/2027");
    expect(cardDate(cardValidUntil("S6", "A_LEVEL", d))).toBe("31/12/2026");
  });
  it("names the level range", () => {
    expect(levelRange("O_LEVEL")).toBe("S1 – S4");
    expect(levelRange("A_LEVEL")).toBe("S5 – S6");
  });

  it("gives staff cards two years", () => {
    expect(cardDate(staffCardValidUntil(new Date(Date.UTC(2026, 11, 2))))).toBe("02/12/2028");
  });
});


describe("who still needs an ID card", () => {
  const today = "2026-12-02";
  const row = (o: Partial<CardRow>): CardRow => ({ timesIssued: 1, cancelledAt: null, cancelReason: null, validUntil: new Date("2029-12-31"), firstIssuedAt: new Date("2026-02-01"), ...o });
  it("never printed: no card, or a card record not printed yet (only fronts)", () => {
    expect(cardNeed([], today).need).toBe("NEVER");
    expect(cardNeed([row({ timesIssued: 0 })], today).need).toBe("NEVER");
  });
  it("valid printed card", () => {
    expect(cardNeed([row({})], today).need).toBe("OK");
  });
  it("lost or damaged and not yet replaced", () => {
    expect(cardNeed([row({ cancelledAt: new Date("2026-11-01"), cancelReason: "LOST" })], today).need).toBe("REPLACE");
    // replacement created but not printed yet → still needs printing
    expect(cardNeed([row({ cancelledAt: new Date("2026-11-01"), cancelReason: "DAMAGED" }), row({ timesIssued: 0, firstIssuedAt: new Date("2026-11-02") })], today).need).toBe("REPLACE");
    // replacement printed → fine
    expect(cardNeed([row({ cancelledAt: new Date("2026-11-01"), cancelReason: "LOST" }), row({ firstIssuedAt: new Date("2026-11-02") })], today).need).toBe("OK");
  });
  it("expired", () => {
    expect(cardNeed([row({ validUntil: new Date("2026-12-01") })], today).need).toBe("EXPIRED");
    expect(cardNeed([row({ validUntil: new Date("2026-12-02") })], today).need).toBe("OK"); // valid through its last day
    expect(isExpired(null, today)).toBe(false);
    expect(cancelledLabel("EXPIRED")).toMatch(/expired/);
    expect(cancelledLabel("LOST")).toBe("reported lost");
  });
});
