import { describe, expect, it } from "vitest";
import { cardDate, cardValidUntil, levelRange, staffCardValidUntil } from "@/lib/id-card";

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
