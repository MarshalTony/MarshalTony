import { describe, expect, it } from "vitest";
import { changeOf, fmtChange, gradeFor, meanOf, positions, progressiveRows } from "@/lib/progressive";

const bands = [{ grade: "A", minScore: 90, maxScore: 100 }, { grade: "B", minScore: 80, maxScore: 89 }, { grade: "C", minScore: 60, maxScore: 79 }, { grade: "D", minScore: 50, maxScore: 59 }, { grade: "E", minScore: 0, maxScore: 49 }];

describe("progressive report", () => {
  it("mean leaves out missing scores", () => {
    expect(meanOf([60, null, 75])).toBe(67.5);
    expect(meanOf([null, undefined])).toBeNull();
  });
  it("change = latest minus the previous exam that has a score", () => {
    expect(changeOf([50, 60, 72])).toBe(12);
    expect(changeOf([50, null, 45])).toBe(-5);
    expect(changeOf([null, 70])).toBeNull();
    expect(fmtChange(12)).toBe("+12");
    expect(fmtChange(-3.5)).toBe("−3.5");
    expect(fmtChange(0)).toBe("0");
    expect(fmtChange(null)).toBe("");
  });
  it("positions with ties, missing left out", () => {
    const p = positions(new Map([["a", 70], ["b", 82], ["c", 70], ["d", null], ["e", 50]]));
    expect([p.get("b"), p.get("a"), p.get("c"), p.get("e"), p.get("d")]).toEqual([1, 2, 2, 4, undefined]);
  });
  it("grades with decimal edges", () => {
    expect(gradeFor(89.5, bands)?.grade).toBe("B");
    expect(gradeFor(90, bands)?.grade).toBe("A");
    expect(gradeFor(null, bands)).toBeNull();
  });
  it("rows per subject, subjects never examined left out", () => {
    const data: Record<string, Record<string, number | null>> = { bot: { ENG: 60, MTC: null }, eot: { ENG: 80, MTC: null } };
    const rows = progressiveRows([{ id: "ENG", name: "English" }, { id: "MTC", name: "Maths" }], ["bot", "eot"], (e, s) => data[e][s] ?? null, bands);
    expect(rows).toEqual([{ subjectId: "ENG", name: "English", scores: [60, 80], average: 70, change: 20, grade: "C", remark: null }]);
  });
});
